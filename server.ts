import 'dotenv/config';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth as getAdminAuth } from 'firebase-admin/auth';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const BOOTSTRAPPED_ADMIN_EMAIL = 'nyashasungiso@gmail.com';

function getZimbabweTodayDate(): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Africa/Harare',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

interface FirebaseAppletConfig {
  projectId?: string;
}

function loadFirebaseProjectId(): string | null {
  try {
    const configPath = path.resolve(__dirname, 'firebase-applet-config.json');
    if (!fs.existsSync(configPath)) return null;
    const raw = JSON.parse(fs.readFileSync(configPath, 'utf8')) as FirebaseAppletConfig;
    const pid = raw.projectId?.trim();
    if (!pid || pid === 'remixed-project-id') return null;
    return pid;
  } catch {
    return null;
  }
}

const firebaseProjectId = loadFirebaseProjectId();
const firebaseAdminApp = firebaseProjectId
  ? getApps().length > 0
    ? getApp()
    : initializeApp({ projectId: firebaseProjectId })
  : null;

function getAllowedAdminEmails(): Set<string> {
  const extra = (process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return new Set([BOOTSTRAPPED_ADMIN_EMAIL, ...extra]);
}

async function requireAdmin(req: Request, res: Response, next: NextFunction) {
  if (!firebaseAdminApp) {
    return res.status(503).json({
      error: 'Authentication service is not configured yet.',
    });
  }

  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      error: 'Please sign in with an authorized admin account to scan or upload flyers.',
    });
  }

  const idToken = authHeader.slice(7).trim();
  if (!idToken) {
    return res.status(401).json({
      error: 'Missing authentication token.',
    });
  }

  try {
    const decoded = await getAdminAuth(firebaseAdminApp).verifyIdToken(idToken);
    const email = decoded.email?.toLowerCase();
    const isVerified = decoded.email_verified === true;
    const allowedAdmins = getAllowedAdminEmails();

    if (!isVerified || !email || !allowedAdmins.has(email)) {
      return res.status(403).json({
        error: 'Only verified Admin accounts can scan or upload Fidelity flyers.',
      });
    }

    return next();
  } catch {
    return res.status(401).json({
      error: 'Your session expired or could not be verified. Please sign in again.',
    });
  }
}

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const flyerResponseSchema = {
  type: 'object',
  properties: {
    date: {
      type: 'string',
      description:
        'Flyer effective date in YYYY-MM-DD format. If only day/month is shown, infer current year. Empty string if unreadable.',
    },
    currency: {
      type: 'string',
      description: 'Currency code printed on flyer, typically USD.',
    },
    items: {
      type: 'array',
      description: 'List of gold purity/fineness categories and their USD price per gram.',
      items: {
        type: 'object',
        properties: {
          category: {
            type: 'string',
            description: 'Purity or fineness category as printed (e.g., 24K, 22K, 21K, 18K, 99.9%).',
          },
          pricePerGram: {
            type: 'number',
            description: 'Price per gram in USD as a positive number.',
          },
          lowConfidence: {
            type: 'boolean',
            description:
              'True if the digit or category text was blurry, partially obscured, or uncertain.',
          },
        },
        required: ['category', 'pricePerGram'],
      },
    },
    notes: {
      type: 'string',
      description: 'Any remarks, conditions, or notes printed on the flyer.',
    },
    errorReason: {
      type: 'string',
      description:
        'Set a clear human-readable reason ONLY if the image is unreadable, blurry, or contains no gold prices.',
    },
  },
  required: ['date', 'currency', 'items', 'notes'],
};

