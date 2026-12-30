// Decides if Claude may run a command or write a file. It returns a reason, or undefined.
// This stops accidents. The real walls are GitHub's rules and the database permissions.
import { findSecrets } from './secrets.mjs';

const commandRules = [
  [
    /\bgit\b[^|;&]*\bpush\b[^|;&]*(\s--force(?!-)|\s--force-with-lease|\s-[a-z]*f\b|\s\+\S)/,
    'A force push can erase the work of others. Add a new commit instead.',
  ],
  [
    /\bgit\b[^|;&]*\bpush\b[^|;&]*(\s|:)(refs\/heads\/)?main\b/,
    'Never push to main. Push your branch and open a pull request.',
  ],
  [
    /\bgit\b[^|;&]*(--no-verify|\bcommit\b[^|;&]*\s-[a-z]*n[a-z]*\b|core\.hooksPath)/,
    'Do not skip the checks. Read what failed and fix the cause.',
  ],
  [
    /\bsupabase\b[^|;&]*(--remote|--linked|--db-url|--project-ref)/,
    'This changes or reads the hosted database. A person runs it after the pull request is merged.',
  ],
  [/\bstripe\b[^|;&]*--live\b/, 'Never use live Stripe mode from here. Real money moves.'],
  [
    /\bnpm\b[^|;&]*(--force|--legacy-peer-deps|--min-release-age[= ]0\b|--dangerously)/,
    'This turns off a package safety check. Choose versions that work together instead.',
  ],
  [
    /\b(cat|less|more|head|tail|bat|sed|awk|grep|rg|cp|open)\b[^|;&]*\.env(?!\.example)\b/,
    'Do not print or copy an .env file. Run the program with: node --env-file=<file>',
  ],
];

const withoutText = (command) =>
  command
    .replace(/<<-?\s*['"]?(\w+)['"]?[^]*?\n\s*\1\b/g, ' ')
    .replace(/'[^']*'/g, ' ')
    .replace(/"[^"]*"/g, ' ');

/** @param {{tool_name?: string, tool_input?: Record<string, unknown>}} call */
export function whyBlocked({ tool_name: tool, tool_input: input = {} }) {
  if (tool === 'Bash') {
    const command = String(input.command ?? '');
    if (findSecrets(command).length > 0) {
      return 'This command holds a private key. Keep it in a git-ignored .env file.';
    }
    return commandRules.find(([pattern]) => pattern.test(withoutText(command)))?.[1];
  }

  const path = String(input.file_path ?? '');
  const text = String(input.content ?? input.new_string ?? '');
  if (findSecrets(text).length > 0 && !/\.env(\.local)?$/.test(path)) {
    return 'This text holds a private key. Keep it in a git-ignored .env file.';
  }
  if (/package-lock\.json$/.test(path)) return 'npm writes this file. Run npm install instead.';
  return undefined;
}
