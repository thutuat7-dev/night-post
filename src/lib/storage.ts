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
  const match = dataUrl.match(/^data:image\/(png|webp|jpeg|jpg);base64,([A-Za-z0-9+/=\s]+)$/);
  if (!match) return null;
  const buf = Buffer.from(match[2].replace(/\s/g, ''), 'base64');
  if (buf.length < 24) return null;
  // Validate PNG (89 50 4E 47), RIFF/WEBP (52 49 46 46), or JPEG (FF D8 FF)
  const magic = buf.readUInt32BE(0);
  const isPng = magic === 0x89504e47;
  const isWebp = magic === 0x52494646;
  const isJpeg = (magic >>> 8) === 0xffd8ff;
  if (!isPng && !isWebp && !isJpeg) {
    return null;
  }
  // Cap raw upload size at 8MB
  if (buf.length > 8 * 1024 * 1024) {
    return null;
  }
  return buf;
}

/**
 * Compresses any photo booth frame or strip into lightweight WebP inside private Storage.
 */
export async function savePhotoboothWebp(
  roomId: string,
  subPath: string,
  rawBuffer: Buffer,
  maxW = 900,
  maxH = 1800,
  quality = 82
): Promise<string> {
  const storagePath = `${roomId}/photobooth/${subPath}.webp`;
  const webpBuf = await sharp(rawBuffer)
    .resize(maxW, maxH, { fit: 'inside', withoutEnlargement: true })
    .webp({ quality, effort: 4 })
    .toBuffer();

  const supa = getSupabaseStoreIfEnabled();
  if (supa) {
    const { error } = await supa
      .getClient()
      .storage.from(BUCKET)
      .upload(storagePath, webpBuf, { contentType: 'image/webp', upsert: true });
    if (error) throw new Error(`Failed to upload photobooth image: ${error.message}`);
  } else {
    const baseDir = getLocalStampsDir();
    const fullFile = path.join(baseDir, storagePath);
    fs.mkdirSync(path.dirname(fullFile), { recursive: true });
    fs.writeFileSync(fullFile, webpBuf);
  }

  return storagePath;
}

/**
 * Compresses the uploaded stamp into lightweight WebP (~25-35KB full, ~8-12KB thumb)
 * so Supabase Free 1GB storage comfortably supports thousands of users at $0/month.
 */
export async function saveStampWithThumbnail(
  roomId: string,
  authorId: string,
  dayIndex: number,
  rawBuffer: Buffer
): Promise<{ stampPath: string; thumbPath: string }> {
  const stampPath = `${roomId}/${authorId}/day-${dayIndex}.webp`;
  const thumbPath = `${roomId}/${authorId}/day-${dayIndex}-thumb.webp`;

  const [fullWebp, thumbWebp] = await Promise.all([
    sharp(rawBuffer)
      .resize(720, 960, { fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 82, effort: 4 })
      .toBuffer(),
    sharp(rawBuffer)
      .resize(300, 400, { fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 74, effort: 4 })
      .toBuffer(),
  ]);

  const supa = getSupabaseStoreIfEnabled();
  if (supa) {
    const client = supa.getClient();
    const { error: err1 } = await client.storage
      .from(BUCKET)
      .upload(stampPath, fullWebp, { contentType: 'image/webp', upsert: true });
    if (err1) throw new Error(`Failed to upload stamp: ${err1.message}`);

    const { error: err2 } = await client.storage
      .from(BUCKET)
      .upload(thumbPath, thumbWebp, { contentType: 'image/webp', upsert: true });
    if (err2) throw new Error(`Failed to upload thumbnail: ${err2.message}`);
  } else {
    const baseDir = getLocalStampsDir();
    const fullFile = path.join(baseDir, stampPath);
    const thumbFile = path.join(baseDir, thumbPath);
    fs.mkdirSync(path.dirname(fullFile), { recursive: true });
    fs.writeFileSync(fullFile, fullWebp);
    fs.writeFileSync(thumbFile, thumbWebp);
  }

  return { stampPath, thumbPath };
}

/**
 * Generates a charming hand-illustrated SVG stamp rendered to PNG buffer for Demo Tour rooms.
 */
