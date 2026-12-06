// Self test of the secret scanner: "~" splits every sensitive name so this file passes the scanner itself
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { findSecret, isForbiddenFile } from './lib/secret-rules.mjs';

const value = `Zq9${randomBytes(12).toString('hex')}`;
const fill = (text) => text.replaceAll('~', '').replaceAll('@V@', value);

const FLAGGED = [
  ['a.ts', "const pa~ssword = '@V@';"],
  ['a.ts', "const platform~Key: string = '@V@';"],
  ['a.ts', '{ "api~Key": "@V@" }'],
  ['a.ts', "storage.setItem('platform~Key', '@V@');"],
  ['a.ts', "headers: { 'X-Platform-~Key': '@V@' }"],
  ['a.ts', "const se~cret = 'fake-@V@-not-real';"],
  ['a.html', '<input platform~Key="@V@">'],
  ['.env.example', 'PLATFORM_~KEY=@V@'],
  ['a.yml', '  PLATFORM_~KEY: @V@'],
  ['a.sh', 'export SA_PA~SSWORD=@V@'],
  ['Dockerfile', 'ENV API_TO~KEN=@V@'],
  ['README.md', 'Cl~ave: @V@'],
  ['a.md', 'curl -H "Authorization: Bea~rer @V@"'],
  ['a.txt', 'sbk~_abcd1234_@V@'],
  ['a.txt', 'whsec~_0123456789abcdef0123456789'],
  ['a.txt', '-----BEGIN PRIVA~TE KEY-----'],
  ['a.txt', 'https://user:@V@~@example.test/'],
  ['.npmrc', '//registry.example.test/:_auth~Token=@V@'],
  ['package.json', '"api~Key": "@V@"'],
  ['a.json', '"js-to~kens": "^10.0.0"'],
  // Values that only look like a reference
  ['a.json', '"pa~ssword": "$uperS3cretValue"'],
  ['.env.example', 'PLATFORM_~KEY=$Tr0ngValue99'],
  ['a.yml', '  PLATFORM_~KEY: ${PLATFORM_KEY:-@V@}'],
  ['a.sh', 'TO~KEN="${OTHER:-${LAST:-@V@}}"'],
  ['a.yml', '  PA~SSWORD: ${NAME}@V@'],
  // Headers with a hyphen early on and values followed by a note
  ['a.sh', 'curl -H "X-Platform-~Key: ab3-@V@"'],
  ['README.md', 'curl -H "X-Api-~Key: ab3-def-@V@" http://api.example.test'],
  ['README.md', 'Cl~ave: @V@ (produccion)'],
  ['a.txt', 'PLATFORM_~KEY=@V@ # produccion'],
  ['a.md', 'PLATFORM_~KEY=@V@ # produccion'],
  // The excuse of version ranges only covers the two known dependencies
  ['package.json', '"pa~ssword": "2024-Summer-Secret"'],
  ['package.json', '"api~Key": "1234567890123"'],
  ['package.json', '"api~Key": "123e4567-e89b-12d3-a456-426614174000"'],
  ['package-lock.json', '"js-to~kens": "@V@"'],
  ['package-lock.json', '"js-to~kens": "1234567890123"'],
  ['package-lock.json', '"@inquirer/pa~ssword": "2024-Summer-Secret"'],
  ['package-lock.json', '"other-to~ken": "^10.0.0"'],
  // Literals that reach a sensitive name indirectly
  ['a.ts', "const pa~ssword = env.x ?? '@V@';"],
  ['a.ts', "this.platform~Key = stored || '@V@';"],
  ['a.ts', "const platform~Key = signal('@V@');"],
  ['a.ts', "readonly api~Key = signal<string | null>('@V@');"],
  ['a.ts', "const platform~Key = new FormControl('@V@');"],
  ['a.ts', "platform~Key.setValue('@V@');"],
  ['a.ts', "this.form.controls.platform~Key.setValue('@V@');"],
  ['a.ts', "this.form.get('platform~Key')?.setValue('@V@');"],
  ['a.ts', "const FAKE~_KEY = '@V@';"],
  ['a.sh', 'curl -H "Authorization: Ba~sic @V@" http://api.example.test'],
  ['a.toml', 'api~_key=@V@'],
  ['a.ps1', '$env:PLATFORM_~KEY="@V@"'],
  ['a.ps1', '$env:PLATFORM_~KEY=@V@'],
  ['web.config', '<add key="Platform~Key" value="@V@" />'],
  ['a.xml', '<add value="@V@" key="Api~Key" />'],
  // Neither bindings, calls nor prose open a way for a real value
  ['a.html', '<app-x [pa~ssword]="\'@V@\'" />'],
  ['a.ts', 'template: `<app-x [sec~ret]="\'@V@\'" />`,'],
  ['a.html', '<input pa~ssword="@V@" />'],
  ['a.ts', 'config[PA~SSWORD]="@V@";'],
  ['a.js', '<app-x [sec~ret]="@V@" />'],
  ['a.ts', "store.setItem(PLATFORM_~KEY_ENTRY, '@V@');"],
  ['a.ts', "store.setItem(Entries.API_TO~KEN, '@V@');"],
  ['a.ts', "headers.set( 'X-Api-~Key' , '@V@');"],
  ['a.ts', "const pa~ssword = '@V@ extra';"],
  ['a.ts', "{ pa~ssword: 'Pa55 w0rd' }"],
  ['a.ts', "{ pa~ssword: 'Clave, SOL' }"],
  ['a.ts', "const pa~ssword = 'password1';"],
];

