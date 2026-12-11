import 'server-only';
import crypto from 'crypto';
import { getSecretWordSalt } from './config';
import { normalizeSecretWord } from './rules';

export function hashSecretWord(raw: string, salt = getSecretWordSalt()): string {
  const normalized = normalizeSecretWord(raw);
  return crypto
    .createHash('sha256')
    .update(`${salt}:${normalized}`)
    .digest('hex');
}

export function verifySecretWord(
  guess: string,
  expectedHash: string,
  salt = getSecretWordSalt()
): boolean {
  const guessHash = hashSecretWord(guess, salt);
  const a = Buffer.from(guessHash, 'hex');
  const b = Buffer.from(expectedHash, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function generateRoomCode(): string {
  const alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(6);
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += alphabet[bytes[i] % alphabet.length];
  }
  return code;
}
