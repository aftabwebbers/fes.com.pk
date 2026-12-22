const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 3000;
const DATA_FILE = path.join(__dirname, 'data', 'site-content.json');
const INQUIRIES_FILE = path.join(__dirname, 'data', 'inquiries.json');
const BACKUPS_DIR = path.join(__dirname, 'data', 'backups');
const UPLOADS_DIR = path.join(__dirname, 'assets', 'images', 'uploads');

// Ensure required directories exist
try {
  [BACKUPS_DIR, UPLOADS_DIR].forEach(dir => {
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  });
} catch(e) {}

const CREDENTIALS_FILE = path.join(__dirname, 'data', 'credentials.json');

// Admin credentials (persisted in data/credentials.json)
let ADMIN_CREDENTIALS = {
  username: 'admin',
  password: 'kamran123'
};

if (fs.existsSync(CREDENTIALS_FILE)) {
  try {
    ADMIN_CREDENTIALS = JSON.parse(fs.readFileSync(CREDENTIALS_FILE, 'utf8'));
  } catch(e) {}
} else {
  try {
    fs.writeFileSync(CREDENTIALS_FILE, JSON.stringify(ADMIN_CREDENTIALS, null, 2), 'utf8');
  } catch(e) {}
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm'
};

function sendJSON(res, statusCode, data) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization'
  });
  res.end(JSON.stringify(data));
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => {
      body += chunk.toString();
      // limit body to 20MB for images
      if (body.length > 20 * 1024 * 1024) {
        reject(new Error('Payload Too Large'));
      }
    });
    req.on('end', () => {
      if (!body) return resolve({});
      try {
        resolve(JSON.parse(body));
      } catch (err) {
        resolve(body);
      }
    });
    req.on('error', reject);
  });
}

