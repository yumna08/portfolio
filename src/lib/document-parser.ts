import path from "node:path";
import zlib from "node:zlib";

export const MAX_RAG_UPLOAD_BYTES = 2 * 1024 * 1024; // 2 MB
export const MAX_PDF_DECOMPRESSED_STREAM_BYTES = 2 * 1024 * 1024; // 2 MB per stream
export const MAX_PDF_TOTAL_DECOMPRESSED_BYTES = 5 * 1024 * 1024; // 5 MB total
export const MAX_PDF_STREAMS = 200;
export const MAX_PDF_EXTRACTED_CHARS = 500_000;
export const MAX_PDF_PARSE_MS = 1_500;

export const ALLOWED_RAG_EXTENSIONS = new Set([".md", ".markdown", ".txt", ".pdf"]);

const ALLOWED_MIME_BY_EXT: Record<string, Set<string>> = {
  ".pdf": new Set(["application/pdf"]),
  ".txt": new Set(["text/plain", ""]),
  ".md": new Set(["text/markdown", "text/x-markdown", "text/plain", ""]),
  ".markdown": new Set(["text/markdown", "text/x-markdown", "text/plain", ""]),
};

export class UploadValidationError extends Error {
  status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.name = "UploadValidationError";
    this.status = status;
  }
}

export function sanitizeUploadFilename(rawName: string): {
  safeBase: string;
  extension: string;
} {
  if (!rawName || rawName.includes("\0")) {
    throw new UploadValidationError("Invalid file name.");
  }
  if (rawName.includes("/") || rawName.includes("\\") || rawName.includes("..")) {
    throw new UploadValidationError("Unsafe file path in upload name.");
  }

  const baseName = path.basename(rawName).trim();
  const ext = path.extname(baseName).toLowerCase();
  if (!ALLOWED_RAG_EXTENSIONS.has(ext)) {
    throw new UploadValidationError(
      "Unsupported file type. Allowed formats: .md, .markdown, .txt, .pdf.",
    );
  }

  const stem = path
    .basename(baseName, ext)
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 80);

  return {
    safeBase: stem || "document",
    extension: ext,
  };
}

export function validateRagUploadMetadata(params: {
  fileName: string;
  mimeType: string;
  size: number;
}): { safeBase: string; extension: string } {
  const { safeBase, extension } = sanitizeUploadFilename(params.fileName);

  if (params.size <= 0) {
    throw new UploadValidationError("Uploaded file is empty.");
  }
  if (params.size > MAX_RAG_UPLOAD_BYTES) {
    throw new UploadValidationError("File exceeds maximum allowed size of 2 MB.", 413);
  }

  const normalizedMime = params.mimeType.split(";")[0]?.trim().toLowerCase() ?? "";
  const allowedMimes = ALLOWED_MIME_BY_EXT[extension];
  if (!allowedMimes || !allowedMimes.has(normalizedMime)) {
    throw new UploadValidationError("Unsupported MIME type for uploaded file.");
  }

  return { safeBase, extension };
}

export function extractTextFromMarkdownOrTxt(buffer: Buffer): string {
  if (buffer.includes(0x00)) {
    throw new UploadValidationError("Binary content is not allowed in text or markdown files.");
  }

  let decoded: string;
  try {
    decoded = new TextDecoder("utf-8", { fatal: true }).decode(buffer);
  } catch {
    throw new UploadValidationError("Text and markdown files must be valid UTF-8.");
  }

  const trimmed = decoded.trim();
  if (!trimmed) {
    throw new UploadValidationError("Uploaded text document contains no readable text.");
  }
  return trimmed;
}

function decodeAscii85(input: string, maxBytes = MAX_PDF_DECOMPRESSED_STREAM_BYTES): Buffer {
  const cleaned = input
    .replace(/^<~/, "")
    .replace(/~>$/, "")
    .replace(/\s+/g, "");

  const out: number[] = [];
  let tuple: number[] = [];

  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (ch === "~" && cleaned[i + 1] === ">") break;

    if (ch === "z" && tuple.length === 0) {
      out.push(0, 0, 0, 0);
      if (out.length > maxBytes) {
        throw new UploadValidationError("PDF stream exceeds safe decompressed size limit.");
      }
      continue;
    }

    const code = ch.charCodeAt(0);
    if (code < 33 || code > 117) continue;
    tuple.push(code - 33);

    if (tuple.length === 5) {
      let val = 0;
      for (const digit of tuple) val = val * 85 + digit;
      out.push((val >>> 24) & 0xff, (val >>> 16) & 0xff, (val >>> 8) & 0xff, val & 0xff);
      if (out.length > maxBytes) {
        throw new UploadValidationError("PDF stream exceeds safe decompressed size limit.");
      }
      tuple = [];
    }
  }

  if (tuple.length > 1) {
    const originalLen = tuple.length;
    while (tuple.length < 5) tuple.push(84); // 'u' padding
    let val = 0;
    for (const digit of tuple) val = val * 85 + digit;
    const bytes = [
      (val >>> 24) & 0xff,
      (val >>> 16) & 0xff,
      (val >>> 8) & 0xff,
      val & 0xff,
    ];
    for (let i = 0; i < originalLen - 1; i++) {
      out.push(bytes[i]);
    }
    if (out.length > maxBytes) {
      throw new UploadValidationError("PDF stream exceeds safe decompressed size limit.");
    }
  }

  return Buffer.from(out);
}

