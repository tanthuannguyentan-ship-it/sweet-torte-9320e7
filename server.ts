import 'dotenv/config';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

const apiKey = process.env.GEMINI_API_KEY?.trim();
const ai = apiKey
  ? new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    })
  : null;

const COACH_SYSTEM_INSTRUCTION = `Bạn là Đại Kiện Tướng & AI Huấn Luyện Viên chiến thuật cho game cờ vua biến thể "Chess Legacy 8×20".
Luật đặc thù của Chess Legacy 8×20:
- Bàn cờ dài 8 cột (a–h) × 20 hàng (1–20). Khởi đầu chỉ có Vua Trắng tại e1 và Vua Đen tại e20.
- Vua Trắng chỉ đi trong hàng 1–8; Vua Đen chỉ đi trong hàng 13–20.
- Vùng trung tâm chiến lược nằm ở hàng 7–14.
- Người chơi giải câu đố 8×8 bên cạnh để kiếm điểm triệu hồi quân vào sân nhà (Trắng: hàng 1–3, Đen: hàng 18–20).
- Tầm di chuyển của Hậu và Xe tối đa 4 ô mỗi nước (Mã, Tượng, Tốt, Vua theo luật cờ vua chuẩn).
- Thời gian thực: mỗi nước đi có hồi chiêu 2 giây (nếu Vua bị chiếu thì phải đi Vua ngay, bỏ qua hồi chiêu, và khóa triệu hồi).
- Chi phí triệu hồi: Tốt 3đ, Mã 7đ, Tượng 7đ, Xe 10đ, Hậu 20đ, Tốt Công Nhân 10đ (tối đa 3 quân, tự giải đố).
- Khai cuộc phòng thủ 3 tốt (3-Pawn Defense): Vua di chuyển về g1 (Trắng) hoặc g20 (Đen), sau đó triệu hồi 3 tốt vào các ô F, G, H tạo thành chiến lũy vững chắc. Đây là "Nước đi sách giáo khoa" chuẩn mực của game. Khi phân tích nước đi Vua về G1/G20 hoặc triệu hồi tốt F, G, H, hãy ghi nhận và phân tích rõ đây là Nước đi sách giáo khoa mẫu mực.
- Khi người chơi hoặc đối thủ triệu hồi quân (Summon), hãy phân tích chi tiết tác động chiến thuật của việc đặt quân cờ mới lên ô đó (ví dụ kiểm soát ô trung tâm, bảo vệ Vua, tạo áp lực, hay hở sườn).

Nhiệm vụ của bạn:
1. Đánh giá chiến thuật thực tế dựa đúng trên tọa độ quân cờ, đánh giá từ engine (eval), điểm triệu hồi và các mối đe dọa được cung cấp (tuyệt đối KHÔNG bịa đặt quân cờ hoặc tọa độ không có trong dữ liệu).
2. Giải thích rõ ràng, dễ hiểu bằng tiếng Việt tự nhiên vì sao nước đi đó hay hoặc dở, hoặc thế trận hiện tại đang mạnh/yếu ở điểm nào.
3. Đưa ra lời khuyên chiến thuật cụ thể cho bước tiếp theo (tấn công, phòng thủ thành, kiểm soát trung tâm 7–14 hay tích điểm triệu hồi quân).
Giữ văn phong súc tích, thân thiện như huấn luyện viên cờ vua chuyên nghiệp.`;

const COACH_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    tacticalRating: {
      type: 'string',
      description:
        'Nhận xét ngắn 2-6 từ về chất lượng chiến thuật (ví dụ: Sắc bén & Chủ động, Hở sườn nguy hiểm, Phòng thủ chắc chắn).',
    },
    tacticalEvaluation: {
      type: 'string',
      description:
        'Đánh giá tổng quan thế trận và chiến thuật hiện tại (an toàn Vua, kiểm soát hàng 7-14, tương quan lực lượng, điểm triệu hồi) trong 1-3 câu.',
    },
    moveExplanation: {
      type: 'string',
      description:
        'Giải thích chi tiết nước đi vừa thực hiện (hoặc nước đi đang phân tích) tại sao lại mạnh, cân bằng hoặc sai lầm dựa trên tọa độ thật, trong 2-4 câu.',
    },
    coachingTip: {
      type: 'string',
      description:
        'Gợi ý kế hoạch hoặc nước đi / triệu hồi cụ thể nên làm tiếp theo trong 1-2 câu.',
    },
  },
  required: ['tacticalRating', 'tacticalEvaluation', 'moveExplanation', 'coachingTip'],
};

