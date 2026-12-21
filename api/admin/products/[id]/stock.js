import { extractBearer, parseJsonBody, sendJson, verifyAdminToken } from '../../../_adminAuth.js';
import { clamp, readStaticStore } from '../../../_storeData.js';

function extractId(req) {
  const fromQuery = req.query?.id;
  if (fromQuery) return clamp(decodeURIComponent(String(fromQuery)), 128);
  const pathPart = String(req.url || '').split('?')[0];
  const segments = pathPart.split('/').filter(Boolean);
  const idx = segments.lastIndexOf('stock');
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
  const now = new Date().toISOString();
  const store = readStaticStore();
  const existing = (store.products || []).find((p) => p.id === productId);

  let variantStocks = existing?.variantStocks || {};
  let stock = existing?.stock ?? 0;
  if (body?.variantStocks && typeof body.variantStocks === 'object') {
    const cleaned = {};
    let sum = 0;
    for (const [k, v] of Object.entries(body.variantStocks)) {
      const qty = Math.max(0, Math.round(Number(v) || 0));
      cleaned[clamp(k, 80)] = qty;
      sum += qty;
    }
    variantStocks = cleaned;
    stock = sum;
  } else if (typeof body?.stock === 'number') {
    stock = Math.max(0, Math.round(body.stock));
  }

  if (existing) {
    return sendJson(res, 200, {
      ...existing,
      variantStocks,
      stock,
      updatedAt: now,
      ephemeral: true,
    });
  }

  return sendJson(res, 200, {
    id: productId,
    variantStocks,
    stock,
    updatedAt: now,
    ephemeral: true,
    partial: true,
  });
}