export async function generateDemoStampBuffer(
  dayIndex: number,
  bgHex: string,
  motif: 'snowman' | 'cocoa' | 'tree' | 'star' | 'mitten'
): Promise<Buffer> {
  const motifSvg =
    motif === 'snowman'
      ? `<circle cx="150" cy="240" r="56" fill="#FDFBF4" stroke="#2B2622" stroke-width="5"/>
         <circle cx="150" cy="158" r="38" fill="#FDFBF4" stroke="#2B2622" stroke-width="5"/>
         <rect x="122" y="102" width="56" height="22" rx="4" fill="#2B2622"/>
         <line x1="110" y1="124" x2="190" y2="124" stroke="#2B2622" stroke-width="6" stroke-linecap="round"/>
         <circle cx="138" cy="152" r="4" fill="#2B2622"/><circle cx="162" cy="152" r="4" fill="#2B2622"/>
         <polygon points="150,160 176,166 150,172" fill="#D97336"/>
         <path d="M118 190 Q150 206 182 190" fill="none" stroke="#B8352E" stroke-width="10" stroke-linecap="round"/>`
      : motif === 'cocoa'
        ? `<rect x="92" y="168" width="110" height="106" rx="16" fill="#B8352E" stroke="#2B2622" stroke-width="5"/>
           <path d="M202 190 Q242 190 242 222 Q242 254 202 254" fill="none" stroke="#2B2622" stroke-width="8"/>
           <ellipse cx="147" cy="168" rx="55" ry="14" fill="#6D4329" stroke="#2B2622" stroke-width="4"/>
           <circle cx="132" cy="164" r="10" fill="#FDFBF4"/><circle cx="158" cy="168" r="9" fill="#FDFBF4"/>
           <path d="M126 138 Q118 118 130 100 M162 136 Q154 116 166 96" fill="none" stroke="#FDFBF4" stroke-width="5" stroke-linecap="round"/>`
        : motif === 'tree'
          ? `<polygon points="150,92 84,218 216,218" fill="#2F5D46" stroke="#2B2622" stroke-width="5"/>
             <polygon points="150,148 70,266 230,266" fill="#254C39" stroke="#2B2622" stroke-width="5"/>
             <rect x="134" y="266" width="32" height="32" fill="#8A5A3B" stroke="#2B2622" stroke-width="4"/>
             <circle cx="150" cy="84" r="14" fill="#E8B64A" stroke="#2B2622" stroke-width="4"/>
             <circle cx="132" cy="176" r="8" fill="#B8352E"/><circle cx="172" cy="210" r="8" fill="#E8B64A"/><circle cx="122" cy="236" r="8" fill="#B8352E"/>`
          : motif === 'star'
            ? `<polygon points="150,96 170,158 236,158 182,196 202,258 150,220 98,258 118,196 64,158 130,158" fill="#E8B64A" stroke="#2B2622" stroke-width="6" stroke-linejoin="round"/>`
            : `<rect x="104" y="130" width="92" height="128" rx="44" fill="#B8352E" stroke="#2B2622" stroke-width="5"/>
               <rect x="174" y="182" width="44" height="36" rx="18" fill="#B8352E" stroke="#2B2622" stroke-width="5"/>
               <rect x="96" y="246" width="108" height="32" rx="10" fill="#FDFBF4" stroke="#2B2622" stroke-width="5"/>`;

  const dayDots = Array.from({ length: Math.min(dayIndex, 5) }, (_, idx) => {
    const cx = 150 + (idx - (Math.min(dayIndex, 5) - 1) / 2) * 18;
    return `<circle cx="${cx}" cy="368" r="5" fill="#8E1F24"/>`;
  }).join('');

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="400" viewBox="0 0 300 400">
    <rect x="8" y="8" width="284" height="384" rx="14" fill="#F3EBD8" stroke="#2B2622" stroke-width="4" stroke-dasharray="10 6"/>
    <rect x="24" y="24" width="252" height="320" rx="8" fill="${bgHex}" stroke="#2B2622" stroke-width="3"/>
    ${motifSvg}
    <circle cx="238" cy="60" r="24" fill="none" stroke="#8E1F24" stroke-width="2.5" stroke-dasharray="5 3" opacity="0.65"/>
    <circle cx="238" cy="60" r="15" fill="none" stroke="#8E1F24" stroke-width="1.8" opacity="0.55"/>
    <line x1="210" y1="60" x2="266" y2="60" stroke="#8E1F24" stroke-width="1.6" opacity="0.55"/>
    ${dayDots}
  </svg>`;

  return sharp(Buffer.from(svg)).png().toBuffer();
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