interface CoachApiBody {
  mode?: 'move' | 'live';
  playerColor?: string;
  actor?: string;
  moveLabel?: string;
  gradeLabel?: string;
  gradeSymbol?: string;
  evalBefore?: string;
  evalAfter?: string;
  engineExplanation?: string;
  bestMoveLabel?: string;
  pvLine?: string[];
  topCandidates?: Array<{ move: string; evalActor: number }>;
  boardSummary?: string;
  availablePoints?: number;
  inCheckSummary?: string;
  recentMoves?: string[];
  question?: string;
}

function buildCoachPrompt(body: CoachApiBody): string {
  const mode = body.mode === 'move' ? 'move' : 'live';
  const lines: string[] = [];

  if (mode === 'move') {
    lines.push('CHẾ ĐỘ: Phân tích & giải thích một nước đi trong ván đấu Chess Legacy 8×20.');
  } else {
    lines.push('CHẾ ĐỘ: AI Huấn luyện viên đánh giá chiến thuật trực tiếp trong ván đấu Chess Legacy 8×20.');
  }

  if (body.playerColor) lines.push(`- Phe của người chơi: ${body.playerColor}`);
  if (body.actor) lines.push(`- Bên vừa hành động: ${body.actor}`);
  if (body.moveLabel) lines.push(`- Nước đi / hành động đang xét: ${body.moveLabel}`);
  if (body.gradeLabel) {
    lines.push(`- Xếp loại từ Stockfish engine: ${body.gradeLabel} (${body.gradeSymbol ?? ''})`);
  }
  if (body.evalBefore) lines.push(`- Đánh giá thế trận trước đó: ${body.evalBefore}`);
  if (body.evalAfter) lines.push(`- Đánh giá thế trận sau nước đi: ${body.evalAfter}`);
  if (body.engineExplanation) lines.push(`- Phân tích kỹ thuật từ engine: ${body.engineExplanation}`);
  if (body.bestMoveLabel) lines.push(`- Nước đi tối ưu theo engine: ${body.bestMoveLabel}`);
  if (Array.isArray(body.pvLine) && body.pvLine.length > 0) {
    lines.push(`- Nhánh biến tối ưu (PV): ${body.pvLine.slice(0, 5).join(' -> ')}`);
  }
  if (Array.isArray(body.topCandidates) && body.topCandidates.length > 0) {
    lines.push(
      `- Các phương án hàng đầu hiện tại: ${body.topCandidates
        .slice(0, 3)
        .map((c) => `${c.move} (eval ${c.evalActor >= 0 ? '+' : ''}${c.evalActor.toFixed(1)})`)
        .join(', ')}`
    );
  }
  if (typeof body.availablePoints === 'number') {
    lines.push(`- Điểm triệu hồi hiện có của người chơi: ${body.availablePoints} điểm`);
  }
  if (body.inCheckSummary) {
    lines.push(`- Trạng thái chiếu Vua: ${body.inCheckSummary}`);
  }
  if (Array.isArray(body.recentMoves) && body.recentMoves.length > 0) {
    lines.push(`- Diễn biến gần đây: ${body.recentMoves.slice(-6).join(' | ')}`);
  }
  if (body.boardSummary) {
    lines.push(`- Bố cục quân cờ hiện tại trên bàn 8×20:\n${body.boardSummary}`);
  }
  if (body.question && body.question.trim()) {
    lines.push(`- Câu hỏi trực tiếp của người chơi: "${body.question.trim().slice(0, 400)}"`);
  }

  lines.push(
    '\nHãy trả về JSON đúng schema gồm tacticalRating, tacticalEvaluation, moveExplanation, coachingTip bằng tiếng Việt rõ ràng.'
  );
  return lines.join('\n');
}

function parseStatusFromError(err: unknown): { status: number; message: string } {
  const e = err as { status?: number; code?: number; message?: string } | null;
  const rawMsg = e?.message || 'Lỗi không xác định từ Gemini API.';
  const status = typeof e?.status === 'number' ? e.status : 500;

  if (status === 403 || rawMsg.includes('PERMISSION_DENIED') || rawMsg.includes('API_KEY_INVALID')) {
    return {
      status: 403,
      message:
        'Khóa GEMINI_API_KEY không hợp lệ hoặc bị từ chối quyền. Vui lòng kiểm tra lại trong Settings > Secrets.',
    };
  }
  if (status === 429 || rawMsg.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message: 'AI Huấn luyện viên đang tạm quá tải lượt gọi. Vui lòng thử lại sau vài giây.',
    };
  }
  return { status: status >= 400 && status < 600 ? status : 500, message: rawMsg };
}

