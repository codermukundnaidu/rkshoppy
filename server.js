const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = 3334;
const DIR = __dirname;

const MIME = {
  '.html': 'text/html', '.css': 'text/css', '.js': 'application/javascript',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
};

http.createServer((req, res) => {
  let url = req.url === '/' ? '/nk-index.html' : req.url;
  const filePath = path.join(DIR, url.split('?')[0]);
  const ext = path.extname(filePath);

  if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'text/plain' });
    fs.createReadStream(filePath).pipe(res);
  } else {
    res.writeHead(302, { Location: '/nk-index.html' }); res.end();
  }
}).listen(PORT, '0.0.0.0', () => console.log(`RK Super Shoppy - http://localhost:${PORT}`));
