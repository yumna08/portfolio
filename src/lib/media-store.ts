import crypto from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { UploadValidationError } from "./document-parser";

export const MAX_MEDIA_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB

const ALLOWED_MEDIA_EXTENSIONS = new Set([".png", ".jpg", ".jpeg", ".webp", ".pdf"]);

const ALLOWED_MEDIA_MIMES: Record<string, Set<string>> = {
  ".png": new Set(["image/png"]),
  ".jpg": new Set(["image/jpeg"]),
  ".jpeg": new Set(["image/jpeg"]),
  ".webp": new Set(["image/webp"]),
  ".pdf": new Set(["application/pdf"]),
};

const publicDir = path.join(/*turbopackIgnore: true*/ process.cwd(), "public");
const uploadsDir = path.join(/*turbopackIgnore: true*/ publicDir, "uploads");

export type MediaAssetItem = {
  url: string;
  name: string;
  kind: "image" | "pdf";
  sizeBytes: number;
  source: "upload" | "builtin";
};

function hasMagicSignature(ext: string, buffer: Buffer): boolean {
  if (ext === ".png") {
    return (
      buffer.length >= 8 &&
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47 &&
      buffer[4] === 0x0d &&
      buffer[5] === 0x0a &&
      buffer[6] === 0x1a &&
      buffer[7] === 0x0a
    );
  }
  if (ext === ".jpg" || ext === ".jpeg") {
    return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (ext === ".webp") {
    return (
      buffer.length >= 12 &&
      buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
      buffer.subarray(8, 12).toString("ascii") === "WEBP"
    );
  }
  if (ext === ".pdf") {
    return buffer.length >= 5 && buffer.subarray(0, 5).toString("ascii") === "%PDF-";
  }
  return false;
}

export function validateMediaUpload(params: {
  fileName: string;
  mimeType: string;
  buffer: Buffer;
}): { safeBase: string; extension: string; kind: "image" | "pdf" } {
  if (!params.fileName || params.fileName.includes("\0")) {
    throw new UploadValidationError("Invalid media filename.");
  }
  if (
    params.fileName.includes("/") ||
    params.fileName.includes("\\") ||
    params.fileName.includes("..")
  ) {
    throw new UploadValidationError("Unsafe path in filename.");
  }

  const baseName = path.basename(params.fileName).trim();
  const ext = path.extname(baseName).toLowerCase();
  if (!ALLOWED_MEDIA_EXTENSIONS.has(ext)) {
    throw new UploadValidationError(
      "Unsupported media format. Allowed: PNG, JPG, JPEG, WEBP, PDF.",
    );
  }

  if (params.buffer.length <= 0) {
    throw new UploadValidationError("Uploaded file is empty.");
  }
  if (params.buffer.length > MAX_MEDIA_UPLOAD_BYTES) {
    throw new UploadValidationError("Media file exceeds 5 MB limit.", 413);
  }

  const normalizedMime = params.mimeType.split(";")[0]?.trim().toLowerCase() ?? "";
  const allowedMimes = ALLOWED_MEDIA_MIMES[ext];
  if (!allowedMimes || !allowedMimes.has(normalizedMime)) {
    throw new UploadValidationError("Unsupported MIME type for media upload.");
  }

  if (!hasMagicSignature(ext, params.buffer)) {
    throw new UploadValidationError("File signature does not match its extension.");
  }

  const safeBase =
    path
      .basename(baseName, ext)
      .replace(/[^a-zA-Z0-9._-]/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 64) || "asset";

  return {
    safeBase,
    extension: ext,
    kind: ext === ".pdf" ? "pdf" : "image",
  };
}

export async function saveMediaUpload(params: {
  fileName: string;
  mimeType: string;
  buffer: Buffer;
}): Promise<MediaAssetItem> {
  const validated = validateMediaUpload(params);
  await fs.mkdir(/*turbopackIgnore: true*/ uploadsDir, { recursive: true });

  const storedName = `${Date.now()}-${crypto.randomBytes(4).toString("hex")}-${validated.safeBase}${validated.extension}`;
  const resolvedDir = path.resolve(uploadsDir);
  const targetPath = path.resolve(resolvedDir, storedName);
  if (!targetPath.startsWith(resolvedDir + path.sep)) {
    throw new UploadValidationError("Invalid upload destination.");
  }

  await fs.writeFile(/*turbopackIgnore: true*/ targetPath, params.buffer);
  return {
    url: `/uploads/${storedName}`,
    name: storedName,
    kind: validated.kind,
    sizeBytes: params.buffer.length,
    source: "upload",
  };
}

export async function listMediaAssets(): Promise<MediaAssetItem[]> {
  const assets: MediaAssetItem[] = [];

  async function scanDir(
    dirPath: string,
    urlPrefix: string,
    source: "upload" | "builtin",
  ) {
    try {
      const entries = await fs.readdir(/*turbopackIgnore: true*/ dirPath, { withFileTypes: true });
      for (const entry of entries) {
        if (!entry.isFile()) continue;
        const ext = path.extname(entry.name).toLowerCase();
        if (!ALLOWED_MEDIA_EXTENSIONS.has(ext)) continue;
        const fullPath = path.resolve(dirPath, entry.name);
        if (!fullPath.startsWith(path.resolve(dirPath) + path.sep)) continue;
        try {
          const stat = await fs.stat(/*turbopackIgnore: true*/ fullPath);
          assets.push({
            url: `${urlPrefix}/${entry.name}`,
            name: entry.name,
            kind: ext === ".pdf" ? "pdf" : "image",
            sizeBytes: stat.size,
            source,
          });
        } catch {
          // skip unreadable file
        }
      }
    } catch {
      // directory may not exist yet
    }
  }

  await scanDir(uploadsDir, "/uploads", "upload");
  await scanDir(publicDir, "", "builtin");

  return assets;
}

export async function deleteUploadedMedia(fileName: string): Promise<boolean> {
  if (
    !fileName ||
    fileName.includes("/") ||
    fileName.includes("\\") ||
    fileName.includes("..") ||
    fileName.includes("\0")
  ) {
    return false;
  }

  const resolvedDir = path.resolve(uploadsDir);
  const target = path.resolve(resolvedDir, fileName);
  if (!target.startsWith(resolvedDir + path.sep)) {
    return false;
  }

  try {
    await fs.unlink(/*turbopackIgnore: true*/ target);
    return true;
  } catch {
    return false;
  }
}
