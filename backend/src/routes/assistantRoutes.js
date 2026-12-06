import { Router } from 'express';
import requireAuth from '../middleware/auth.js';
import verifyOrigin from '../middleware/csrf.js';
import requireJsonContentType from '../middleware/validateContentType.js';
import { getDeviceAccess } from '../services/deviceAccess.js';
import { executeVoiceCommand } from '../services/voiceCommandService.js';
import { JEX_AUDIO_KEYS } from '../services/jexAudio.js';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const audioDirectory = fileURLToPath(new URL('../../assets/jex-audio/', import.meta.url));

export function createAssistantRouter({ auth = requireAuth, deviceHub, deviceAccessService = { getDeviceAccess } } = {}) {
  const router = Router();
  // ESP fetches only fixed, non-personal phrases; it has no browser session cookie.
  router.get('/audio/:key', (req, res) => {
    if (!JEX_AUDIO_KEYS.includes(req.params.key)) return res.sendStatus(404);
    res.set('Cache-Control', 'public, max-age=86400');
    res.type('wav');
    return res.sendFile(path.join(audioDirectory, `${req.params.key}.wav`));
  });
  router.use(auth);

  router.post('/command', verifyOrigin, requireJsonContentType, async (req, res, next) => {
    try {
      const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
      if (!text || text.length > 200) {
        return res.status(400).json({ success: false, code: 'INVALID_TEXT', message: 'Vui lòng nhập hoặc nói câu lệnh hợp lệ.' });
      }
      const result = await executeVoiceCommand({
        userId: req.user._id,
        text,
        deviceHub,
        deviceAccessService
      });
      res.set('Cache-Control', 'no-store');
      return res.status(result.status).json({
        success: result.ok,
        code: result.code || (result.ok ? 'OK' : 'FAILED'),
        message: result.replyText,
        data: result
      });
    } catch (err) {
      return next(err);
    }
  });

  return router;
}
