import 'server-only';
import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
import { createStampSignToken } from './auth';
import { getSupabaseStoreIfEnabled } from './db';

const BUCKET = process.env.SUPABASE_STAMPS_BUCKET || 'stamps';

function getLocalStampsDir(): string {
  const base =
    process.env.NIGHT_POST_DATA_DIR ||
    (process.env.VERCEL
      ? path.join('/tmp', '.night-post-data')
      : path.join(process.cwd(), '.night-post-data'));
  return path.join(base, 'stamps');
}

export function decodePngDataUrl(dataUrl: string): Buffer | null {
  const match = dataUrl.match(/^data:image\/png;base64,([A-Za-z0-9+/=\s]+)$/);
  if (!match) return null;
  const buf = Buffer.from(match[1].replace(/\s/g, ''), 'base64');
  // Validate PNG magic signature (89 50 4E 47 0D 0A 1A 0A)
  if (buf.length < 24 || buf.readUInt32BE(0) !== 0x89504e47) {
    return null;
  }
  // Cap upload size at 8MB
  if (buf.length > 8 * 1024 * 1024) {
    return null;
  }
  return buf;
}

/**
 * Stores the full stamp PNG and generates a crisp 240x320 thumbnail on the server.
 */
export async function saveStampWithThumbnail(
  roomId: string,
  authorId: string,
  dayIndex: number,
  pngBuffer: Buffer
): Promise<{ stampPath: string; thumbPath: string }> {
  const stampPath = `${roomId}/${authorId}/day-${dayIndex}.png`;
  const thumbPath = `${roomId}/${authorId}/day-${dayIndex}-thumb.png`;

  const thumbBuffer = await sharp(pngBuffer)
    .resize(360, 360, { fit: 'inside', withoutEnlargement: true })
    .png({ compressionLevel: 8 })
    .toBuffer();

  const supa = getSupabaseStoreIfEnabled();
  if (supa) {
    const client = supa.getClient();
    const { error: err1 } = await client.storage
      .from(BUCKET)
      .upload(stampPath, pngBuffer, { contentType: 'image/png', upsert: true });
    if (err1) throw new Error(`Failed to upload stamp: ${err1.message}`);

    const { error: err2 } = await client.storage
      .from(BUCKET)
      .upload(thumbPath, thumbBuffer, { contentType: 'image/png', upsert: true });
    if (err2) throw new Error(`Failed to upload thumbnail: ${err2.message}`);
  } else {
    const baseDir = getLocalStampsDir();
    const fullFile = path.join(baseDir, stampPath);
    const thumbFile = path.join(baseDir, thumbPath);
    fs.mkdirSync(path.dirname(fullFile), { recursive: true });
    fs.writeFileSync(fullFile, pngBuffer);
    fs.writeFileSync(thumbFile, thumbBuffer);
  }

  return { stampPath, thumbPath };
}

/**
 * Always returns a first-party HMAC-signed URL (/api/stamps/...) so browsers
 * (including users in Mainland China) never need direct access to *.supabase.co.
 */
export async function getSignedStampUrl(
  pathKey: string | null | undefined,
  roomId: string
): Promise<string | null> {
  if (!pathKey) return null;
  const expiresAt = Date.now() + 60 * 60 * 1000;
  const token = createStampSignToken(pathKey, roomId, expiresAt);
  return `/api/stamps/${pathKey}?token=${encodeURIComponent(token)}`;
}

export async function readStampFile(pathKey: string): Promise<Buffer | null> {
  const supa = getSupabaseStoreIfEnabled();
  if (supa) {
    const { data, error } = await supa.getClient().storage.from(BUCKET).download(pathKey);
    if (error || !data) return null;
    const arrayBuf = await data.arrayBuffer();
    return Buffer.from(arrayBuf);
  }
  return readLocalStampFile(pathKey);
}

export function readLocalStampFile(pathKey: string): Buffer | null {
  const baseDir = path.resolve(getLocalStampsDir());
  const resolved = path.resolve(baseDir, pathKey);
  if (!resolved.startsWith(baseDir + path.sep)) {
    return null;
  }
  if (!fs.existsSync(resolved)) return null;
  return fs.readFileSync(resolved);
}
