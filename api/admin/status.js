import { extractBearer, getEnvAdminCredentials, sendJson, verifyAdminToken } from '../_adminAuth.js';

export default function handler(req, res) {
  if (req.method !== 'GET') {
    sendJson(res, 405, { error: 'Método não permitido.' });
    return;
  }
  const envCreds = getEnvAdminCredentials();
  const session = verifyAdminToken(extractBearer(req));
  sendJson(res, 200, {
    needsSetup: !envCreds,
    configuredViaEnv: Boolean(envCreds),
    authenticated: Boolean(session),
  });
}
