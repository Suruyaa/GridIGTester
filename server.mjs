import { randomBytes } from 'node:crypto';
import { createReadStream, createWriteStream, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = fileURLToPath(new URL('.', import.meta.url));
const distDir = resolve(__dirname, 'dist');
const dataDir = resolve(__dirname, 'data');
const uploadsDir = join(dataDir, 'uploads');
const sharesDir = join(dataDir, 'shares');

mkdirSync(uploadsDir, { recursive: true });
mkdirSync(sharesDir, { recursive: true });

const port = Number(process.env.PORT) || 3000;
const host = '0.0.0.0';
const MAX_UPLOAD_BYTES = 15 * 1024 * 1024; // 15 MB per image
const MAX_JSON_BYTES = 5 * 1024 * 1024;    // 5 MB share metadata

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

const ALLOWED_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp']);

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function readJsonBody(req, maxBytes) {
  return new Promise((resolvePromise, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(new Error('Payload terlalu besar'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        resolvePromise(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(new Error('JSON tidak valid'));
      }
    });
    req.on('error', reject);
  });
}

function sanitizeId(raw) {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32);
}

const server = createServer(async (req, res) => {
  const method = req.method || 'GET';
  const reqPath = (req.url || '/').split('?')[0];

  // 1) Upload single image binary -> /api/upload
  if (method === 'POST' && reqPath === '/api/upload') {
    const rawExt = String(req.headers['x-file-ext'] || '.jpg').toLowerCase();
    const ext = ALLOWED_EXTS.has(rawExt) ? rawExt : '.jpg';
    const filename = `${Date.now().toString(36)}-${randomBytes(5).toString('hex')}${ext}`;
    const targetPath = join(uploadsDir, filename);

    let size = 0;
    let aborted = false;
    const out = createWriteStream(targetPath);

    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_UPLOAD_BYTES) {
        aborted = true;
        out.destroy();
        req.destroy();
        sendJson(res, 413, { error: 'Ukuran gambar maksimal 15MB' });
      }
    });

    req.pipe(out);

    out.on('finish', () => {
      if (!aborted) {
        sendJson(res, 200, { url: `/uploads/${filename}` });
      }
    });

    out.on('error', () => {
      if (!aborted) {
        sendJson(res, 500, { error: 'Gagal menyimpan gambar di server' });
      }
    });
    return;
  }

  // 2) Publish / update shared feed -> POST /api/shares
  if (method === 'POST' && reqPath === '/api/shares') {
    try {
      const body = await readJsonBody(req, MAX_JSON_BYTES);
      const requestedId = sanitizeId(body?.id);
      const shareId = requestedId && requestedId !== 'latest'
        ? requestedId
        : randomBytes(4).toString('hex');

      const record = {
        id: shareId,
        updatedAt: Date.now(),
        profile: body.profile,
        settings: body.settings,
        posts: Array.isArray(body.posts) ? body.posts : [],
      };

      const serialized = JSON.stringify(record);
      writeFileSync(join(sharesDir, `${shareId}.json`), serialized, 'utf8');
      writeFileSync(join(sharesDir, 'latest.json'), serialized, 'utf8');

      sendJson(res, 200, { id: shareId, updatedAt: record.updatedAt });
    } catch (err) {
      sendJson(res, 400, { error: err instanceof Error ? err.message : 'Gagal menyimpan share' });
    }
    return;
  }

  // 3) Fetch shared feed -> GET /api/shares/:id
  if (method === 'GET' && reqPath.startsWith('/api/shares/')) {
    const shareId = sanitizeId(reqPath.slice('/api/shares/'.length));
    if (!shareId) {
      sendJson(res, 400, { error: 'ID share tidak valid' });
      return;
    }
    const shareFile = join(sharesDir, `${shareId}.json`);
    if (!existsSync(shareFile)) {
      sendJson(res, 404, { error: 'Link pratinjau tidak ditemukan' });
      return;
    }
    try {
      const data = readFileSync(shareFile, 'utf8');
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-cache',
      });
      res.end(data);
    } catch {
      sendJson(res, 500, { error: 'Gagal membaca data share' });
    }
    return;
  }

  // 4) Serve uploaded shared images -> GET /uploads/:file
  if (method === 'GET' && reqPath.startsWith('/uploads/')) {
    const fileName = reqPath.slice('/uploads/'.length).replace(/[^a-zA-Z0-9._-]/g, '');
    const filePath = resolve(uploadsDir, fileName);
    if (!filePath.startsWith(uploadsDir) || !existsSync(filePath) || statSync(filePath).isDirectory()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return;
    }
    const ext = extname(filePath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'Cache-Control': 'public, max-age=31536000, immutable',
    });
    createReadStream(filePath).pipe(res);
    return;
  }

  // 5) Static frontend SPA from dist/
  let safePath = reqPath === '/' ? 'index.html' : reqPath.replace(/^\/+/, '');
  let filePath = resolve(distDir, safePath);

  if (!filePath.startsWith(distDir)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }

  if (!existsSync(filePath) || statSync(filePath).isDirectory()) {
    filePath = join(distDir, 'index.html');
  }

  const ext = extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  const isHashedAsset = reqPath.startsWith('/assets/');

  res.writeHead(
    200,
    isHashedAsset
      ? {
          'Content-Type': contentType,
          'Cache-Control': 'public, max-age=31536000, immutable',
        }
      : {
          'Content-Type': contentType,
          'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
          Pragma: 'no-cache',
          Expires: '0',
        }
  );

  createReadStream(filePath).pipe(res);
});

server.listen(port, host, () => {
  console.log(`IG GridLab server running at http://${host}:${port}`);
});
