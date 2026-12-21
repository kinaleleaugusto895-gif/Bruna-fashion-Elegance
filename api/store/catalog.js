import { sendJson } from '../_adminAuth.js';
import { readStaticStore } from '../_storeData.js';

export default function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return sendJson(res, 405, { error: 'Método não permitido.' });
  }

  const store = readStaticStore();
  const categories = (store.categories || [])
    .filter((c) => c.active !== false)
    .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  const products = (store.products || [])
    .filter((p) => p.published === true)
    .sort((a, b) => (Date.parse(b.createdAt || '') || 0) - (Date.parse(a.createdAt || '') || 0));

  return sendJson(res, 200, { categories, products, serverlessReadOnly: true });
}