function unescapePdfLiteral(raw: string): string {
  let out = "";
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (ch !== "\\") {
      out += ch;
      continue;
    }
    i++;
    if (i >= raw.length) break;
    const next = raw[i];
    switch (next) {
      case "n":
        out += "\n";
        break;
      case "r":
        out += "\r";
        break;
      case "t":
        out += "\t";
        break;
      case "b":
        out += "\b";
        break;
      case "f":
        out += "\f";
        break;
      case "(":
      case ")":
      case "\\":
        out += next;
        break;
      default: {
        if (/[0-7]/.test(next)) {
          let oct = next;
          if (i + 1 < raw.length && /[0-7]/.test(raw[i + 1])) {
            oct += raw[++i];
          }
          if (i + 1 < raw.length && /[0-7]/.test(raw[i + 1])) {
            oct += raw[++i];
          }
          out += String.fromCharCode(parseInt(oct, 8));
        } else if (next === "\r" || next === "\n") {
          if (next === "\r" && raw[i + 1] === "\n") i++;
        } else {
          out += next;
        }
      }
    }
  }
  return out;
}

function scanPdfLiteral(source: string, openParenIdx: number): { literal: string; nextIdx: number } {
  let depth = 1;
  let i = openParenIdx + 1;
  while (i < source.length && depth > 0) {
    const ch = source[i];
    if (ch === "\\") {
      i += 2;
      continue;
    }
    if (ch === "(") depth++;
    else if (ch === ")") depth--;
    i++;
  }
  const endIdx = depth === 0 ? i - 1 : source.length;
  return {
    literal: source.slice(openParenIdx + 1, endIdx),
    nextIdx: i,
  };
}

function skipWs(source: string, idx: number): number {
  while (idx < source.length && /\s/.test(source[idx])) idx++;
  return idx;
}

function extractTextOperatorsFromStream(streamText: string, maxChars = MAX_PDF_EXTRACTED_CHARS): string {
  const pieces: string[] = [];
  let totalChars = 0;

  // Linear-time O(N) operator scan avoids regex catastrophic backtracking on malformed streams.
  let i = 0;
  while (i < streamText.length && totalChars < maxChars) {
    const ch = streamText[i];

    if (ch === "(") {
      const { literal, nextIdx } = scanPdfLiteral(streamText, i);
      const opIdx = skipWs(streamText, nextIdx);
      const op2 = streamText.slice(opIdx, opIdx + 2);
      const op1 = streamText[opIdx];
      if (op2 === "Tj" || op1 === "'" || op1 === '"') {
        const decoded = unescapePdfLiteral(literal);
        if (decoded.trim()) {
          pieces.push(decoded);
          totalChars += decoded.length;
        }
        i = opIdx + (op2 === "Tj" ? 2 : 1);
        continue;
      }
      i = nextIdx;
      continue;
    }

    if (ch === "[") {
      let j = i + 1;
      const parts: string[] = [];
      while (j < streamText.length && streamText[j] !== "]") {
        if (streamText[j] === "(") {
          const { literal, nextIdx } = scanPdfLiteral(streamText, j);
          const decoded = unescapePdfLiteral(literal);
          if (decoded) parts.push(decoded);
          j = nextIdx;
        } else {
          j++;
        }
      }
      if (j < streamText.length && streamText[j] === "]") {
        const opIdx = skipWs(streamText, j + 1);
        if (streamText.slice(opIdx, opIdx + 2) === "TJ") {
          const joined = parts.join("");
          if (joined.trim()) {
            pieces.push(joined);
            totalChars += joined.length;
          }
          i = opIdx + 2;
          continue;
        }
      }
      i = j + 1;
      continue;
    }

    i++;
  }

  return pieces.join(" ").replace(/\s+/g, " ").trim().slice(0, maxChars);
}

