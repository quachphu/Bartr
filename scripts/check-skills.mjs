// Checks that every design skill is installed, readable and complete.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '.claude');
const lock = JSON.parse(readFileSync(join(root, 'skills-lock.json'), 'utf8'));
const expected = Object.keys(lock.skills);
const installed = readdirSync(join(root, 'skills'), { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name);
const problems = [];

for (const name of expected) {
  if (!installed.includes(name)) problems.push(`${name}: listed but not installed`);
}

for (const name of installed) {
  const folder = join(root, 'skills', name);
  const file = join(folder, 'SKILL.md');
  if (!expected.includes(name)) problems.push(`${name}: installed but not in skills-lock.json`);
  if (lock.excluded.includes(name)) problems.push(`${name}: was left out on purpose`);
  if (!existsSync(file)) {
    problems.push(`${name}: SKILL.md is missing`);
    continue;
  }

  const text = readFileSync(file, 'utf8');
  const header = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text)?.[1] ?? '';
  const declared = /^name:\s*["']?([^"'\r\n]+)/m.exec(header)?.[1]?.trim();
  if (declared !== name) problems.push(`${name}: header name is "${declared}"`);
  if (!/^description:\s*\S/m.test(header)) problems.push(`${name}: description is missing`);

  for (const [, link] of text.matchAll(/\]\((?!https?:|#|mailto:)([^)\s#]+)[^)]*\)/g)) {
    // Links to other Figma skills are answered by the Figma plugin, not by this folder.
    if (link.startsWith('../figma-')) continue;
    if (!existsSync(resolve(folder, link))) problems.push(`${name}: broken link ${link}`);
  }
}

if (!existsSync(join(root, 'skills/apple-design/references/hig/buttons.md'))) {
  console.log('Note: Apple guideline pages are not on this computer. Run: npm run skills:apple');
}
if (problems.length > 0) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log(`${installed.length} design skills are installed and complete.`);
