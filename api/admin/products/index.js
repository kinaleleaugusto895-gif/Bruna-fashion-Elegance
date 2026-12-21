import { extractBearer, parseJsonBody, sendJson, verifyAdminToken } from '../../_adminAuth.js';
import { readStaticStore, sanitizeProductPayload } from '../../_storeData.js';

const MAX_BODY_BYTES = 5 * 1024 * 1024;

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return sendJson(res, 405, { error: 'Método não permitido.' });
  }

  const session = verifyAdminToken(extractBearer(req));
  if (!session) {
    return sendJson(res, 401, {
      error: 'Sessão administrativa inválida ou expirada. Inicie sessão novamente.',
    });
  }

  try {
    const body = await parseJsonBody(req, MAX_BODY_BYTES);
    const store = readStaticStore();
    const product = sanitizeProductPayload(body, store.categories);
    return sendJson(res, 201, { ...product, ephemeral: true });
  } catch (err) {
    return sendJson(res, 400, {
      error: err instanceof Error ? err.message : 'Dados inválidos.',
    });
  }
}
