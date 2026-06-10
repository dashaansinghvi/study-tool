import 'server-only';
import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from 'node:crypto';
import { ServiceError } from './errors';

// AES-256-GCM at-rest encryption for third-party OAuth tokens.
//
// Storage shape: base64( version(1) || iv(12) || tag(16) || ciphertext ).
// Version byte = 0x01 — bumps allow rotating algorithms without losing old rows.
//
// INTEGRATION_ENCRYPTION_KEY must decode to exactly 32 bytes (256 bits). We
// accept base64, base64url, or hex; if the raw string is exactly 32 chars we
// accept it as utf8 too, but base64 is the recommended form (see .env.example
// for the one-liner generator).

const VERSION = 0x01;
const ALGO = 'aes-256-gcm';
const IV_LEN = 12;
const TAG_LEN = 16;

function decodeKey(raw: string): Buffer {
  const trimmed = raw.trim();
  if (!trimmed) {
    throw new ServiceError(
      'not_configured',
      'INTEGRATION_ENCRYPTION_KEY is not set.',
    );
  }

  // Try base64 / base64url first (most common form).
  try {
    const buf = Buffer.from(trimmed, 'base64');
    if (buf.length === 32) return buf;
  } catch {
    // fall through
  }

  // Try hex.
  if (/^[0-9a-fA-F]+$/.test(trimmed) && trimmed.length === 64) {
    return Buffer.from(trimmed, 'hex');
  }

  // Last resort: utf8 (only valid if literally 32 bytes long).
  const utf8 = Buffer.from(trimmed, 'utf8');
  if (utf8.length === 32) return utf8;

  throw new ServiceError(
    'not_configured',
    'INTEGRATION_ENCRYPTION_KEY must decode to 32 bytes (use base64, base64url, hex, or a 32-byte utf8 string).',
  );
}

function loadKey(): Buffer {
  const raw = process.env.INTEGRATION_ENCRYPTION_KEY;
  if (!raw) {
    throw new ServiceError(
      'not_configured',
      'INTEGRATION_ENCRYPTION_KEY is not set.',
    );
  }
  return decodeKey(raw);
}

export function encryptSecret(plaintext: string): string {
  if (typeof plaintext !== 'string' || plaintext.length === 0) {
    throw new ServiceError('bad_request', 'encryptSecret: plaintext must be a non-empty string.');
  }
  const key = loadKey();
  const iv = randomBytes(IV_LEN);
  const cipher = createCipheriv(ALGO, key, iv);
  const enc = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  const out = Buffer.concat([Buffer.from([VERSION]), iv, tag, enc]);
  return out.toString('base64');
}

export function decryptSecret(ciphertext: string): string {
  if (typeof ciphertext !== 'string' || ciphertext.length === 0) {
    throw new ServiceError('bad_request', 'decryptSecret: ciphertext must be a non-empty string.');
  }
  const key = loadKey();
  let buf: Buffer;
  try {
    buf = Buffer.from(ciphertext, 'base64');
  } catch {
    throw new ServiceError('bad_request', 'decryptSecret: ciphertext is not valid base64.');
  }
  if (buf.length < 1 + IV_LEN + TAG_LEN + 1) {
    throw new ServiceError('bad_request', 'decryptSecret: ciphertext is too short.');
  }
  const version = buf[0];
  if (version !== VERSION) {
    throw new ServiceError(
      'bad_request',
      `decryptSecret: unknown ciphertext version ${version}.`,
    );
  }
  const iv = buf.subarray(1, 1 + IV_LEN);
  const tag = buf.subarray(1 + IV_LEN, 1 + IV_LEN + TAG_LEN);
  const enc = buf.subarray(1 + IV_LEN + TAG_LEN);
  const decipher = createDecipheriv(ALGO, key, iv);
  decipher.setAuthTag(tag);
  try {
    const dec = Buffer.concat([decipher.update(enc), decipher.final()]);
    return dec.toString('utf8');
  } catch {
    // Wrong key / tampered ciphertext. Never echo back internal detail.
    throw new ServiceError(
      'bad_request',
      'decryptSecret: ciphertext failed integrity check (wrong key?).',
    );
  }
}

// Cheap fingerprint of the configured key — handy for debug logging when we
// suspect rows were encrypted under a previous key. Never logs the key itself.
export function keyFingerprint(): string {
  try {
    const key = loadKey();
    return createHash('sha256').update(key).digest('hex').slice(0, 12);
  } catch {
    return 'unset';
  }
}

export function isEncryptionConfigured(): boolean {
  try {
    loadKey();
    return true;
  } catch {
    return false;
  }
}
