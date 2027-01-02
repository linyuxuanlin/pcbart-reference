'use strict';
const http = require('node:http'),
  fs = require('node:fs'),
  path = require('node:path');
const root = path.resolve(__dirname, '../public');
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
};

// Mirror the single site-wide static asset rule. Fail on unsupported scoping.
const [scope, ...lines] = fs.readFileSync(path.join(root, '_headers'), 'utf8').trim().split(/\r?\n/);
if (scope !== '/*') throw Error('Expected global headers');
const headers = {};
for (const line of lines) {
  const match = /^\s+([\w-]+):\s+(.+)$/.exec(line);
  if (!match) throw Error('Unsupported _headers rule: ' + line);
  headers[match[1]] = match[2];
}
if (!headers['Content-Security-Policy']) throw Error('Missing enforced CSP');

function serve(req, res) {
  try {
    let pathname = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname);
    if (pathname.endsWith('/')) pathname += 'index.html';
    const file = path.resolve(root, '.' + pathname);
    if (!file.startsWith(root + path.sep) || !fs.statSync(file).isFile()) throw Error('Invalid path');
    res.writeHead(200, { ...headers, 'Content-Type': types[path.extname(file)] || 'application/octet-stream' });
    if (req.method === 'HEAD') res.end();
    else fs.createReadStream(file).pipe(res);
  } catch {
    res.writeHead(404, { ...headers, 'Content-Type': types['.txt'] });
    res.end('Not found');
  }
}

module.exports = serve;
if (require.main === module) {
  const port = Number(process.env.PORT || 18766);
  http.createServer(serve).listen(port, '127.0.0.1', () =>
    console.log('Local PCB Art Reference: http://127.0.0.1:' + port),
  );
}
