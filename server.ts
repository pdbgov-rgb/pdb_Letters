import dotenv from 'dotenv';
import express, { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
]);

interface IncomingDocument {
  mimeType: string;
  base64: string;
  name?: string;
}

const ANALYSIS_SCHEMA = {
  type: 'object',
  properties: {
    detectedLanguage: {
      type: 'string',
      description:
        'Detected original language or languages of the letter (e.g., "Sinhala", "Tamil", "English", "Sinhala & English", "Chinese", "Hindi", "Japanese", "Arabic").',
    },
    letterDate: {
      type: 'string',
      description:
        'The date mentioned/printed on the letter itself formatted strictly as DD/MM/YYYY. If missing or unreadable, return "[Unclear]" or "". Never use the PDB received stamp date or current date.',
    },
    receivedDate: {
      type: 'string',
      description:
        'The date ONLY from the official Palmyrah Development Board (PDB) date-received stamp (often rubber-stamped with "RECEIVED" or Tamil/Sinhala equivalent). Formatted strictly as DD/MM/YYYY. If there is no received stamp or the stamp date is unreadable, return "[Unclear]" or "". NEVER substitute the letter date or today\'s date.',
    },
    referenceNo: {
      type: 'string',
      description:
        'Official letter reference number if clearly visible, preserving exact characters and slashes. Empty string if not found.',
    },
    from: {
      type: 'string',
      description:
        'Sender\'s name, designation, and institution/address where available. Preserve original spelling of personal names, institutional names, and addresses. Use "[Unclear]" if unreadable.',
    },
    to: {
      type: 'string',
      description:
        'Recipient\'s name, designation, and institution/address where available. Preserve original spelling. Use "[Unclear]" if unreadable.',
    },
    subjectOriginal: {
      type: 'string',
      description:
        'The complete subject heading of the letter in its original language(s). Empty string if absent, "[Unclear]" if unreadable.',
    },
    subjectTranslated: {
      type: 'string',
      description:
        'The complete subject of the letter accurately translated into the requested target language (English or Tamil), using formal Sri Lankan government administrative terminology.',
    },
    signature: {
      type: 'string',
      description:
        'The signatory\'s printed or handwritten name and designation if readable. Do NOT guess illegible handwritten names—use "[Unclear]" or describe only what is legible (e.g., "[Unclear signature], Director").',
    },
    originalText: {
      type: 'string',
      description:
        'Full verbatim OCR transcription of the entire letter across all pages, preserving paragraph breaks, headings, reference numbers, tables, dates, monetary values, and stamps.',
    },
    translatedText: {
      type: 'string',
      description:
        'Complete, faithful translation of the ENTIRE letter (not just the subject) into the requested target language (English or Tamil). Maintain exact names, dates, monetary values, reference numbers, and formal official tone.',
    },
    confidenceNotes: {
      type: 'array',
      items: { type: 'string' },
      description:
        'Short list of specific warnings for the reviewing officer about unclear stamps, handwritten text, cropped edges, or low-confidence fields.',
    },
    lowConfidenceFields: {
      type: 'array',
      items: {
        type: 'string',
        enum: ['letterDate', 'receivedDate', 'from', 'to', 'subject', 'signature'],
      },
      description:
        'List of field keys that are unclear, partially legible, missing a stamp, or require extra manual verification by the officer.',
    },
  },
  required: [
    'detectedLanguage',
    'letterDate',
    'receivedDate',
    'referenceNo',
    'from',
    'to',
    'subjectOriginal',
    'subjectTranslated',
    'signature',
    'originalText',
    'translatedText',
    'confidenceNotes',
    'lowConfidenceFields',
  ],
};

const TRANSLATION_SCHEMA = {
  type: 'object',
  properties: {
    subjectTranslated: {
      type: 'string',
      description: 'The complete letter subject translated into the requested target language.',
    },
    translatedText: {
      type: 'string',
      description:
        'The complete letter body translated faithfully into the requested target language with formal administrative tone.',
    },
  },
  required: ['subjectTranslated', 'translatedText'],
};

