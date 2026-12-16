import type { IncomingMessage, ServerResponse } from 'http';
import { createApp } from './app';

const app = createApp();

type VercelRequest = IncomingMessage & {
  body?: unknown;
  _body?: boolean;
  query?: Record<string, string | string[]>;
};

export default function handler(req: VercelRequest, res: ServerResponse) {
  // Reconstruct original /api/... path and query params when rewritten by vercel.json
  const rawUrl = req.url || '/api/health';
  try {
    const parsed = new URL(rawUrl, 'http://localhost');
    const forwardedPath = parsed.searchParams.get('__samadhan_path');
    if (forwardedPath !== null) {
      parsed.searchParams.delete('__samadhan_path');
      const normalizedSubPath = forwardedPath.replace(/^\/+/, '');
      const nextSearch = parsed.searchParams.toString();
      req.url = `/api/${normalizedSubPath}${nextSearch ? `?${nextSearch}` : ''}`;
    } else if (!parsed.pathname.startsWith('/api')) {
      const nextSearch = parsed.searchParams.toString();
      req.url = `/api${parsed.pathname.startsWith('/') ? parsed.pathname : `/${parsed.pathname}`}${
        nextSearch ? `?${nextSearch}` : ''
      }`;
    }
  } catch {
    if (!rawUrl.startsWith('/api')) {
      req.url = `/api${rawUrl.startsWith('/') ? rawUrl : `/${rawUrl}`}`;
    }
  }

  // Vercel @vercel/node often pre-parses req.body before invoking Express;
  // inform body-parser via _body = true so it does not hang re-reading a consumed stream.
  if (req.body !== undefined) {
    if (typeof req.body === 'string') {
      const contentType = String(req.headers['content-type'] || '');
      if (contentType.includes('application/json')) {
        try {
          req.body = req.body.trim() ? JSON.parse(req.body) : {};
        } catch {
          // Leave string as-is for downstream error handling
        }
      }
    } else if (Buffer.isBuffer(req.body)) {
      const contentType = String(req.headers['content-type'] || '');
      if (contentType.includes('application/json')) {
        try {
          const text = req.body.toString('utf-8').trim();
          req.body = text ? JSON.parse(text) : {};
        } catch {
          // Leave buffer as-is
        }
      }
    }
    req._body = true;
  }

  try {
    return app(req as Parameters<typeof app>[0], res as Parameters<typeof app>[1]);
  } catch (err) {
    console.error('Samadhan Vercel handler error:', err);
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      const message = err instanceof Error ? err.message : 'Serverless function execution failed';
      res.end(JSON.stringify({ error: message }));
    }
    return undefined;
  }
}
