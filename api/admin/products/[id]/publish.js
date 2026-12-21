import { extractBearer, parseJsonBody, sendJson, verifyAdminToken } from '../../../_adminAuth.js';
import { clamp, readStaticStore } from '../../../_storeData.js';

function extractId(req) {
  const fromQuery = req.query?.id;
  if (fromQuery) return clamp(decodeURIComponent(String(fromQuery)), 128);
  const pathPart = String(req.url || '').split('?')[0];
  const segments = pathPart.split('/').filter(Boolean);
  const idx = segments.lastIndexOf('publish');
  return clamp(decodeURIComponent(idx > 0 ? segments[idx - 1] : ''), 128);
}

export default async function handler(req, res) {
  if (req.method !== 'PATCH') {
    res.setHeader('Allow', 'PATCH');
    return sendJson(res, 405, { error: 'Método não permitido.' });
  }

  const session = verifyAdminToken(extractBearer(req));
  if (!session) {
    return sendJson(res, 401, {
      error: 'Sessão administrativa inválida ou expirada. Inicie sessão novamente.',
    });
  }

  const productId = extractId(req);
  if (!productId) {
    return sendJson(res, 400, { error: 'Identificador de produto inválido.' });
  }

  const body = await parseJsonBody(req);
  const published = Boolean(body?.published);
  const now = new Date().toISOString();
  const store = readStaticStore();
  const existing = (store.products || []).find((p) => p.id === productId);

  if (existing) {
    return sendJson(res, 200, {
      ...existing,
      published,
      updatedAt: now,
      ephemeral: true,
    });
  }

  return sendJson(res, 200, {
    id: productId,
    published,
    updatedAt: now,
    ephemeral: true,
    partial: true,
  });
}
