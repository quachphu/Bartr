import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';

import { migrationProblems } from './migrations.mjs';

const folder = 'supabase/migrations';
const quietly = { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] };
const tryGit = (...args) => {
  try {
    return execFileSync('git', args, quietly);
  } catch {
    return undefined;
  }
};

const main = tryGit('rev-parse', '--verify', 'origin/main') ? 'origin/main' : undefined;
if (!main && process.env.CI) {
  console.error('Cannot see origin/main, so old migrations cannot be compared.');
  process.exit(1);
}

const names = readdirSync(folder).filter((name) => name.endsWith('.sql'));
const onMain = (main ? (tryGit('ls-tree', '--name-only', main, `${folder}/`) ?? '') : '')
  .split('\n')
  .filter((path) => path.endsWith('.sql'))
  .map((path) => path.slice(folder.length + 1));

const problems = [
  ...onMain
    .filter((name) => !names.includes(name))
    .map((name) => `${name}: this file is on main. Never delete or rename it.`),
  ...names.flatMap((name) =>
    migrationProblems({
      name,
      text: readFileSync(`${folder}/${name}`, 'utf8'),
      textOnMain: onMain.includes(name) ? tryGit('show', `${main}:${folder}/${name}`) : undefined,
    }),
  ),
];

if (problems.length > 0) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log(`${names.length} migrations follow the rules.`);
