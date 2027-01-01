// Shows the finished web build of the app. Every address that is not a file opens the app itself, which
// then shows the right screen. Usage: node e2e/serve.mjs <folder> <port>
import { createReadStream, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';

const [folder = 'dist-web', port = '3200'] = process.argv.slice(2);
const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.ttf': 'font/ttf',
  '.ico': 'image/x-icon',
};
const isFile = (path) => statSync(path, { throwIfNoEntry: false })?.isFile() ?? false;

createServer((request, response) => {
  const { pathname } = new URL(request.url, 'http://localhost');
  const asked = join(folder, normalize(decodeURIComponent(pathname)));
  const file = isFile(asked) ? asked : join(folder, 'index.html');
  response.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' });
  createReadStream(file).pipe(response);
}).listen(Number(port), '127.0.0.1');
