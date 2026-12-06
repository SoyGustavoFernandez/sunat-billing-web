// Rules of a commit message: Conventional Commits in English, a single line with a closed list of scopes
export const TYPES = [
  'feat',
  'fix',
  'docs',
  'style',
  'refactor',
  'perf',
  'test',
  'chore',
  'build',
  'ci',
];

export const SCOPES = [
  'init',
  'core',
  'shared',
  'layout',
  'dashboard',
  'tenants',
  'documents',
  'voids',
  'webhooks',
  'health',
  'sandbox',
  'e2e',
  'docker',
  'ci',
  'deps',
];

const MAX_LENGTH = 100;
const HEADER = new RegExp(`^(${TYPES.join('|')})\\((${SCOPES.join('|')})\\): \\S(.*\\S)?$`);

// A heuristic, not a translator: it catches the usual Spanish verbs and articles
const SPANISH_VERB =
  /^(agrega|agregar|anade|anadir|corrige|corregir|actualiza|actualizar|elimina|eliminar|crea|crear|mejora|mejorar|arregla|arreglar|cambia|cambiar|implementa|implementar|configura|configurar|quita|quitar|documenta|documentar)\b/i;
const SPANISH_WORD = /\b(el|los|las|del|para|una)\b/i;

// Only an editor session carries template comments that git strips afterwards
function withoutEditorComments(message) {
  return message
    .split(/^# -+ >8 -+$/m)[0]
    .split('\n')
    .filter((line) => !line.startsWith('#'))
    .join('\n');
}

/** Problems of a commit message, an empty list means it is accepted. */
export function commitMessageProblems(message, { fromEditor = false } = {}) {
  const normalized = message.replace(/\r/g, '');
  const lines = (fromEditor ? withoutEditorComments(normalized) : normalized).split('\n');
  while (lines.length > 0 && lines.at(-1).trim() === '') {
    lines.pop();
  }

  while (lines.length > 0 && lines[0].trim() === '') {
    lines.shift();
  }

  const problems = [];
  if (/co-authored-by/i.test(lines.join('\n'))) {
    problems.push('No se admite Co-Authored-By.');
  }

  if (lines.length > 1) {
    problems.push('Escribe una sola línea, sin cuerpo.');
  }

  const header = lines[0] ?? '';
  const match = HEADER.exec(header);
  if (!match) {
    problems.push('El formato debe ser <tipo>(<alcance>): <descripción>.');
    return problems;
  }

  const description = header.slice(header.indexOf(': ') + 2);
  const nonAscii = [...header].some((character) => character.codePointAt(0) > 126);
  if (nonAscii || SPANISH_VERB.test(description) || SPANISH_WORD.test(description)) {
    problems.push('La descripción debe estar en inglés.');
  }

  if (header.length > MAX_LENGTH) {
    problems.push(`La línea no puede pasar de ${MAX_LENGTH} caracteres.`);
  }

  return problems;
}
