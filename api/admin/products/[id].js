import { extractBearer, parseJsonBody, sendJson, verifyAdminToken } from '../../_adminAuth.js';
import { clamp, readStaticStore, sanitizeProductPayload } from '../../_storeData.js';

const MAX_BODY_BYTES = 5 * 1024 * 1024;

function extractId(req) {
  const fromQuery = req.query?.id;
  if (fromQuery) return clamp(decodeURIComponent(String(fromQuery)), 128);
  const pathPart = String(req.url || '').split('?')[0];
  const segments = pathPart.split('/').filter(Boolean);
  return clamp(decodeURIComponent(segments[segments.length - 1] || ''), 128);
}

export default async function handler(req, res) {
  if (req.method !== 'PUT' && req.method !== 'DELETE') {
    res.setHeader('Allow', 'PUT, DELETE');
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

  if (req.method === 'DELETE') {
    return sendJson(res, 200, { ok: true, id: productId, ephemeral: true });
  }

  try {
    const body = await parseJsonBody(req, MAX_BODY_BYTES);
    const store = readStaticStore();
    const existing = (store.products || []).find((p) => p.id === productId);
    const updated = sanitizeProductPayload(body, store.categories, existing, productId);
    return sendJson(res, 200, { ...updated, ephemeral: true });
  } catch (err) {
    return sendJson(res, 400, {
      error: err instanceof Error ? err.message : 'Dados inválidos.',
    });
  }
}
