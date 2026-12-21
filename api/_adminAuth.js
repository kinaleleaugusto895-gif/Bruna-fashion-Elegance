import crypto from 'node:crypto';

const SESSION_TTL_MS = 12 * 60 * 60 * 1000;

export function normalizePhone(raw) {
  return String(raw || '').replace(/\D/g, '').slice(-9);
}

export function getEnvAdminCredentials() {
  const envPhone = String(process.env.ADMIN_PHONE || '').trim();
  const envPass = String(process.env.ADMIN_PASSWORD || '');
  if (envPhone && envPass) {
    return { phoneNorm: normalizePhone(envPhone), password: envPass };
  }
  return null;
}

function getSessionSecret() {
  if (process.env.SESSION_SECRET) {
    return String(process.env.SESSION_SECRET);
  }
  const envPhone = String(process.env.ADMIN_PHONE || '');
  const envPass = String(process.env.ADMIN_PASSWORD || '');
  if (envPhone && envPass) {
    return crypto
      .createHash('sha256')
      .update(`bf-admin-session:${envPhone}:${envPass}`)
      .digest('hex');
  }
  return '';
}

export function timingSafeEqualStr(a, b) {
  const bufA = crypto.createHash('sha256').update(String(a)).digest();
  const bufB = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(bufA, bufB);
}

export function createAdminToken(phoneNorm) {
  const secret = getSessionSecret();
  if (!secret) throw new Error('SESSION_SECRET não configurado.');
  const payload = {
    role: 'admin',
    phoneNorm,
    jti: crypto.randomBytes(12).toString('hex'),
    exp: Date.now() + SESSION_TTL_MS,
  };
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(body).digest('base64url');
  return `${body}.${sig}`;
}

export function verifyAdminToken(token) {
  const secret = getSessionSecret();
  if (!token || !secret) return null;
  const parts = String(token).split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', secret).update(body).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf-8'));
    if (parsed.role !== 'admin' || !parsed.phoneNorm || !parsed.jti || !parsed.exp) return null;
    if (Date.now() > parsed.exp) return null;
    return { phoneNorm: parsed.phoneNorm, jti: parsed.jti };
  } catch {
    return null;
  }
}

export function extractBearer(req) {
  const h = req.headers?.authorization || req.headers?.Authorization;
  if (!h || typeof h !== 'string' || !h.startsWith('Bearer ')) return undefined;
  return h.slice(7).trim();
}

export async function parseJsonBody(req, maxBytes = 1024 * 1024) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') {
    try {
      return JSON.parse(req.body);
    } catch {
      return {};
    }
  }
  return new Promise((resolve) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > maxBytes) req.destroy();
    });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        resolve({});
      }
    });
    req.on('error', () => resolve({}));
  });
}

export function sendJson(res, status, data) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(data));
}
