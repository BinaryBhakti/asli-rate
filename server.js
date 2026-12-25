// Local development only. In production the host serves public/ and api/.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { POST as check } from './api/check.js';
import { POST as speak } from './api/speak.js';

const API = { '/api/check': check, '/api/speak': speak };

const FILES = { '/': ['index.html', 'text/html'], '/loan.js': ['loan.js', 'text/javascript'], '/strings.js': ['strings.js', 'text/javascript'], '/app.js': ['app.js', 'text/javascript'], '/style.css': ['style.css', 'text/css'] };

http.createServer(async (req, res) => {
  if (req.method === 'POST' && Object.hasOwn(API, req.url)) {
    const r = await API[req.url](new Request(`http://localhost${req.url}`, { method: 'POST', headers: req.headers, body: req, duplex: 'half' }));
    res.writeHead(r.status, { 'Content-Type': r.headers.get('content-type') }).end(Buffer.from(await r.arrayBuffer()));
  } else if (FILES[req.url]) {
    const [name, type] = FILES[req.url];
    res.writeHead(200, { 'Content-Type': `${type}; charset=utf-8` }).end(await readFile(new URL(`public/${name}`, import.meta.url)));
  } else res.writeHead(404).end();
}).listen(3000, '127.0.0.1', () => console.log('http://localhost:3000'));
