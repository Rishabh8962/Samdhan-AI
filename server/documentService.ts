import path from 'path';
import { GoogleGenAI } from '@google/genai';
import type { DocumentIntelligenceRecord } from '../src/types';
import { maskPII } from './intelligenceEngine';

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
]);

const MAX_DECODED_BYTES = 2_500_000; // 2.5 MB strict cap

export function sanitizeDocumentFileName(rawName: string): string {
  const base = path.basename(rawName || 'uploaded-document');
  const cleaned = base.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 96);
  return cleaned || `document-${Date.now()}`;
}

export function validateBase64Document(
  mimeType: string,
  base64Content: string,
): { valid: boolean; buffer?: Buffer; error?: string } {
  if (!ALLOWED_MIME_TYPES.has(mimeType)) {
    return { valid: false, error: 'Unsupported file type. Allowed: PDF, PNG, JPEG, WEBP.' };
  }

  const stripped = base64Content.includes(',')
    ? base64Content.split(',')[1] || ''
    : base64Content;

  if (!stripped || stripped.length < 8) {
    return { valid: false, error: 'Empty or invalid document payload.' };
  }

  const buffer = Buffer.from(stripped, 'base64');
  if (buffer.length === 0 || buffer.length > MAX_DECODED_BYTES) {
    return {
      valid: false,
      error: `Document size exceeds maximum limit (${Math.round(MAX_DECODED_BYTES / 1_000_000)} MB).`,
    };
  }

  // Magic-byte verification for common formats (prevents renamed scripts/executables)
  if (mimeType === 'application/pdf') {
    const header = buffer.subarray(0, 4).toString('ascii');
    if (header !== '%PDF') {
      return { valid: false, error: 'Invalid PDF signature (%PDF header missing).' };
    }
  } else if (mimeType === 'image/png') {
    if (
      buffer.length < 8 ||
      buffer[0] !== 0x89 ||
      buffer[1] !== 0x50 ||
      buffer[2] !== 0x4e ||
      buffer[3] !== 0x47
    ) {
      return { valid: false, error: 'Invalid PNG file signature.' };
    }
  } else if (mimeType === 'image/jpeg') {
    if (buffer.length < 3 || buffer[0] !== 0xff || buffer[1] !== 0xd8 || buffer[2] !== 0xff) {
      return { valid: false, error: 'Invalid JPEG file signature.' };
    }
  } else if (mimeType === 'image/webp') {
    if (
      buffer.length < 12 ||
      buffer.subarray(0, 4).toString('ascii') !== 'RIFF' ||
      buffer.subarray(8, 12).toString('ascii') !== 'WEBP'
    ) {
      return { valid: false, error: 'Invalid WEBP file signature.' };
    }
  }

  return { valid: true, buffer };
}

function getClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY' || apiKey.trim().length < 10) {
    return null;
  }
  return new GoogleGenAI({ apiKey });
}

function extractFallbackPdfText(buffer: Buffer, fileName: string, district: string, department: string) {
  // Pull printable ASCII/UTF-8 text strings cleanly from PDF stream if uncompressed, or synthesize safe structural metadata
  const rawAscii = buffer.toString('latin1');
  const textMatches = rawAscii.match(/\(([^()]{4,120})\)/g) || [];
  const extractedLines = textMatches
    .map((m) => m.slice(1, -1).replace(/[^\x20-\x7E]/g, ' ').trim())
    .filter((s) => s.length >= 4 && !/^(PDF|obj|endobj|Font|Type|Catalog)/i.test(s))
    .slice(0, 20);

  if (extractedLines.length > 0) {
    const joined = maskPII(extractedLines.join('\n'));
    return {
      extractedText: joined,
      summary: `Extracted ${extractedLines.length} text block(s) from ${fileName} (${district} · ${department}). Unverified until officer confirmation.`,
      evidencePoints: extractedLines.slice(0, 4),
    };
  }

  return {
    extractedText: `Structured PDF inspection/petition uploaded (${fileName}, ${buffer.length} bytes) scoped to ${district} / ${department}. Note: PDF text stream appears compressed or scanned; configure GEMINI_API_KEY for live multimodal OCR or review original attachment side-by-side.`,
    summary: `Uploaded PDF attachment (${fileName}) queued for human officer review in ${district} (${department}).`,
    evidencePoints: [
      `Valid %PDF attachment (${Math.round(buffer.length / 1024)} KB) archived for ${district}`,
      'Awaiting multimodal OCR / manual officer verification',
    ],
  };
}

