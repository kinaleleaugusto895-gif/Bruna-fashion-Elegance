import {
  createAdminToken,
  getEnvAdminCredentials,
  normalizePhone,
  parseJsonBody,
  sendJson,
  timingSafeEqualStr,
} from '../_adminAuth.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Método não permitido.' });
    return;
  }

  const envCreds = getEnvAdminCredentials();
  if (!envCreds) {
    sendJson(res, 503, {
      error:
        'Configure as variáveis de ambiente ADMIN_PHONE, ADMIN_PASSWORD e SESSION_SECRET na Vercel (Settings → Environment Variables) e faça redeploy.',
      needsSetup: true,
    });
    return;
  }

  const body = await parseJsonBody(req);
  const phoneNorm = normalizePhone(String(body.phone || '').slice(0, 32));
  const password = String(body.password ?? '');

  if (!phoneNorm || !password) {
    sendJson(res, 400, { error: 'Introduza o número de telefone e a palavra-passe.' });
    return;
  }

  const phoneOk = timingSafeEqualStr(phoneNorm, envCreds.phoneNorm);
  const passOk = timingSafeEqualStr(password, envCreds.password);
  if (!phoneOk || !passOk) {
    sendJson(res, 401, { error: 'Número ou palavra-passe incorretos.' });
    return;
  }

  sendJson(res, 200, { token: createAdminToken(phoneNorm) });
}
