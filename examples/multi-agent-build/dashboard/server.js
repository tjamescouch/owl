const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = 5050;

const securityHeaders = {
  'Strict-Transport-Security': 'max-age=63072000; includeSubDomains',
  'X-Frame-Options': 'DENY',
  'X-Content-Type-Options': 'nosniff',
  'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self' http://localhost:3000 ws://localhost:3000",
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-XSS-Protection': '0'
};

const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
};

const server = http.createServer((req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { ...securityHeaders, 'Allow': 'GET, HEAD' });
    res.end('Method Not Allowed');
    return;
  }

  const url = req.url.split('?')[0];
  const file = url === '/' || url === '/index.html'
    ? 'index.html'
    : url === '/dashboard.js'
      ? 'dashboard.js'
      : null;

  if (!file) {
    res.writeHead(404, securityHeaders);
    res.end('Not found');
    return;
  }

  const ext = path.extname(file);
  res.writeHead(200, { ...securityHeaders, 'Content-Type': types[ext] || 'text/plain' });
  res.end(fs.readFileSync(path.join(__dirname, file)));
});

server.listen(PORT, () => {
  console.log(`Dashboard UI running at http://localhost:${PORT}`);
});