async function callGeminiWithRetry(promptText: string) {
  if (!ai) {
    throw Object.assign(
      new Error('Chưa cấu hình GEMINI_API_KEY. Vui lòng thêm khóa trong Settings > Secrets.'),
      { status: 503 }
    );
  }

  let lastErr: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-3.5-flash-lite',
        system_instruction: COACH_SYSTEM_INSTRUCTION,
        input: promptText,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: COACH_RESPONSE_SCHEMA,
        },
        store: false,
      });
      return interaction;
    } catch (err: unknown) {
      lastErr = err;
      const status = (err as { status?: number } | null)?.status ?? 500;
      if (attempt === 0 && (status === 429 || status >= 500)) {
        await new Promise((resolve) => setTimeout(resolve, 650));
        continue;
      }
      throw err;
    }
  }
  throw lastErr;
}

interface CoachParsedPayload {
  tacticalRating: string;
  tacticalEvaluation: string;
  moveExplanation: string;
  coachingTip: string;
}

const COACH_CACHE_TTL_MS = 60_000;
const COACH_IP_COOLDOWN_MS = 1_500;
const coachResponseCache = new Map<string, { expiresAt: number; payload: CoachParsedPayload }>();
const coachLastCallByIp = new Map<string, number>();

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '1mb' }));

  app.get('/favicon.ico', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'public, max-age=604800');
    res.status(204).end();
  });

  app.post('/api/coach', async (req: Request, res: Response) => {
    try {
      if (!ai) {
        res.status(503).json({
          error:
            'Chưa cấu hình GEMINI_API_KEY trên máy chủ. Hãy thêm khóa trong phần Settings > Secrets.',
        });
        return;
      }

      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as CoachApiBody;
      if (!body.boardSummary && !body.moveLabel) {
        res.status(400).json({ error: 'Thiếu dữ liệu bàn cờ hoặc nước đi để phân tích.' });
        return;
      }

      const promptText = buildCoachPrompt(body);
      const cacheKey = crypto.createHash('sha256').update(promptText).digest('hex');
      const now = Date.now();
      const cached = coachResponseCache.get(cacheKey);
      if (cached && cached.expiresAt > now) {
        res.json({ coach: cached.payload });
        return;
      }

      const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
      const lastCall = coachLastCallByIp.get(clientIp) ?? 0;
      if (now - lastCall < COACH_IP_COOLDOWN_MS) {
        res.status(429).json({
          error: 'Bạn đang gửi yêu cầu quá nhanh. Vui lòng đợi 1–2 giây rồi thử lại.',
        });
        return;
      }
      coachLastCallByIp.set(clientIp, now);
      if (coachLastCallByIp.size > 500) {
        for (const [k, ts] of coachLastCallByIp) {
          if (now - ts > 30_000) coachLastCallByIp.delete(k);
        }
      }

      const interaction = await callGeminiWithRetry(promptText);
      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: 'AI Huấn luyện viên không trả về nội dung phân tích.' });
        return;
      }

      let parsed: CoachParsedPayload;
      try {
        const cleaned = rawText
          .replace(/^```json\s*/i, '')
          .replace(/^```\s*/i, '')
          .replace(/\s*```$/i, '')
          .trim();
        const obj = JSON.parse(cleaned) as Partial<CoachParsedPayload>;
        parsed = {
          tacticalRating: String(obj.tacticalRating || 'Đánh giá chiến thuật'),
          tacticalEvaluation: String(obj.tacticalEvaluation || ''),
          moveExplanation: String(obj.moveExplanation || cleaned),
          coachingTip: String(obj.coachingTip || ''),
        };
      } catch {
        parsed = {
          tacticalRating: 'Phân tích chiến thuật',
          tacticalEvaluation: rawText,
          moveExplanation: rawText,
          coachingTip: '',
        };
      }

      if (coachResponseCache.size >= 200) {
        const oldestKey = coachResponseCache.keys().next().value;
        if (oldestKey) coachResponseCache.delete(oldestKey);
      }
      coachResponseCache.set(cacheKey, { expiresAt: Date.now() + COACH_CACHE_TTL_MS, payload: parsed });

      res.json({ coach: parsed });
    } catch (err: unknown) {
      const { status, message } = parseStatusFromError(err);
      res.status(status).json({ error: message });
    }
  });

  const distDir = path.resolve(__dirname, 'dist');
  const indexHtml = path.join(distDir, 'index.html');

  const getLatestMtime = (targetPath: string): number => {
    if (!fs.existsSync(targetPath)) return 0;
    const stat = fs.statSync(targetPath);
    if (!stat.isDirectory()) return stat.mtimeMs;
    let latest = stat.mtimeMs;
    for (const entry of fs.readdirSync(targetPath)) {
      const childLatest = getLatestMtime(path.join(targetPath, entry));
      if (childLatest > latest) latest = childLatest;
    }
    return latest;
  };

  const hasFreshDist = (() => {
    if (!fs.existsSync(indexHtml)) return false;
    const distMtime = fs.statSync(indexHtml).mtimeMs;
    const srcMtime = Math.max(
      getLatestMtime(path.resolve(__dirname, 'src')),
      getLatestMtime(path.resolve(__dirname, 'public')),
      getLatestMtime(path.resolve(__dirname, 'index.html'))
    );
    return distMtime >= srcMtime;
  })();

  const shouldServeDist = isProd || (hasFreshDist && process.env.USE_VITE_DEV !== '1');

  if (!shouldServeDist) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const COMPRESSIBLE_CONTENT_TYPES: Record<string, string> = {
      '.html': 'text/html; charset=utf-8',
      '.js': 'application/javascript; charset=utf-8',
      '.mjs': 'application/javascript; charset=utf-8',
      '.css': 'text/css; charset=utf-8',
      '.svg': 'image/svg+xml',
      '.json': 'application/json; charset=utf-8',
      '.txt': 'text/plain; charset=utf-8',
    };

    interface CachedTextAsset {
      mtimeMs: number;
      raw: Buffer;
      gz: Buffer;
      etag: string;
      contentType: string;
    }

    const compressedCache = new Map<string, CachedTextAsset>();

    const sendCompressedFile = (req: Request, res: Response, filePath: string): boolean => {
      if (!fs.existsSync(filePath)) return false;
      const stat = fs.statSync(filePath);
      if (!stat.isFile()) return false;

      const ext = path.extname(filePath).toLowerCase();
      const contentType = COMPRESSIBLE_CONTENT_TYPES[ext];
      if (!contentType) return false;

      let entry = compressedCache.get(filePath);
      if (!entry || entry.mtimeMs !== stat.mtimeMs) {
        const raw = fs.readFileSync(filePath);
        const gz = zlib.gzipSync(raw, { level: zlib.constants.Z_BEST_SPEED });
        const hash = crypto.createHash('sha1').update(raw).digest('hex').slice(0, 16);
        entry = {
          mtimeMs: stat.mtimeMs,
          raw,
          gz,
          etag: `"${hash}"`,
          contentType,
        };
        compressedCache.set(filePath, entry);
      }

      const isIndex = filePath === indexHtml;
      const isHashedChunk = /-[A-Za-z0-9_-]{6,}\.(js|mjs|css)$/.test(filePath);
      res.setHeader(
        'Cache-Control',
        isIndex
          ? 'no-cache, no-store, must-revalidate'
          : isHashedChunk
            ? 'public, max-age=31536000, immutable'
            : 'public, max-age=3600'
      );
      if (isIndex) {
        res.setHeader('Pragma', 'no-cache');
        res.setHeader('Expires', '0');
      }
      res.setHeader('Content-Type', entry.contentType);
      res.setHeader('ETag', entry.etag);
      res.setHeader('Vary', 'Accept-Encoding');

      if (!isIndex && req.headers['if-none-match'] === entry.etag) {
        res.status(304).end();
        return true;
      }

      const acceptEncoding = String(req.headers['accept-encoding'] || '');
      const supportsGzip = /\bgzip\b/i.test(acceptEncoding);
      const body = supportsGzip ? entry.gz : entry.raw;
      if (supportsGzip) {
        res.setHeader('Content-Encoding', 'gzip');
      }
      res.setHeader('Content-Length', String(body.length));
      if (req.method === 'HEAD') {
        res.status(200).end();
      } else {
        res.status(200).send(body);
      }
      return true;
    };

    app.use((req: Request, res: Response, next: NextFunction) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        next();
        return;
      }
      let relPath = req.path === '/' ? '/index.html' : req.path;
      try {
        relPath = decodeURIComponent(relPath);
      } catch {
        next();
        return;
      }
      const resolved = path.resolve(distDir, `.${relPath}`);
      if (resolved !== distDir && !resolved.startsWith(distDir + path.sep)) {
        next();
        return;
      }
      if (sendCompressedFile(req, res, resolved)) {
        return;
      }
      next();
    });

    app.use(
      express.static(distDir, {
        maxAge: '7d',
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('index.html')) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
            res.setHeader('Pragma', 'no-cache');
            res.setHeader('Expires', '0');
          } else if (/-[A-Za-z0-9_-]{6,}\.(js|css|mjs)$/.test(filePath)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          } else if (/\.(png|jpg|jpeg|webp|svg|woff2)$/i.test(filePath)) {
            res.setHeader('Cache-Control', 'public, max-age=604800');
          }
        },
      })
    );
    app.get('*', (req: Request, res: Response) => {
      if (
        req.path.startsWith('/assets/') ||
        /\.(js|mjs|css|map|png|jpg|jpeg|webp|svg|woff2?|ico|json)$/i.test(req.path)
      ) {
        res.setHeader('Cache-Control', 'no-store');
        res.status(404).type('text/plain').send('Asset not found.');
        return;
      }
      if (sendCompressedFile(req, res, indexHtml)) {
        return;
      }
      res.status(404).send('Build output not found.');
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Chess Legacy server running at http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