export async function processUploadedDocument(payload: {
  fileName: string;
  mimeType: 'application/pdf' | 'image/png' | 'image/jpeg' | 'image/webp';
  base64Content: string;
  district: string;
  department: string;
  linkedComplaintIds: string[];
  uploadedBy: string;
}): Promise<{ record?: DocumentIntelligenceRecord; error?: string }> {
  const validation = validateBase64Document(payload.mimeType, payload.base64Content);
  if (!validation.valid || !validation.buffer) {
    return { error: validation.error || 'Document validation failed.' };
  }

  const safeName = sanitizeDocumentFileName(payload.fileName);
  const strippedBase64 = payload.base64Content.includes(',')
    ? payload.base64Content.split(',')[1] || ''
    : payload.base64Content;

  const isPdf = payload.mimeType === 'application/pdf';
  const fallback = isPdf
    ? extractFallbackPdfText(validation.buffer, safeName, payload.district, payload.department)
    : {
        extractedText: `Uploaded evidence image (${safeName}, ${Math.round(validation.buffer.length / 1024)} KB) for ${payload.district} (${payload.department}). Live Gemini multimodal OCR extracts handwritten/printed text when GEMINI_API_KEY is active; inspect visual preview alongside metadata.`,
        summary: `Field evidence image uploaded for ${payload.district} · ${payload.department}. Unverified until officer review.`,
        evidencePoints: [
          `Validated ${payload.mimeType} scan (${Math.round(validation.buffer.length / 1024)} KB)`,
          'Requires officer confirmation before modifying grievance status',
        ],
      };

  let extractedText = fallback.extractedText;
  let summary = fallback.summary;
  let evidencePoints = fallback.evidencePoints;
  let ocrMode: DocumentIntelligenceRecord['ocrMode'] = 'structured-document-parser';

  const ai = getClient();
  if (ai) {
    try {
      const interaction = await Promise.race([
        ai.interactions.create({
          model: 'gemini-4-hydrogen',
          store: false,
          input: [
            {
              type: 'text',
              text: `You are inspecting a Madhya Pradesh civic grievance evidence file (${safeName}) for ${payload.district} (${payload.department}). Extract visible text verbatim (masking any phone/Aadhaar/email PII), summarize the administrative issue in 2 sentences, and list up to 4 factual evidence observations. Return JSON with keys: "extractedText", "summary", "evidencePoints".`,
            },
            isPdf
              ? {
                  type: 'document',
                  data: strippedBase64,
                  mime_type: 'application/pdf',
                }
              : {
                  type: 'image',
                  data: strippedBase64,
                  mime_type: payload.mimeType,
                },
          ],
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                extractedText: { type: 'string' },
                summary: { type: 'string' },
                evidencePoints: { type: 'array', items: { type: 'string' } },
              },
              required: ['extractedText', 'summary', 'evidencePoints'],
            },
          },
        }),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('Document OCR timeout')), 6000),
        ),
      ]);

      const parsed = JSON.parse(interaction.output_text || '{}') as {
        extractedText?: string;
        summary?: string;
        evidencePoints?: string[];
      };

      if (parsed.extractedText) {
        extractedText = maskPII(parsed.extractedText);
        summary = maskPII(parsed.summary || summary);
        evidencePoints = Array.isArray(parsed.evidencePoints) && parsed.evidencePoints.length > 0
          ? parsed.evidencePoints.map((p) => maskPII(p)).slice(0, 5)
          : evidencePoints;
        ocrMode = 'gemini-multimodal';
      }
    } catch {
      // Retain validated fallback extraction if upstream API is unavailable
    }
  }

  const previewDataUrl =
    validation.buffer.length <= 900_000
      ? `data:${payload.mimeType};base64,${strippedBase64}`
      : undefined;

  const record: DocumentIntelligenceRecord = {
    id: `DOC-${Date.now()}`,
    fileName: safeName,
    mimeType: payload.mimeType,
    fileSizeBytes: validation.buffer.length,
    uploadedAt: new Date().toISOString(),
    uploadedBy: payload.uploadedBy,
    district: payload.district,
    department: payload.department,
    linkedComplaintIds: payload.linkedComplaintIds,
    previewDataUrl,
    extractedText: maskPII(extractedText),
    summary: maskPII(summary),
    evidencePoints,
    ocrMode,
    verificationStatus: 'Unverified — Requires Officer Review',
  };

  return { record };
}
