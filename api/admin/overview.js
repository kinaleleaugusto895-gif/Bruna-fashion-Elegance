import fs from 'node:fs';
import path from 'node:path';
import { extractBearer, sendJson, verifyAdminToken } from '../_adminAuth.js';

export default function handler(req, res) {
  if (req.method !== 'GET') {
    sendJson(res, 405, { error: 'Método não permitido.' });
    return;
  }
  const session = verifyAdminToken(extractBearer(req));
  if (!session) {
    sendJson(res, 401, { error: 'Sessão administrativa inválida ou expirada.' });
    return;
  }

  let store = {
    categories: [],
    products: [],
    orders: [],
    customers: [],
    messages: [],
    subscribers: [],
    settings: {},
  };
  try {
    const storePath = path.resolve(process.cwd(), 'data', 'store.json');
    if (fs.existsSync(storePath)) {
      store = JSON.parse(fs.readFileSync(storePath, 'utf-8'));
    }
  } catch {
    // Keep empty defaults if file cannot be read
  }

  sendJson(res, 200, {
    categories: store.categories || [],
    products: store.products || [],
    orders: store.orders || [],
    customers: store.customers || [],
    messages: store.messages || [],
    subscribers: store.subscribers || [],
    settings: store.settings || {},
    serverlessReadOnly: true,
  });
}