const ACCEPTED = [
  ['a.ts', "const FAKE_KEY = 'fake-platform-key-not-real';"],
  ['a.ts', "export const PLATFORM_KEY_ENTRY = 'sbw.platformKey';"],
  ['a.ts', "export const PLATFORM_KEY_HEADER = 'X-Platform-Key';"],
  ['a.ts', "'Tenant.Certificate.WrongPassword': 'La clave no abre el certificado.',"],
  ['a.ts', "const platformKey = this.store.getItem('x');"],
  ['a.ts', "platformKey: ['', Validators.required],"],
  ['a.html', '<input id="platformKey" type="password" formControlName="platformKey" />'],
  ['.env.example', 'PLATFORM_KEY='],
  ['a.yml', '  PLATFORM_KEY: ${{ secrets.PLATFORM_KEY }}'],
  ['a.yml', '  API_TOKEN: ${API_TOKEN:?missing}'],
  ['README.md', 'X-Platform-Key: <clave-de-plataforma>'],
  ['README.md', 'Clave: la entrega quien opera la API.'],
  ['package-lock.json', '"js-to~kens": "^10.0.0"'],
  ['package-lock.json', '"@inquirer/pa~ssword": "^5.0.1 || ^6.0.0-beta.1",'],
  ['a.sh', 'PA~SSWORD="$SA_PASSWORD"'],
  ['a.yml', '  PLATFORM_~KEY: ${PLATFORM_KEY}'],
  ['a.yml', '  PLATFORM_~KEY: ${PLATFORM_KEY:?Set it in your local file}'],
  ['a.yml', '  PLATFORM_~KEY: "${PLATFORM_KEY:?Falta la clave}"'],
  ['a.yml', '  PLATFORM_~KEY: ${PLATFORM_KEY:-}'],
  ['a.yml', '  PLATFORM_~KEY: ${PLATFORM_KEY:-${OTHER_KEY}}'],
  ['a.yml', '  PLATFORM_~KEY: ${PLATFORM_KEY:-<clave-de-plataforma>}'],
  ['a.ps1', '$env:PLATFORM_~KEY = "$env:OTHER_VALUE"'],
  ['README.md', 'Cl~ave: entregada por quien opera la API.'],
  ['README.md', 'curl -H "X-Platform-~Key: $PLATFORM_KEY" http://api.example.test'],
  ['README.md', 'curl -H "X-Platform-~Key: <tu-clave-de-plataforma>"'],
  ['README.md', 'Authorization: Ba~sic <base64>'],
  ['a.sh', 'curl -H "X-Platform-~Key: fake-platform-key-not-real"'],
  ['a.ts', "headers.set('X-Platform-~Key', platformKeyFromTheSession);"],
  ['a.ts', 'return this.session()?.platform~Key ?? null;'],
  ['a.ts', "const platform~Key = signal('');"],
  ['a.ts', "this.form.controls.platform~Key.setValue('');"],
  // Ordinary Angular code
  ['a.html', '<app-secret [sec~ret]="created.secret" />'],
  ['a.html', '<app-key [api~Key]="newApiKey()" />'],
  ['a.html', '<input [class.pa~ssword--visible]="visible()" />'],
  ['a.html', '<app-field [pa~sswordControl]="form.controls.password" />'],
  ['a.ts', 'template: `<app-field [pa~sswordControl]="form.controls.password" />`,'],
  ['a.html', '<app-key [api~Key]="!created()?.apiKey" />'],
  ['a.html', '<app-field [(sec~ret)]="model.secret" />'],
  ['a.ts', "const fields = ['solPa~ssword', 'certificatePassword'];"],
  ['a.ts', "const columns = ['api~Key', 'createdAt'];"],
  ['a.ts', "const labels = { pa~ssword: 'Clave SOL' };"],
  ['a.ts', "'Tenant.ApiKey.Rev~oked': 'Clave revocada.',"],
  ['a.ts', "return tenant.api~KeyPrefix ?? 'Sin clave';"],
  ['a.html', '<td>{{ key.sec~ret ?? "Sin dato" }}</td>'],
  ['a.ts', "readonly pa~sswordType = signal<'password' | 'text'>('password');"],
  ['a.html', '<input pa~sswordAutocomplete="current-password" />'],
  ['a.ts', "const pa~sswordAutocomplete = 'new-password';"],
];