async function callGeminiWithRetry(base64Data: string, mimeType: string) {
  const todayStr = getZimbabweTodayDate();
  const currentYear = Number(todayStr.slice(0, 4));
  const prompt = `Carefully inspect this Fidelity Printers and Refiners (Zimbabwe) daily gold price flyer image and transcribe all pricing data with maximum accuracy.

Rules for extraction:
1. Date: Find the effective/issued date on the flyer and format it strictly as YYYY-MM-DD. Note that Zimbabwe flyers use DD/MM/YYYY or "DD Month YYYY" (day-first) format (for example, 17/12/${currentYear} is ${currentYear}-12-17). If no year is shown, use ${currentYear}. If no date is printed or legible, use "${todayStr}" and mention that in notes.
2. Currency: Extract the currency code printed (typically "USD").
3. Categories & Rates:
   - Read every row in the gold buying price table (such as 24K, 22K, 21K, 18K, 14K, 9K, or fineness/percentage tiers like 99.9%, 99.5%, 91.6%, 85%, 999.9, etc.) exactly as labeled.
   - Check column headers carefully! Extract the USD price PER GRAM (USD/g).
   - If the flyer prints price per troy ounce (typically $1,500–$4,500) or per kilogram (typically $50,000+), convert accurately to price per gram (1 troy oz = 31.1035 g, 1 kg = 1000 g) and record the conversion in notes.
   - Double-check decimal points and visually similar digits (3 vs 8, 5 vs 6, 1 vs 7, 0 vs 9).
   - Set lowConfidence: true ONLY for rows where characters or digits are blurry, obscured, cropped, or uncertain.
4. Notes: Capture any remarks, effective time, delivery conditions, or official disclaimers printed on the flyer.
5. Unreadable Images: If the image is blank, unrelated to gold prices, or completely illegible, return an empty items array and explain concisely in errorReason.

Return STRICT JSON matching the schema only.`;

  const candidateModels = ['gemini-4-hydrogen', 'gemini-3.5-flash-lite'] as const;
  let lastError: unknown;

  for (const model of candidateModels) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const interaction = await ai.interactions.create({
          model,
          input: [
            {
              type: 'image',
              mime_type: mimeType,
              data: base64Data,
            },
            {
              type: 'text',
              text: prompt,
            },
          ],
          system_instruction:
            'You are an expert financial document OCR specialist for Zimbabwe gold bullion price schedules from Fidelity Printers and Refiners. Prioritize exact digit transcription, correct decimal placement, and DD/MM/YYYY date interpretation. Output valid JSON strictly adhering to the schema.',
          ...(model === 'gemini-4-hydrogen'
            ? { generation_config: { thinking_level: 'medium' as const } }
            : {}),
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: flyerResponseSchema,
          },
        });
        return interaction;
      } catch (err) {
        lastError = err;
        const msg = err instanceof Error ? err.message : String(err);
        if (/404|NOT_FOUND|API_KEY_INVALID|PERMISSION_DENIED/i.test(msg)) {
          break;
        }
        if (attempt === 0) {
          await new Promise((resolve) => setTimeout(resolve, 650));
        }
      }
    }
  }
  throw lastError;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '25mb' }));

  app.post('/api/scan-flyer', requireAdmin, async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        return res.status(500).json({
          error:
            'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets.',
        });
      }

      const { imageBase64, mimeType } = req.body ?? {};
      if (
        typeof imageBase64 !== 'string' ||
        !imageBase64.trim() ||
        typeof mimeType !== 'string' ||
        !mimeType.startsWith('image/')
      ) {
        return res.status(400).json({
          error: 'Please upload a valid image file (PNG, JPEG, or WebP).',
        });
      }

      const cleanedBase64 = imageBase64.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '');
      const interaction = await callGeminiWithRetry(cleanedBase64, mimeType);
      const rawText = interaction.output_text?.trim();

      if (!rawText) {
        return res.status(422).json({
          error:
            'No structured data could be read from this image. Please try a clearer photo of the flyer.',
        });
      }

      const sanitizedJson = rawText
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();

      const parsed = JSON.parse(sanitizedJson);
      const items = Array.isArray(parsed.items)
        ? parsed.items
            .filter(
              (item: { category?: unknown; pricePerGram?: unknown }) =>
                typeof item?.category === 'string' &&
                item.category.trim().length > 0 &&
                typeof item?.pricePerGram === 'number' &&
                Number.isFinite(item.pricePerGram)
            )
            .map((item: { category: string; pricePerGram: number; lowConfidence?: boolean }) => ({
              category: item.category.trim(),
              pricePerGram: Number(item.pricePerGram.toFixed(2)),
              lowConfidence: Boolean(item.lowConfidence) || item.pricePerGram <= 0,
            }))
        : [];

      if (items.length === 0) {
        return res.status(422).json({
          error:
            parsed.errorReason ||
            'Could not find any gold purity prices on this image. Ensure the price table is clearly visible and well lit.',
        });
      }

      return res.json({
        date:
          typeof parsed.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(parsed.date)
            ? parsed.date
            : getZimbabweTodayDate(),
        currency: typeof parsed.currency === 'string' && parsed.currency ? parsed.currency : 'USD',
        items,
        notes: typeof parsed.notes === 'string' ? parsed.notes.trim() : '',
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unexpected server error';
      console.error('Flyer scan error:', message);

      if (/API_KEY_INVALID|PERMISSION_DENIED|403/i.test(message)) {
        return res.status(403).json({
          error:
            'The Gemini API key could not be verified. Please check GEMINI_API_KEY in Settings > Secrets.',
        });
      }
      if (/RESOURCE_EXHAUSTED|429/i.test(message)) {
        return res.status(429).json({
          error:
            'Scanning rate limit reached. Please wait a moment and try again, or check your API quota in Settings > Secrets.',
        });
      }

      return res.status(502).json({
        error:
          'Unable to process the flyer image right now. Please check image clarity and try again.',
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(
      express.static(distDir, {
        setHeaders(res, filePath) {
          if (filePath.endsWith('.webmanifest')) {
            res.setHeader('Content-Type', 'application/manifest+json');
          } else if (
            filePath.endsWith(`${path.sep}sw.js`) ||
            filePath.endsWith(`${path.sep}registerSW.js`)
          ) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          }
        },
      })
    );
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Gold Desk server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
