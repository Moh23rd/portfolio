// Tiny static server for the video tools (root = repo workspace).
// Serves the built site under /portfolio/ (matching vite base) and the
// video folder under /video/.
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const PORT = parseInt(process.env.PORT || '4180', 10);
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.vcf': 'text/vcard; charset=utf-8',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.mp4': 'video/mp4',
};

http.createServer((req, res) => {
  const urlPath = decodeURIComponent(req.url.split('?')[0]);
  let file;
  if (urlPath === '/portfolio' || urlPath === '/portfolio/') {
    file = path.join(DIST, 'index.html');
  } else if (urlPath.startsWith('/portfolio/')) {
    file = path.join(DIST, urlPath.slice('/portfolio/'.length));
  } else {
    file = path.join(ROOT, path.normalize(urlPath));
  }
  const base = file.startsWith(DIST) ? DIST : ROOT;
  if (file !== DIST && !file.startsWith(base + path.sep)) { res.writeHead(403); res.end(); return; }
  fs.readFile(file, (err, buf) => {
    if (err) { res.writeHead(404); res.end('not found'); return; }
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': 'no-store',
    });
    res.end(buf);
  });
}).listen(PORT, '127.0.0.1', () => console.log('video server on', PORT));
