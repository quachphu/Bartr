// Runs after Claude edits a file: formats it, then lints it. Claude sees what is still wrong.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { text } from 'node:stream/consumers';

const root = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
const file = JSON.parse(await text(process.stdin)).tool_input?.file_path ?? '';
const inside = relative(root, file);
if (!file || inside.startsWith('..') || !existsSync(file)) process.exit(0);

const run = (tool, args, cwd = root) =>
  spawnSync(process.execPath, [join(root, 'node_modules', ...tool), ...args], {
    cwd,
    encoding: 'utf8',
  });

run(['prettier', 'bin', 'prettier.cjs'], ['--write', '--ignore-unknown', file]);

const app = /^apps[\\/](mobile|web)[\\/].*\.(ts|tsx)$/.exec(inside);
if (app) {
  const folder = join(root, 'apps', app[1]);
  const result = run(
    ['eslint', 'bin', 'eslint.js'],
    ['--fix', relative(folder, file).split(sep).join('/')],
    folder,
  );
  if (result.status !== 0) {
    console.error(result.stdout || result.stderr);
    process.exit(2);
  }
}