export function extractTextFromPdfBuffer(buffer: Buffer): string {
  if (buffer.subarray(0, 5).toString("ascii") !== "%PDF-") {
    throw new UploadValidationError("Invalid PDF file signature.");
  }

  const startedAt = Date.now();
  const latin = buffer.toString("latin1");
  if (/\/Encrypt\b/.test(latin)) {
    throw new UploadValidationError("Encrypted PDFs are not supported.");
  }

  const extractedChunks: string[] = [];
  let streamCount = 0;
  let totalDecompressedBytes = 0;
  let totalExtractedChars = 0;

  let cursor = 0;
  while (cursor < latin.length) {
    if (Date.now() - startedAt > MAX_PDF_PARSE_MS) {
      throw new UploadValidationError("PDF parsing exceeded time limit.");
    }

    const streamMarker = latin.indexOf("stream", cursor);
    if (streamMarker === -1) break;

    const afterMarker = streamMarker + 6;
    const lineEndLen =
      latin.startsWith("\r\n", afterMarker) ? 2 : latin[afterMarker] === "\n" ? 1 : 0;
    if (lineEndLen === 0) {
      cursor = afterMarker;
      continue;
    }

    const dataStart = afterMarker + lineEndLen;
    const endStreamIdx = latin.indexOf("endstream", dataStart);
    if (endStreamIdx === -1) break;

    streamCount++;
    if (streamCount > MAX_PDF_STREAMS) {
      throw new UploadValidationError("PDF exceeds maximum supported stream count.");
    }

    const dictStart = Math.max(0, latin.lastIndexOf("<<", streamMarker));
    const dict = latin.slice(dictStart, streamMarker);
    let dataEnd = endStreamIdx;
    if (dataEnd > dataStart && latin[dataEnd - 1] === "\n") dataEnd--;
    if (dataEnd > dataStart && latin[dataEnd - 1] === "\r") dataEnd--;
    const rawStream = latin.slice(dataStart, dataEnd);
    cursor = endStreamIdx + 9;

    let data: Buffer = Buffer.from(rawStream, "latin1");
    if (/\/ASCII85Decode\b/.test(dict)) {
      data = decodeAscii85(rawStream, MAX_PDF_DECOMPRESSED_STREAM_BYTES);
    }
    if (/\/FlateDecode\b/.test(dict)) {
      try {
        data = zlib.inflateSync(data, {
          maxOutputLength: MAX_PDF_DECOMPRESSED_STREAM_BYTES,
        });
      } catch (err) {
        const code = (err as { code?: string } | null)?.code;
        if (code === "ERR_BUFFER_TOO_LARGE" || err instanceof RangeError) {
          throw new UploadValidationError("PDF stream exceeds safe decompressed size limit.");
        }
        // Reject corrupted or malicious FlateDecode streams cleanly instead of failing unhandled
        continue;
      }
    }

    totalDecompressedBytes += data.length;
    if (totalDecompressedBytes > MAX_PDF_TOTAL_DECOMPRESSED_BYTES) {
      throw new UploadValidationError("PDF total decompressed content exceeds limit.");
    }

    const text = extractTextOperatorsFromStream(
      data.toString("latin1"),
      MAX_PDF_EXTRACTED_CHARS - totalExtractedChars,
    );
    if (text) {
      extractedChunks.push(text);
      totalExtractedChars += text.length;
      if (totalExtractedChars >= MAX_PDF_EXTRACTED_CHARS) break;
    }
  }

  if (extractedChunks.length === 0) {
    // Fallback for simple uncompressed PDFs without stream/endstream framing
    const fallbackText = extractTextOperatorsFromStream(latin, MAX_PDF_EXTRACTED_CHARS);
    if (fallbackText) extractedChunks.push(fallbackText);
  }

  const result = extractedChunks
    .join("\n")
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (result.length < 10) {
    throw new UploadValidationError(
      "Could not extract readable text from this PDF. Please upload a text-based PDF, Markdown, or TXT file.",
    );
  }

  return result;
}

export function parseValidatedRagUpload(params: {
  fileName: string;
  mimeType: string;
  buffer: Buffer;
}): { safeBase: string; extension: string; extractedText: string } {
  const { safeBase, extension } = validateRagUploadMetadata({
    fileName: params.fileName,
    mimeType: params.mimeType,
    size: params.buffer.length,
  });

  const extractedText =
    extension === ".pdf"
      ? extractTextFromPdfBuffer(params.buffer)
      : extractTextFromMarkdownOrTxt(params.buffer);

  return { safeBase, extension, extractedText };
}
