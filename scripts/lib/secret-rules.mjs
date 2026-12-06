// Detection rules of the secret scanner, kept apart from the git plumbing so they can be tested

// Files that must never be committed, whatever they contain
const FORBIDDEN_FILE =
  /(^|\/)(\.env(\.(?!example$)[^/]*)?|[^/]+\.env)$|\.(pfx|p12|pem|key|jks|keystore)$/i;

// Shapes that are secrets by themselves
const TOKEN_RULES = [
  ['private-key', /-----BEGIN (RSA |EC |OPENSSH |DSA |ENCRYPTED )?PRIVATE KEY-----/],
  ['aws-access-key', /\bAKIA[0-9A-Z]{16}\b/],
  ['provider-token', /\b(gh[pousr]_[A-Za-z0-9]{36}|github_pat_\w{40,}|npm_[A-Za-z0-9]{36})/],
  ['jwt', /\beyJ[\w-]{10,}\.eyJ[\w-]{10,}\.[\w-]{10,}/],
  ['bearer-token', /\bBearer [A-Za-z0-9_.=-]{20,}/],
  [
    'basic-authorization',
    /Authorization["'`]?\]?\s*[:=,]\s*["'`]?Basic\s+[A-Za-z0-9+/_-]{8,}={0,2}/i,
  ],
  ['tenant-api-key', /sbk_[A-Za-z0-9]{8}_[A-Za-z0-9_-]{20,}/],
  ['webhook-secret', /whsec_[A-Fa-f0-9]{20,}/],
  ['npm-auth-token', /_authToken\s*=\s*[^$\s]{8,}/],
  ['url-credentials', /\bhttps?:\/\/[^/\s:@'"]+:[^/\s@'"$<{]+@/],
];

const KEYWORD =
  '(?:pass[_-]?(?:word|wd)|pwd|secret|token|(?:api|platform|private|master|signing|fake|test|dummy|real|prod)[_-]?key|clave|contrase(?:n|ñ)a)';
const CONSTANT_KEYWORD =
  'PASS_?(?:WORD|WD)|PWD|SECRET|TOKEN|(?:API|PLATFORM|PRIVATE|MASTER|SIGNING)_?KEY|CLAVE';
const NAME = `[A-Za-z0-9_.ñ-]*${KEYWORD}[A-Za-z0-9_.ñ-]*`;
const QUOTE = `["'\`]`;
// A quoted literal of six characters or more
const VALUE = String.raw`(?<q>${QUOTE})(?<value>(?:(?!\k<q>).){6,}?)\k<q>`;
// Closes a name such as obj['name'] and skips a simple type annotation
const CLOSE = String.raw`${QUOTE}?\]?`;
const TYPE = String.raw`(?:\s*:\s*[A-Za-z<>| ]+)?`;
const WRAPPERS = 'signal|model|input|of|control|FormControl|BehaviorSubject|String|atob|btoa';

// Literals assigned to something with a sensitive name, the "value" group is checked afterwards
const VALUE_RULES = [
  [
    'quoted-assignment',
    String.raw`${NAME}${CLOSE}\s*(?::\s*[A-Za-z<>| ]+)?\s*(?:=>|===|==|=|:)\s*${VALUE}`,
  ],
  // The comma form only counts as the first argument of a call, an array of names is not a secret
  ['quoted-argument', String.raw`\(\s*${QUOTE}${NAME}${QUOTE}\s*,\s*${VALUE}`],
  // Upper case constants used as the key of a call, such as setItem(PLATFORM_KEY_ENTRY, '...')
  [
    'constant-argument',
    String.raw`\(\s*(?:[\w$]+\.)*[A-Z0-9_]*(?:${CONSTANT_KEYWORD})[A-Z0-9_]*\s*,\s*${VALUE}`,
    'g',
  ],
  ['fallback-literal', String.raw`${NAME}[^;]{0,60}?(?:\?\?|\|\|)=?\s*${VALUE}`],
  [
    'wrapped-literal',
    String.raw`${NAME}${CLOSE}${TYPE}\s*[=:]\s*(?:new\s+)?(?:[\w$]+\??\.)*(?:${WRAPPERS})(?:<[^()]*>)?\(\s*${VALUE}`,
  ],
  [
    'setter-literal',
    String.raw`${NAME}${CLOSE}\)?[?!]?\.(?:setValue|patchValue|set|next)\(\s*${VALUE}`,
  ],
  ['config-entry', String.raw`\b(?:key|name)\s*=\s*(?<k>["'])${NAME}\k<k>\s+value\s*=\s*${VALUE}`],
  ['config-entry', String.raw`\bvalue\s*=\s*${VALUE}\s+(?:key|name)\s*=\s*(?<k>["'])${NAME}\k<k>`],
  [
    'api-key-header',
    String.raw`X-(?:Platform|Api)-Key(?:${QUOTE}\]?\s*[:=,]\s*${QUOTE}|\s*[:=]\s*${QUOTE}?)(?<value>[A-Za-z0-9+/=_-]{16,})`,
  ],
].map(([rule, source, flags = 'gi']) => [rule, new RegExp(source, flags)]);

// NAME=value and name: value, only meaningful outside source code
const BARE = new RegExp(
  String.raw`^\s*(?:-\s+)?(?:(?:export|set|ENV|ARG)\s+|\$env:)?["']?${NAME}["']?\s*(?<separator>=|:\s)\s*(?!${QUOTE})(?<value>\$\{(?:[^{}]|\{[^{}]*\})*\}\S*|\S{6,})\s*(?<rest>.*)$`,
  'i',
);
const BARE_FILE =
  /(\.(env[^/]*|ya?ml|sh|md|txt|conf|template|ini|properties|npmrc|toml|ps1)|Dockerfile)$/i;

// Values that are obviously not a secret
const HARMLESS = [
  // Placeholders
  /^<[^<>]*>$/,
  /^[*.…]+$/,
  // Complete references to somewhere else, anything glued to them is judged as a literal
  /^\$[A-Z_][A-Z0-9_]*$/,
  /^\$\{[A-Za-z_]\w*\}$/,
  /^\$\{[A-Za-z_]\w*:?\?[^{}]*\}$/,
  /^\$env:[A-Za-z_]\w*$/,
  /^\$\{\{[^{}]*\}\}$/,
  /^\{\{[^{}]*\}\}$/,
  // Fictitious test values, only lower case words so a real secret cannot imitate them
  /^(fake|dummy)-[a-z-]+-not-real$/,
  // Names of something else: headers, error codes and session storage entries
  /^X(-[A-Z][a-z]+)+$/,
  /^[A-Z][A-Za-z]*(\.[A-Z][A-Za-z]*)+$/,
  /^sbw\.[A-Za-z]+$/,
  // Input types and autocomplete values
  /^(new-|current-)?password$/,
  // Texts of the user interface, so a real passphrase shaped like a sentence goes unnoticed
  /^[^\s]+(\s+[^\s]+){2,}$/,
  /^\p{L}+( \p{L}+)+[.:]?$/u,
];

// A reference with a fallback is as safe as the fallback itself
const WITH_FALLBACK = /^\$\{[A-Za-z_]\w*:?[-=+](?<fallback>.*)\}$/;

function isHarmless(value) {
  const fallback = WITH_FALLBACK.exec(value)?.groups.fallback;
  if (fallback !== undefined) {
    return fallback.length < 6 || isHarmless(fallback);
  }

  return HARMLESS.some((pattern) => pattern.test(value));
}

// In a template [name]="member.call()" binds an expression of the component, a literal would be quoted again
const TEMPLATE_FILE = /\.(html|ts)$/i;
const EXPRESSION = /^!{0,2}[A-Za-z_$][\w$]*(\(\))?(!?\??\.[A-Za-z_$][\w$]*(\(\))?)*!?$/;

function isBinding(file, line, match) {
  const bracket = match.index - 1;
  return (
    TEMPLATE_FILE.test(file) &&
    line[bracket] === '[' &&
    /^\s?$/.test(line.charAt(bracket - 1)) &&
    /\]=["']/.test(match[0]) &&
    EXPRESSION.test(match.groups.value)
  );
}

// These two packages have a sensitive word in their name, only their version ranges are excused
const KNOWN_DEPENDENCY = /^\s*"(?:js-tokens|@inquirer\/password)"\s*:\s*"(?<range>[^"]*)",?\s*$/;
const MANIFEST_FILE = /(^|\/)package(-lock)?\.json$/;
const COMPARATOR = String.raw`(?:[\^~]\d+(\.(\d+|x|\*)){0,2}|([<>]=?)?\d+\.\d+\.\d+)(-[0-9A-Za-z.-]+)?`;
const VERSION_RANGE = new RegExp(String.raw`^${COMPARATOR}((\s*\|\|\s*|\s+)${COMPARATOR})*$`);

function isKnownDependency(file, line) {
  const range = KNOWN_DEPENDENCY.exec(line)?.groups.range;
  return MANIFEST_FILE.test(file) && range !== undefined && VERSION_RANGE.test(range);
}

// In documentation "Name: words" is a sentence when the first word is plain prose
const PROSE_WORD = /^\p{L}+(-\p{L}+)*[.,;:]?$/u;

function isProse(file, { separator, value, rest }) {
  return (
    /\.(md|txt)$/i.test(file) &&
    separator.startsWith(':') &&
    rest !== '' &&
    !rest.startsWith('#') &&
    PROSE_WORD.test(value.replace(/^[*_]+|[*_]+$/g, ''))
  );
}

export function isForbiddenFile(file) {
  return FORBIDDEN_FILE.test(file);
}

/** Name of the rule that a line of a file breaks, null when it looks harmless. */
export function findSecret(file, line) {
  const token = TOKEN_RULES.find(([, pattern]) => pattern.test(line));
  if (token) {
    return token[0];
  }

  if (isKnownDependency(file, line)) {
    return null;
  }

  for (const [rule, pattern] of VALUE_RULES) {
    for (const match of line.matchAll(pattern)) {
      if (!isHarmless(match.groups.value) && !isBinding(file, line, match)) {
        return rule;
      }
    }
  }

  const bare = BARE_FILE.test(file) ? BARE.exec(line)?.groups : undefined;
  if (!bare || isProse(file, bare) || isHarmless(bare.value.replace(/[;,"'`]+$/, ''))) {
    return null;
  }

  return 'bare-assignment';
}
