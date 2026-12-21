import {createServer} from 'node:http';
import {createReadStream, readdirSync} from 'node:fs';
import {extname, join} from 'node:path';
import {pipeline} from 'node:stream';
import {createApi} from './api.mjs';

const types = {
  '.html':'text/html; charset=utf-8', '.js':'text/javascript', '.css':'text/css',
  '.json':'application/json', '.wasm':'application/wasm', '.woff2':'font/woff2',
  '.png':'image/png', '.svg':'image/svg+xml', '.mp3':'audio/mpeg'
};

export function productionServer(db, root = 'dist') {
  const api = createApi(db);
  const files = new Map();
  // Only publish known build outputs. Never resolve a client path on disk.
  function collect(dir) {
    for (const item of readdirSync(join(root, dir), {withFileTypes:true})) {
      const name = dir + item.name;
      if (item.isDirectory()) collect(name + '/');
      if (item.isFile() && (types[extname(name)] || /\.(task|onnx)$/.test(name))) {
        files.set('/' + name, join(root, name));
      }
    }
  }
  collect('');
  if (!files.has('/index.html')) throw new Error('Run npm run build first.');
  files.set('/', files.get('/index.html'));
  return createServer((req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'same-origin');
    const path = req.url.split('?')[0];
    if (path.startsWith('/api/')) return api(req, res);
    const file = files.get(path);
    if (!file) return res.writeHead(404).end();
    if (!['GET','HEAD'].includes(req.method)) return res.writeHead(405).end();
    res.setHeader('Content-Type', types[extname(file)] ?? 'application/octet-stream');
    res.setHeader('Cache-Control', path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache');
    if (req.method === 'HEAD') return res.end();
    pipeline(createReadStream(file), res, () => {});
  });
}
