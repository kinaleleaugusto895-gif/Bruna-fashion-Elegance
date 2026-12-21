import { sendJson } from '../_adminAuth.js';

export default function handler(req, res) {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Método não permitido.' });
    return;
  }
  sendJson(res, 200, { ok: true });
}
