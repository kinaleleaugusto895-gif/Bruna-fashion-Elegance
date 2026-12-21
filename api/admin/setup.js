import { sendJson } from '../_adminAuth.js';

export default function handler(req, res) {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Método não permitido.' });
    return;
  }
  sendJson(res, 403, {
    error:
      'Na Vercel, defina ADMIN_PHONE, ADMIN_PASSWORD e SESSION_SECRET em Settings → Environment Variables e faça redeploy para ativar o painel administrativo.',
  });
}
