import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

const ALLOWED_PAGES = new Set([
  'dashboard',
  'orders',
  'invoices',
  'inventory',
  'procurement',
  'customers',
  'finance',
  'hr',
  'reports',
  'settings',
]);

interface ChatTurn {
  role: 'user' | 'assistant';
  text: string;
}

interface AssistantPayload {
  question?: unknown;
  history?: unknown;
  snapshot?: unknown;
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function sanitizeHistory(raw: unknown): ChatTurn[] {
  if (!Array.isArray(raw)) return [];
  const turns: ChatTurn[] = [];
  for (const item of raw.slice(-10)) {
    if (
      item &&
      typeof item === 'object' &&
      ((item as Record<string, unknown>).role === 'user' || (item as Record<string, unknown>).role === 'assistant') &&
      typeof (item as Record<string, unknown>).text === 'string'
    ) {
      const text = ((item as Record<string, unknown>).text as string).trim().slice(0, 1500);
      if (text) {
        turns.push({ role: (item as Record<string, unknown>).role as 'user' | 'assistant', text });
      }
    }
  }
  return turns;
}

function isRetryableError(err: unknown): boolean {
  const status = (err as { status?: number })?.status;
  return status === 429 || status === 503 || status === 500 || status === 504;
}

async function callGeminiWithRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let attempt = 0;
  while (true) {
    try {
      return await fn();
    } catch (err) {
      if (attempt >= maxRetries || !isRetryableError(err)) {
        throw err;
      }
      attempt += 1;
      await new Promise((resolve) => setTimeout(resolve, 600 * attempt));
    }
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '512kb' }));

  app.get('/api/ai/status', (_req, res) => {
    const configured = Boolean(getGeminiClient());
    res.json({ configured });
  });

  app.post('/api/ai/assistant', async (req, res) => {
    const body = (req.body ?? {}) as AssistantPayload;
    const question = typeof body.question === 'string' ? body.question.trim() : '';

    if (!question) {
      res.status(400).json({ error: 'Please enter a question to ask the assistant.' });
      return;
    }
    if (question.length > 1000) {
      res.status(400).json({ error: 'Question is too long. Please keep it under 1,000 characters.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        code: 'KEY_NOT_CONFIGURED',
        error:
          'The Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets to enable live AI analysis.',
      });
      return;
    }

    const history = sanitizeHistory(body.history);
    const snapshotJson = JSON.stringify(body.snapshot ?? {}).slice(0, 28000);

    const systemInstruction = [
      'You are the Zyra AI Business Assistant embedded inside Zyra ERP.',
      'Your job is to answer executive, operations, finance, inventory, sales, and HR questions using ONLY the workspace data snapshot provided in the prompt.',
      'Be accurate, concise, and professional. Quote exact figures, invoice IDs, SKU codes, customer names, and employee names from the snapshot when relevant.',
      'Never invent records, numbers, or metrics not present in the snapshot. If the snapshot lacks data to answer a part of the question, state that plainly.',
      'Notice the snapshot represents the current workspace dataset loaded in the user browser session (which may include local sample data or user edits). Do not claim to connect to external bank feeds or production databases.',
      'Format the main answer in clean, direct plain prose (no markdown asterisks or hash headers; use short paragraphs or simple "- " lines where helpful).',
      'Always provide 2 to 4 crisp key metric highlights (short label and exact formatted value) when answering numeric questions, and 1 to 3 actionable recommended steps mapped to the matching ERP page (dashboard, orders, invoices, inventory, procurement, customers, finance, hr, reports, settings).',
    ].join(' ');

    const transcript = history
      .map((turn) => `${turn.role === 'user' ? 'User' : 'Assistant'}: ${turn.text}`)
      .join('\n');

    const userPrompt = [
      'Current Zyra ERP workspace data snapshot (JSON):',
      snapshotJson,
      '',
      transcript ? `Recent conversation:\n${transcript}\n` : '',
      `User question: ${question}`,
    ]
      .filter(Boolean)
      .join('\n');

    try {
      const interaction = await callGeminiWithRetry(() =>
        ai.interactions.create({
          model: 'gemini-helium',
          system_instruction: systemInstruction,
          input: userPrompt,
          generation_config: { thinking_level: 'low' },
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                answer: {
                  type: 'string',
                  description: 'Clear, concise professional response grounded in the ERP snapshot.',
                },
                highlights: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      label: { type: 'string' },
                      value: { type: 'string' },
                    },
                    required: ['label', 'value'],
                  },
                },
                actions: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      label: { type: 'string', description: 'Short plain button label (2-5 words).' },
                      description: { type: 'string', description: 'Brief explanation of why this action matters.' },
                      page: {
                        type: 'string',
                        description:
                          'One of: dashboard, orders, invoices, inventory, procurement, customers, finance, hr, reports, settings',
                      },
                    },
                    required: ['label', 'description', 'page'],
                  },
                },
              },
              required: ['answer', 'highlights', 'actions'],
            },
          },
        }),
      );

      const rawText = interaction.output_text?.trim() || '';
      if (!rawText) {
        res.status(502).json({ error: 'The assistant returned an empty response. Please try again.' });
        return;
      }

      let parsed: {
        answer?: string;
        highlights?: { label: string; value: string }[];
        actions?: { label: string; description: string; page: string }[];
      };

      try {
        parsed = JSON.parse(rawText);
      } catch {
        parsed = { answer: rawText, highlights: [], actions: [] };
      }

      const highlights = Array.isArray(parsed.highlights)
        ? parsed.highlights
            .filter((h) => h && typeof h.label === 'string' && typeof h.value === 'string')
            .slice(0, 4)
        : [];

      const actions = Array.isArray(parsed.actions)
        ? parsed.actions
            .filter(
              (a) =>
                a &&
                typeof a.label === 'string' &&
                typeof a.description === 'string' &&
                typeof a.page === 'string' &&
                ALLOWED_PAGES.has(a.page),
            )
            .slice(0, 3)
        : [];

      res.json({
        answer: typeof parsed.answer === 'string' ? parsed.answer : rawText,
        highlights,
        actions,
      });
    } catch (err: unknown) {
      const status = (err as { status?: number })?.status;
      if (status === 403 || status === 400) {
        res.status(502).json({
          error:
            'The Gemini API key could not be verified. Please check your GEMINI_API_KEY in Settings > Secrets.',
        });
        return;
      }
      if (status === 429) {
        res.status(429).json({
          error: 'Assistant request limit reached. Please wait a moment and try again.',
        });
        return;
      }
      console.error('Zyra AI Assistant error:', err instanceof Error ? err.message : 'Unknown error');
      res.status(502).json({
        error: 'Unable to reach the AI assistant right now. Please try again.',
      });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (req, res) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'API route not found' });
        return;
      }
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Zyra ERP server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
