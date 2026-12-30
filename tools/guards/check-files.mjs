// Reads every file that git tracks, or would add, and stops on what must never be published.
import { execFileSync } from 'node:child_process';
import { readFileSync, statSync } from 'node:fs';
import { extname } from 'node:path';

import { findSecrets } from './secrets.mjs';

const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 1e8 });
const files = git('ls-files', '-z', '--cached', '--others', '--exclude-standard').split('\0');
const forbiddenNames =
  /(^|\/)\.env(\.(?!example$)[^/]+)?$|\.(pem|p8|p12|jks|keystore|mobileprovision)$/;
const pictures = new Set([
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.gif',
  '.ico',
  '.ttf',
  '.otf',
  '.woff2',
]);
const problems = [];

for (const file of new Set(files.filter(Boolean))) {
  if (forbiddenNames.test(file)) problems.push(`${file}: this kind of file holds secrets.`);
  if (pictures.has(extname(file))) continue;
  const info = statSync(file, { throwIfNoEntry: false });
  if (!info?.isFile() || info.size > 2_000_000) continue;

  const text = readFileSync(file, 'utf8');
  for (const { kind, line } of findSecrets(text)) {
    problems.push(
      `${file}:${line}: ${kind}. Move it to a git-ignored .env file and replace the key.`,
    );
  }
  if (/\.(ts|tsx)$/.test(file) && !file.startsWith('.claude/')) {
    if (/eslint-disable\s*\*\//.test(text)) {
      problems.push(`${file}: turns off every lint rule. Fix the cause, or name one rule.`);
    }
    if (/@ts-nocheck/.test(text)) problems.push(`${file}: turns off type checks. Fix the types.`);
  }
}

if (problems.length > 0) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log(`${files.length - 1} files hold no secrets.`);