test('findSecret_PlantedSecrets_AreFlagged', () => {
  for (const [file, line] of FLAGGED) {
    assert.notEqual(findSecret(file, fill(line)), null, `${file}: ${line}`);
  }
});

test('findSecret_PlaceholdersAndNames_AreAccepted', () => {
  for (const [file, line] of ACCEPTED) {
    assert.equal(findSecret(file, fill(line)), null, `${file}: ${line}`);
  }
});

test('isForbiddenFile_EnvAndKeyMaterial_AreRejected', () => {
  for (const file of [
    '.env',
    'a/.env.production',
    'prod.env',
    'a/docker.env',
    'cert.pfx',
    'a/server.key',
    'x.PEM',
  ]) {
    assert.equal(isForbiddenFile(file), true, file);
  }

  for (const file of ['.env.example', 'prod.env.example', 'src/environment.ts', 'keys.md']) {
    assert.equal(isForbiddenFile(file), false, file);
  }
});

test('scanner_StagedRepository_ExitCodeFollowsTheContent', () => {
  const folder = mkdtempSync(join(tmpdir(), 'secret-scan-'));
  const scanner = fileURLToPath(new URL('detect-secrets.mjs', import.meta.url));
  // Inside a git hook these variables point at the real repository, which this test must never touch
  const env = Object.fromEntries(
    Object.entries(process.env).filter(([name]) => !name.startsWith('GIT_')),
  );
  const git = (...args) => execFileSync('git', args, { cwd: folder, env, stdio: 'pipe' });
  const scan = (...args) =>
    spawnSync(process.execPath, [scanner, ...args], { cwd: folder, env, encoding: 'utf8' });

  try {
    git('init', '-q');
    git('config', 'core.autocrlf', 'false');
    writeFileSync(join(folder, 'clean.ts'), 'export const answer = 42;\n');
    git('add', '-A');
    assert.equal(scan().status, 0);

    const secretLine = fill("const pa~ssword = '@V@';");
    writeFileSync(join(folder, 'dirty.ts'), `// first\n// second\n${secretLine}\n`);
    git('add', '-A');
    const blocked = scan();
    assert.equal(blocked.status, 1);
    assert.match(blocked.stderr, /in dirty\.ts:3 \(rule: quoted-assignment\)\n/);
    // Not even a fragment of the offending line may be printed
    for (const fragment of [value.slice(0, 6), 'const', "= '"]) {
      assert.equal(blocked.stderr.includes(fragment), false, fragment);
    }

    assert.equal(scan('missing-revision', 'HEAD').status, 2);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});
