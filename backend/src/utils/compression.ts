import zlib from "node:zlib";
import { NextFunction, Request, Response } from "express";

const COMPRESSIBLE_TYPE_RE =
  /^(application\/json|text\/|application\/javascript|application\/xml|image\/svg\+xml)/i;

const MIN_GZIP_BYTES = 1024;

/**
 * Lightweight built-in gzip response compressor for JSON and text API payloads.
 * Runs zlib compression off the Node event loop thread and skips already-compressed
 * media, spreadsheets (.xlsx), redirects, and tiny responses under 1 KB.
 */
export function gzipResponseMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  if (req.method === "HEAD" || req.method === "OPTIONS") {
    next();
    return;
  }

  const acceptEncoding = req.headers["accept-encoding"];
  if (typeof acceptEncoding !== "string" || !/\bgzip\b/i.test(acceptEncoding)) {
    next();
    return;
  }

  const origSend = res.send.bind(res);
  res.send = function compressedSend(body?: unknown): Response {
    res.send = origSend;

    if (
      res.headersSent ||
      res.writableEnded ||
      res.statusCode === 204 ||
      res.statusCode === 304 ||
      res.getHeader("Content-Encoding") ||
      req.headers["x-no-compression"]
    ) {
      return origSend(body);
    }

    const buf = Buffer.isBuffer(body)
      ? body
      : typeof body === "string"
      ? Buffer.from(body, "utf8")
      : undefined;

    if (!buf || buf.byteLength < MIN_GZIP_BYTES) {
      return origSend(body);
    }

    const contentType = String(res.getHeader("Content-Type") || "");
    if (!COMPRESSIBLE_TYPE_RE.test(contentType)) {
      return origSend(body);
    }

    res.vary("Accept-Encoding");
    zlib.gzip(buf, { level: 6 }, (err, compressed) => {
      if (res.headersSent || res.writableEnded || res.destroyed) return;
      if (err || !compressed || compressed.byteLength >= buf.byteLength) {
        origSend(buf);
        return;
      }
      res.removeHeader("Content-Length");
      res.setHeader("Content-Encoding", "gzip");
      res.setHeader("Content-Length", String(compressed.byteLength));
      origSend(compressed);
    });

    return res;
  } as Response["send"];

  next();
}