function mapGeminiError(error: unknown): { status: number; message: string } {
  const err = error as { status?: number; message?: string; code?: string };
  const rawMessage = err?.message || 'Unexpected error communicating with the AI service.';
  if (rawMessage.includes('API_KEY_INVALID') || rawMessage.includes('PERMISSION_DENIED') || err?.status === 403) {
    return {
      status: 403,
      message: 'The Gemini API key is invalid or not configured. Please check Settings > Secrets.',
    };
  }
  if (rawMessage.includes('RESOURCE_EXHAUSTED') || err?.status === 429) {
    return {
      status: 429,
      message: 'AI processing quota reached temporarily. Please wait a moment and try again.',
    };
  }
  if (!process.env.GEMINI_API_KEY) {
    return {
      status: 500,
      message: 'Server GEMINI_API_KEY is missing. Please configure it in Settings > Secrets.',
    };
  }
  return {
    status: err?.status && err.status >= 400 && err.status < 600 ? err.status : 500,
    message: rawMessage,
  };
}

function stripDataUrlPrefix(input: string): string {
  const idx = input.indexOf('base64,');
  return idx >= 0 ? input.slice(idx + 7) : input;
}

const app = express();
app.use(express.json({ limit: '35mb' }));

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true });
});

app.post('/api/analyze-letter', async (req: Request, res: Response) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({
        error: 'Server GEMINI_API_KEY is not configured. Please check Settings > Secrets.',
      });
      return;
    }

    const { documents, targetLanguage } = req.body as {
      documents?: IncomingDocument[];
      targetLanguage?: string;
    };

    if (!Array.isArray(documents) || documents.length === 0) {
      res.status(400).json({ error: 'Please provide at least one scanned page image or PDF document.' });
      return;
    }

    if (documents.length > 10) {
      res.status(400).json({ error: 'Maximum 10 pages can be analyzed at one time.' });
      return;
    }

    const outputLang = targetLanguage === 'Tamil' ? 'Tamil' : 'English';

    const contentBlocks: Array<
      | { type: 'image'; mime_type: string; data: string }
      | { type: 'document'; mime_type: string; data: string }
      | { type: 'text'; text: string }
    > = [];

    for (const doc of documents) {
      if (!doc || typeof doc.base64 !== 'string' || !ALLOWED_MIME_TYPES.has(doc.mimeType)) {
        res.status(400).json({
          error: 'Unsupported document format. Use JPEG, PNG, WebP, or PDF files.',
        });
        return;
      }
      const cleanData = stripDataUrlPrefix(doc.base64);
      if (!cleanData || cleanData.length < 16) {
        res.status(400).json({ error: 'One of the uploaded files appears to be empty or corrupted.' });
        return;
      }
      if (doc.mimeType === 'application/pdf') {
        contentBlocks.push({
          type: 'document',
          mime_type: 'application/pdf',
          data: cleanData,
        });
      } else {
        contentBlocks.push({
          type: 'image',
          mime_type: doc.mimeType,
          data: cleanData,
        });
      }
    }

    contentBlocks.push({
      type: 'text',
      text: `Analyze this official incoming correspondence (${documents.length} uploaded file/page${documents.length > 1 ? 's' : ''}) for the Palmyrah Development Board (PDB), Sri Lanka.

Perform complete OCR, detect the original language(s), extract every required register field accurately, and translate both the complete subject and the ENTIRE letter text into formal ${outputLang}.

Strictly obey these accuracy rules:
1. NEVER confuse Letter Date with Received Date.
   - Letter Date is the date written/printed inside the letter header or body.
   - Received Date MUST come ONLY from an official PDB date-received rubber stamp (usually marked "RECEIVED", "பெறப்பட்டது", "ලැබුණු", or "Palmyrah Development Board" with a stamped date).
   - If there is NO date-received stamp visible, or the stamp is smudged/unreadable, return "[Unclear]" (if stamp visible but unreadable) or "" (if no stamp present) and include "receivedDate" in lowConfidenceFields.
2. Format both dates strictly as DD/MM/YYYY when readable.
3. NEVER guess missing names, dates, reference numbers, amounts, or handwritten signatures. Write "[Unclear]" when partially unreadable or illegible.
4. Preserve the original spelling of personal names, institutional names, reference numbers, monetary values, and addresses wherever possible.
5. In Tamil translations, use proper formal Sri Lankan government administrative Tamil (Unicode) with accurate official terminology.
6. In English translations, use formal Sri Lankan government correspondence English.
7. Include ALL pages in order in originalText and translatedText.
8. Add concise, helpful officer warnings to confidenceNotes for any unclear stamp, handwriting, cropped region, or uncertain field.`,
    });

    const systemInstruction = `You are a precision government document archivist and sworn multilingual translator assisting the Palmyrah Development Board (PDB), Sri Lanka. Accuracy is strictly more important than completeness: never fabricate or assume dates, stamps, names, or reference numbers. You read Sinhala, Tamil, English, Chinese, Hindi, Japanese, Arabic, and all international languages with high fidelity, including printed text, rubber date stamps, and handwritten signatures where legible.`;

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: systemInstruction,
      input: contentBlocks as never,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: ANALYSIS_SCHEMA,
      },
    });

    const jsonText = interaction.output_text?.trim();
    if (!jsonText) {
      res.status(502).json({
        error: 'The AI returned an empty response for this document. Please try scanning with clearer lighting.',
      });
      return;
    }

    const parsed = JSON.parse(jsonText);
    res.json({
      detectedLanguage: String(parsed.detectedLanguage || ''),
      letterDate: String(parsed.letterDate || ''),
      receivedDate: String(parsed.receivedDate || ''),
      referenceNo: String(parsed.referenceNo || ''),
      from: String(parsed.from || ''),
      to: String(parsed.to || ''),
      subjectOriginal: String(parsed.subjectOriginal || ''),
      subjectTranslated: String(parsed.subjectTranslated || ''),
      signature: String(parsed.signature || ''),
      originalText: String(parsed.originalText || ''),
      translatedText: String(parsed.translatedText || ''),
      confidenceNotes: Array.isArray(parsed.confidenceNotes)
        ? parsed.confidenceNotes.map(String)
        : [],
      lowConfidenceFields: Array.isArray(parsed.lowConfidenceFields)
        ? parsed.lowConfidenceFields.map(String)
        : [],
      targetLanguage: outputLang,
    });
  } catch (error) {
    console.error('Error in /api/analyze-letter:', error);
    const mapped = mapGeminiError(error);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

app.post('/api/translate-letter', async (req: Request, res: Response) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({
        error: 'Server GEMINI_API_KEY is not configured. Please check Settings > Secrets.',
      });
      return;
    }

    const { originalText, subjectOriginal, detectedLanguage, targetLanguage } = req.body as {
      originalText?: string;
      subjectOriginal?: string;
      detectedLanguage?: string;
      targetLanguage?: string;
    };

    if (!originalText && !subjectOriginal) {
      res.status(400).json({ error: 'No extracted text available to translate.' });
      return;
    }

    const outputLang = targetLanguage === 'Tamil' ? 'Tamil' : 'English';

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        'You are a sworn official government translator for the Palmyrah Development Board (PDB), Sri Lanka. Preserve exact spelling of personal names, institutions, reference numbers, dates (DD/MM/YYYY), monetary values, and formal administrative tone.',
      input: `Source language: ${detectedLanguage || 'Auto-detect'}
Target language: ${outputLang}

Original Subject:
${subjectOriginal || '(none)'}

Complete Original Letter Text:
${originalText || '(none)'}

Translate BOTH the complete subject and the entire letter text faithfully into formal ${outputLang}. Use proper Tamil Unicode if translating into Tamil.`,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: TRANSLATION_SCHEMA,
      },
    });

    const jsonText = interaction.output_text?.trim();
    if (!jsonText) {
      res.status(502).json({ error: 'Translation returned an empty response. Please try again.' });
      return;
    }

    const parsed = JSON.parse(jsonText);
    res.json({
      subjectTranslated: String(parsed.subjectTranslated || ''),
      translatedText: String(parsed.translatedText || ''),
      targetLanguage: outputLang,
    });
  } catch (error) {
    console.error('Error in /api/translate-letter:', error);
    const mapped = mapGeminiError(error);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

async function startServer() {
  if (!isProduction && fs.existsSync(path.resolve(__dirname, 'vite.config.ts'))) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
        watch: null,
      },
      appType: 'spa',
    });

    // Vite 8 injects @vite/client with an unconditional transport.connect() to port 24678
    // even when hmr/ws are disabled. Skip only that WebSocket connect call while preserving
    // all Vite client helpers (createHotContext, updateStyle, removeStyle, etc.).
    app.get('/@vite/client', async (_req: Request, res: Response, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result) {
          next();
          return;
        }
        const patched = result.code
          .replace(
            'transport.connect(createHMRHandler(handleMessage));',
            '/* HMR WebSocket disabled in preview middleware mode */'
          )
          .replace(
            'else throw new SendBeforeConnectError("send was called before connect");',
            'else return;'
          )
          .replace(
            'else throw new SendBeforeConnectError("invoke was called before connect");',
            'else return;'
          );
        res.setHeader('Content-Type', 'application/javascript');
        res.send(patched);
      } catch (err) {
        next(err);
      }
    });

    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PDB Letter Register server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
