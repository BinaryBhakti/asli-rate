// Local development only. In production the host serves public/ and api/.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';
import { POST as ask } from './api/ask.js';
import { POST as bargain } from './api/bargain.js';
import { GET as callReady, POST as call } from './api/call.js';
import { POST as check } from './api/check.js';
import { POST as dub } from './api/dub.js';
import { POST as promise } from './api/promise.js';
import { POST as rate } from './api/rate.js';
import { POST as read } from './api/read.js';
import { POST as speak } from './api/speak.js';

const API = { '/api/ask': ask, '/api/dub': dub, '/api/bargain': bargain, '/api/promise': promise, '/api/call': call, '/api/check': check, '/api/rate': rate, '/api/read': read, '/api/speak': speak };
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.mp3': 'audio/mpeg', '.mp4': 'video/mp4', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml' };

http.createServer(async (req, res) => {
  const path = req.url === '/' ? '/index.html' : req.url.split('?')[0];
  if (req.method === 'POST' && Object.hasOwn(API, path)) {
    const r = await API[path](new Request(`http://localhost${path}`, { method: 'POST', headers: req.headers, body: req, duplex: 'half' }));
    res.writeHead(r.status, { 'Content-Type': r.headers.get('content-type') }).end(Buffer.from(await r.arrayBuffer()));
    return;
  }
  if (path === '/api/call') return void res.writeHead(200, { 'Content-Type': 'application/json' }).end(await callReady().text());
  const file = /^(\/[\w-]+)+\.\w+$/.test(path) && TYPE[extname(path)] && await readFile(new URL(`public${path}`, import.meta.url)).catch(() => null);
  if (file) res.writeHead(200, { 'Content-Type': TYPE[extname(path)] }).end(file); else res.writeHead(404).end();
}).listen(process.env.PORT || 3000, '127.0.0.1', () => console.log(`http://localhost:${process.env.PORT || 3000}`));
