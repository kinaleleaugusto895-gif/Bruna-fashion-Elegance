import { extractBearer, parseJsonBody, sendJson, verifyAdminToken } from '../_adminAuth.js';

const SAFE_DATA_IMAGE_REGEX = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
const MAX_BODY_BYTES = 4 * 1024 * 1024;
const MAX_DECODED_BYTES = 900 * 1024;

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return sendJson(res, 405, { error: 'Método não permitido.' });
  }

  const token = extractBearer(req);
  const session = verifyAdminToken(token);
  if (!session) {
    return sendJson(res, 401, {
      error: 'Sessão de administrador inválida ou expirada. Inicie sessão novamente.',
    });
  }

  const body = await parseJsonBody(req, MAX_BODY_BYTES);
  const dataUrl = typeof body?.dataUrl === 'string' ? body.dataUrl.trim() : '';
  const match = dataUrl.match(SAFE_DATA_IMAGE_REGEX);
  if (!match) {
    return sendJson(res, 400, {
      error: 'Formato de imagem inválido. Use JPG, PNG ou WebP.',
    });
  }

  const base64Part = dataUrl.slice(dataUrl.indexOf(',') + 1);
  const decodedBytes = Math.floor((base64Part.length * 3) / 4);
  if (decodedBytes <= 0 || decodedBytes > MAX_DECODED_BYTES) {
    return sendJson(res, 400, {
      error: 'A imagem comprimida excede o limite suportado neste ambiente. Escolha uma foto mais leve.',
    });
  }

  // Vercel serverless functions have no persistent local disk across invocations.
  // Returning the validated, compressed raster data URL keeps previews and saved
  // images intact across reloads without producing dead blob URLs or 404 errors.
  return sendJson(res, 201, { url: dataUrl, storage: 'inline' });
}
