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

      const shareFile = join(sharesDir, `${shareId}.json`);
      let existingRecord = null;
      if (existsSync(shareFile)) {
        try {
          existingRecord = JSON.parse(readFileSync(shareFile, 'utf8'));
        } catch {
          existingRecord = null;
        }
      }

      const ownerToken =
        existingRecord?.ownerToken ||
        sanitizeId(body?.ownerToken) ||
        randomBytes(12).toString('hex');

      // Preserve existing server comments per postId when owner updates their share
      const existingCommentsByPost = new Map();
      if (Array.isArray(existingRecord?.posts)) {
        for (const p of existingRecord.posts) {
          if (p?.id && Array.isArray(p.comments)) {
            existingCommentsByPost.set(p.id, p.comments);
          }
        }
      }

      const incomingPosts = Array.isArray(body.posts) ? body.posts : [];
      const mergedPosts = incomingPosts.map((p) => ({
        ...p,
        comments: existingCommentsByPost.get(p.id) ?? (Array.isArray(p.comments) ? p.comments : []),
      }));

      const record = {
        id: shareId,
        ownerToken,
        updatedAt: Date.now(),
        profile: body.profile,
        settings: body.settings,
        posts: mergedPosts,
      };

      const serialized = JSON.stringify(record);
      writeFileSync(shareFile, serialized, 'utf8');
      writeFileSync(join(sharesDir, 'latest.json'), serialized, 'utf8');

      sendJson(res, 200, {
        id: shareId,
        ownerToken,
        updatedAt: record.updatedAt,
      });
    } catch (err) {
      sendJson(res, 400, { error: err instanceof Error ? err.message : 'Gagal menyimpan share' });
    }
    return;
  }

  // 2b) Add a comment to a shared post -> POST /api/shares/:id/comments
  const addCommentMatch = reqPath.match(/^\/api\/shares\/([a-zA-Z0-9_-]+)\/comments$/);
  if (method === 'POST' && addCommentMatch) {
    const shareId = sanitizeId(addCommentMatch[1]);
    const shareFile = join(sharesDir, `${shareId}.json`);
    if (!shareId || !existsSync(shareFile)) {
      sendJson(res, 404, { error: 'Link pratinjau tidak ditemukan' });
      return;
    }
    try {
      const body = await readJsonBody(req, 64 * 1024);
      const postId = typeof body?.postId === 'string' ? body.postId : '';
      const author = String(body?.author || 'Viewer').trim().slice(0, 40) || 'Viewer';
      const text = String(body?.text || '').trim().slice(0, 500);
      if (!postId || !text) {
        sendJson(res, 400, { error: 'Komentar tidak boleh kosong' });
        return;
      }

      const record = JSON.parse(readFileSync(shareFile, 'utf8'));
      const post = Array.isArray(record.posts)
        ? record.posts.find((p) => p.id === postId)
        : null;
      if (!post) {
        sendJson(res, 404, { error: 'Postingan tidak ditemukan' });
        return;
      }

      const comment = {
        id: `cmt_${Date.now().toString(36)}_${randomBytes(3).toString('hex')}`,
        author,
        text,
        createdAt: Date.now(),
      };
      if (!Array.isArray(post.comments)) post.comments = [];
      post.comments.push(comment);

      writeFileSync(shareFile, JSON.stringify(record), 'utf8');
      sendJson(res, 201, { comment });
    } catch (err) {
      sendJson(res, 400, { error: err instanceof Error ? err.message : 'Gagal mengirim komentar' });
    }
    return;
  }

  // 2c) Delete a comment (owner only) -> DELETE /api/shares/:id/comments/:commentId
  const delCommentMatch = reqPath.match(
    /^\/api\/shares\/([a-zA-Z0-9_-]+)\/comments\/([a-zA-Z0-9_-]+)$/
  );
  if (method === 'DELETE' && delCommentMatch) {
    const shareId = sanitizeId(delCommentMatch[1]);
    const commentId = sanitizeId(delCommentMatch[2]);
    const shareFile = join(sharesDir, `${shareId}.json`);
    if (!shareId || !existsSync(shareFile)) {
      sendJson(res, 404, { error: 'Link pratinjau tidak ditemukan' });
      return;
    }
    try {
      const record = JSON.parse(readFileSync(shareFile, 'utf8'));
      const providedToken = String(req.headers['x-owner-token'] || '');
      if (record.ownerToken && providedToken !== record.ownerToken) {
        sendJson(res, 403, { error: 'Hanya pemilik feed yang bisa menghapus komentar' });
        return;
      }

      let removed = false;
      if (Array.isArray(record.posts)) {
        for (const p of record.posts) {
          if (Array.isArray(p.comments)) {
            const before = p.comments.length;
            p.comments = p.comments.filter((c) => c.id !== commentId);
            if (p.comments.length < before) removed = true;
          }
        }
      }

      if (removed) {
        writeFileSync(shareFile, JSON.stringify(record), 'utf8');
      }
      sendJson(res, 200, { deleted: removed });
    } catch {
      sendJson(res, 500, { error: 'Gagal menghapus komentar' });
    }
    return;
  }

  // 3) Fetch shared feed -> GET /api/shares/:id (strip ownerToken from public response)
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
      const record = JSON.parse(readFileSync(shareFile, 'utf8'));
      const { ownerToken: _secret, ...publicRecord } = record;
      sendJson(res, 200, publicRecord);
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
