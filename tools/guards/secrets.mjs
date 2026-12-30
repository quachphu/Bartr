// Finds private keys in text. Used by the git hooks, the Claude hook and GitHub.
const patterns = [
  ['Stripe secret key', /\b[sr]k_(?:live|test)_[A-Za-z0-9]{16,}/],
  ['Stripe webhook secret', /\bwhsec_[A-Za-z0-9+/=]{16,}/],
  ['Supabase secret key', /\bsb_secret_[A-Za-z0-9_-]{16,}/],
  ['Supabase access token', /\bsbp_[a-f0-9]{32,}/],
  ['Anthropic key', /\bsk-ant-[A-Za-z0-9_-]{16,}/],
  ['OpenAI key', /\bsk-(?:proj-)?[A-Za-z0-9_-]{32,}/],
  ['GitHub token', /\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,})/],
  ['Expo token', /\bEXPO_TOKEN\s*[=:]\s*['"]?[A-Za-z0-9_-]{20,}/],
  ['AWS key', /\bAKIA[A-Z0-9]{16}\b/],
  ['Google key', /\bAIza[A-Za-z0-9_-]{35}/],
  ['Private key file', /-----BEGIN (?:[A-Z]+ )?PRIVATE KEY-----/],
  ['Signed token', /\beyJ[A-Za-z0-9_-]{20,}\.eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}/],
  ['Database address with password', /\bpostgres(?:ql)?:\/\/[^\s:/@]+:(?!postgres@)[^\s:/@]{6,}@/],
];

/** Returns the kind and line of each key. It never returns the key itself. */
export function findSecrets(text) {
  return text
    .split('\n')
    .flatMap((line, index) =>
      patterns
        .filter(([, pattern]) => pattern.test(line))
        .map(([kind]) => ({ kind, line: index + 1 })),
    );
}
