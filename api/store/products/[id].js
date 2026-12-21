import { sendJson } from '../../_adminAuth.js';
import { readStaticStore } from '../../_storeData.js';

export default function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return sendJson(res, 405, { error: 'Método não permitido.' });
  }

  const rawId = req.query?.id || String(req.url || '').split('?')[0].split('/').filter(Boolean).pop();
  const productId = decodeURIComponent(String(rawId || ''));
  const store = readStaticStore();
  const prod = (store.products || []).find((p) => p.id === productId && p.published === true);
  if (!prod) {
    return sendJson(res, 404, { error: 'Produto não encontrado.' });
  }

  return sendJson(res, 200, prod);
}