const server = http.createServer(async (req, res) => {
  // CORS Preflight
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization'
    });
    return res.end();
  }

  const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = parsedUrl.pathname;

  // ===================== API ROUTES =====================

  // 1. GET /api/content
  if (req.method === 'GET' && pathname === '/api/content') {
    try {
      if (fs.existsSync(DATA_FILE)) {
        const raw = fs.readFileSync(DATA_FILE, 'utf8');
        return sendJSON(res, 200, JSON.parse(raw));
      } else {
        return sendJSON(res, 404, { error: 'Site content not found' });
      }
    } catch (err) {
      return sendJSON(res, 500, { error: 'Error reading site content', details: err.message });
    }
  }

  // 2. POST /api/content - Save site content
  if (req.method === 'POST' && pathname === '/api/content') {
    try {
      const payload = await parseBody(req);
      if (!payload || typeof payload !== 'object') {
        return sendJSON(res, 400, { error: 'Invalid JSON payload' });
      }

      // Create backup copy first
      if (fs.existsSync(DATA_FILE)) {
        const currentData = fs.readFileSync(DATA_FILE, 'utf8');
        const backupName = `backup-${Date.now()}.json`;
        fs.writeFileSync(path.join(BACKUPS_DIR, backupName), currentData, 'utf8');
      }

      // Save new content
      fs.writeFileSync(DATA_FILE, JSON.stringify(payload, null, 2), 'utf8');
      return sendJSON(res, 200, {
        success: true,
        message: 'Website content updated successfully! All changes are now live.',
        updatedAt: new Date().toISOString()
      });
    } catch (err) {
      return sendJSON(res, 500, { error: 'Failed to update content', details: err.message });
    }
  }

  // 3. POST /api/upload - Handle Image Upload (Base64)
  if (req.method === 'POST' && pathname === '/api/upload') {
    try {
      const payload = await parseBody(req);
      const { dataUrl, filename } = payload;

      if (!dataUrl || !dataUrl.startsWith('data:image/')) {
        return sendJSON(res, 400, { error: 'Invalid or missing image dataUrl' });
      }

      const matches = dataUrl.match(/^data:image\/([a-zA-Z0-9+.-]+);base64,(.+)$/);
      if (!matches) {
        return sendJSON(res, 400, { error: 'Invalid base64 image format' });
      }

      let ext = matches[1].toLowerCase();
      if (ext === 'svg+xml') ext = 'svg';
      if (ext === 'jpeg') ext = 'jpg';

      const buffer = Buffer.from(matches[2], 'base64');
      const safeName = (filename || 'uploaded-image')
        .toLowerCase()
        .replace(/[^a-z0-9_-]/g, '-')
        .replace(/-+/g, '-');
      const uniqueFileName = `${Date.now()}-${safeName}.${ext}`;
      const savePath = path.join(UPLOADS_DIR, uniqueFileName);

      fs.writeFileSync(savePath, buffer);

      const publicUrl = `assets/images/uploads/${uniqueFileName}`;
      return sendJSON(res, 200, {
        success: true,
        url: publicUrl,
        filename: uniqueFileName,
        size: buffer.length
      });
    } catch (err) {
      return sendJSON(res, 500, { error: 'Upload failed', details: err.message });
    }
  }

  // 4. GET /api/inquiries - List inquiries
  if (req.method === 'GET' && pathname === '/api/inquiries') {
    try {
      let list = [];
      if (fs.existsSync(INQUIRIES_FILE)) {
        list = JSON.parse(fs.readFileSync(INQUIRIES_FILE, 'utf8'));
      }
      return sendJSON(res, 200, list);
    } catch (err) {
      return sendJSON(res, 500, { error: 'Error reading inquiries', details: err.message });
    }
  }

  // 5. POST /api/inquiry - Submit new inquiry from website form
  if (req.method === 'POST' && pathname === '/api/inquiry') {
    try {
      const payload = await parseBody(req);
      let list = [];
      if (fs.existsSync(INQUIRIES_FILE)) {
        try { list = JSON.parse(fs.readFileSync(INQUIRIES_FILE, 'utf8')); } catch(e) {}
      }

      const newInquiry = {
        id: 'inq-' + Date.now(),
        timestamp: new Date().toISOString(),
        studentName: payload.studentName || 'Not Provided',
        parentName: payload.parentName || 'Not Provided',
        grade: payload.grade || 'Not Specified',
        phone: payload.phone || 'Not Provided',
        message: payload.message || '',
        status: 'new'
      };

      list.unshift(newInquiry);
      fs.writeFileSync(INQUIRIES_FILE, JSON.stringify(list, null, 2), 'utf8');

      return sendJSON(res, 201, {
        success: true,
        message: 'Your admission inquiry has been received! Our administration desk will contact you soon.',
        inquiry: newInquiry
      });
    } catch (err) {
      return sendJSON(res, 500, { error: 'Failed to record inquiry', details: err.message });
    }
  }

  // 6. POST /api/inquiries/update - Update status or delete inquiry
  if (req.method === 'POST' && pathname === '/api/inquiries/update') {
    try {
      const payload = await parseBody(req);
      const { id, action, status } = payload;

      let list = [];
      if (fs.existsSync(INQUIRIES_FILE)) {
        list = JSON.parse(fs.readFileSync(INQUIRIES_FILE, 'utf8'));
      }

      if (action === 'delete') {
        list = list.filter(item => item.id !== id);
      } else if (action === 'status') {
        const item = list.find(item => item.id === id);
        if (item) item.status = status;
      }

      fs.writeFileSync(INQUIRIES_FILE, JSON.stringify(list, null, 2), 'utf8');
      return sendJSON(res, 200, { success: true, list });
    } catch (err) {
      return sendJSON(res, 500, { error: 'Failed to update inquiries', details: err.message });
    }
  }

  // 7. POST /api/auth/login - Admin Login
  if (req.method === 'POST' && pathname === '/api/auth/login') {
    try {
      const payload = await parseBody(req);
      const { username, password } = payload;
      if (username === ADMIN_CREDENTIALS.username && password === ADMIN_CREDENTIALS.password) {
        return sendJSON(res, 200, {
          success: true,
          token: 'fes-admin-token-' + Date.now(),
          user: { username: 'admin', role: 'Super Administrator' }
        });
      } else {
        return sendJSON(res, 401, { error: 'Invalid admin username or password' });
      }
    } catch (err) {
      return sendJSON(res, 500, { error: 'Authentication error' });
    }
  }

  // 8. POST /api/auth/change-password
  if (req.method === 'POST' && pathname === '/api/auth/change-password') {
    try {
      const payload = await parseBody(req);
      const { currentPassword, newPassword } = payload;
      if (currentPassword === ADMIN_CREDENTIALS.password) {
        if (!newPassword || newPassword.length < 6) {
          return sendJSON(res, 400, { error: 'New password must be at least 6 characters' });
        }
        ADMIN_CREDENTIALS.password = newPassword;
        fs.writeFileSync(CREDENTIALS_FILE, JSON.stringify(ADMIN_CREDENTIALS, null, 2), 'utf8');
        return sendJSON(res, 200, { success: true, message: 'Admin password changed successfully' });
      } else {
        return sendJSON(res, 401, { error: 'Current password incorrect' });
      }
    } catch (err) {
      return sendJSON(res, 500, { error: 'Password change error' });
    }
  }

  // ===================== STATIC FILE SERVING =====================
  // Redirect /admin to /admin/ so relative assets resolve properly
  if (pathname === '/admin') {
    res.writeHead(302, { 'Location': '/admin/' });
    return res.end();
  }

  let reqUrl = pathname;
  if (reqUrl === '/' || reqUrl === '') reqUrl = '/index.html';
  if (reqUrl === '/admin/' || reqUrl === '/admin') reqUrl = '/admin/index.html';
  if (reqUrl === '/admin.css') reqUrl = '/admin/admin.css';
  if (reqUrl === '/admin.js') reqUrl = '/admin/admin.js';

  const filePath = path.join(__dirname, reqUrl);
  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';

  fs.readFile(filePath, (err, content) => {
    if (err) {
      if (err.code === 'ENOENT') {
        fs.readFile(path.join(__dirname, '404.html'), (err404, content404) => {
          res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
          res.end(content404 || '404 Not Found', 'utf-8');
        });
      } else {
        res.writeHead(500, { 'Content-Type': 'text/plain' });
        res.end(`Server Error: ${err.code}`);
      }
    } else {
      res.writeHead(200, { 'Content-Type': contentType });
      res.end(content, 'utf-8');
    }
  });
});

if (process.env.VERCEL || require.main !== module) {
  module.exports = server;
} else {
  server.listen(PORT, () => {
    console.log(`Falcon English School Server running at http://localhost:${PORT}/`);
    console.log(`Admin Dashboard available at http://localhost:${PORT}/admin`);
  });
}
