/**
 * Client-side end-to-end encryption using Web Crypto API.
 * PBKDF2 (SHA-256) + AES-GCM (256-bit) with unique 96-bit IVs and AAD binding.
 *
 * Works identically in browsers and Node.js 20+.
 */

export const ENCRYPTION_VERSION = 1;
export const DEFAULT_PBKDF2_ITERATIONS = 600_000;
const SALT_BYTES = 16;
const IV_BYTES = 12;
const KEY_LENGTH_BITS = 256;

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

function getCrypto() {
  const c = globalThis.crypto;
  if (!c || !c.subtle) {
    throw new Error('WEB_CRYPTO_UNAVAILABLE');
  }
  return c;
}

/**
 * Chunk-safe Uint8Array -> base64 conversion (avoids call-stack overflow on photos).
 * @param {Uint8Array} bytes
 * @returns {string}
 */
export function bytesToBase64(bytes) {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

/**
 * Base64 -> Uint8Array conversion.
 * @param {string} base64
 * @returns {Uint8Array}
 */
export function base64ToBytes(base64) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Build deterministic Additional Authenticated Data (AAD) binding ciphertext
 * to the letter id, unlockAt timestamp, and payload kind.
 */
export function buildAAD({ id, unlockAt, kind }) {
  return textEncoder.encode(
    JSON.stringify({ v: ENCRYPTION_VERSION, id, unlockAt, kind }),
  );
}

/**
 * Derive a non-exportable AES-GCM 256-bit key from password + salt.
 */
export async function deriveKey(password, saltBytes, iterations = DEFAULT_PBKDF2_ITERATIONS) {
  if (typeof password !== 'string' || password.length === 0) {
    throw new Error('PASSWORD_REQUIRED');
  }
  const subtle = getCrypto().subtle;
  const keyMaterial = await subtle.importKey(
    'raw',
    textEncoder.encode(password),
    'PBKDF2',
    false,
    ['deriveKey'],
  );

  return subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: saltBytes,
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    {
      name: 'AES-GCM',
      length: KEY_LENGTH_BITS,
    },
    false,
    ['encrypt', 'decrypt'],
  );
}

/**
 * Encrypt a plaintext payload (string or Uint8Array) with a derived key and fresh IV.
 */
async function encryptPart(key, dataBytes, aadBytes) {
  const c = getCrypto();
  const iv = c.getRandomValues(new Uint8Array(IV_BYTES));
  const cipherBuffer = await c.subtle.encrypt(
    {
      name: 'AES-GCM',
      iv,
      additionalData: aadBytes,
    },
    key,
    dataBytes,
  );
  return {
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(new Uint8Array(cipherBuffer)),
  };
}

/**
 * Decrypt a single encrypted part using the derived key and expected AAD.
 */
async function decryptPart(key, part, aadBytes) {
  const subtle = getCrypto().subtle;
  const iv = base64ToBytes(part.iv);
  const ciphertext = base64ToBytes(part.ciphertext);
  const plainBuffer = await subtle.decrypt(
    {
      name: 'AES-GCM',
      iv,
      additionalData: aadBytes,
    },
    key,
    ciphertext,
  );
  return new Uint8Array(plainBuffer);
}

/**
 * Encrypt a full letter envelope (body + optional recipient/sender metadata + optional photo).
 *
 * @param {Object} params
 * @param {string} params.id - Client-generated UUID for the letter (used in AAD)
 * @param {string} params.unlockAt - Canonical UTC ISO-8601 opening timestamp (used in AAD)
 * @param {string} params.password - User password (never leaves the browser)
 * @param {Object} params.letter - Plaintext letter content ({ text, recipientName, senderName, mode, writtenAt })
 * @param {Object|null} [params.attachment] - Optional compressed image ({ bytes: Uint8Array, mimeType: string, name?: string })
 * @param {number} [params.iterations] - Optional PBKDF2 iteration count override (defaults to 600,000)
 */
export async function encryptLetterEnvelope({
  id,
  unlockAt,
  password,
  letter,
  attachment = null,
  iterations = DEFAULT_PBKDF2_ITERATIONS,
}) {
  if (!id || !unlockAt) {
    throw new Error('LETTER_METADATA_REQUIRED');
  }
  const c = getCrypto();
  const salt = c.getRandomValues(new Uint8Array(SALT_BYTES));
  const key = await deriveKey(password, salt, iterations);

  const letterBytes = textEncoder.encode(JSON.stringify(letter));
  const letterPart = await encryptPart(
    key,
    letterBytes,
    buildAAD({ id, unlockAt, kind: 'letter' }),
  );

  let attachmentPart = null;
  if (attachment && attachment.bytes && attachment.bytes.length > 0) {
    const encryptedAttachment = await encryptPart(
      key,
      attachment.bytes,
      buildAAD({ id, unlockAt, kind: 'attachment' }),
    );
    attachmentPart = {
      ...encryptedAttachment,
      mimeType: attachment.mimeType || 'image/webp',
      size: attachment.bytes.length,
    };
  }

  return {
    version: ENCRYPTION_VERSION,
    kdf: {
      name: 'PBKDF2',
      hash: 'SHA-256',
      iterations,
      salt: bytesToBase64(salt),
    },
    letter: letterPart,
    attachment: attachmentPart,
  };
}

/**
 * Decrypt a full letter envelope using the user's password.
 * Throws Error('DECRYPTION_FAILED') if password is wrong or AAD/ciphertext was tampered with.
 */
export async function decryptLetterEnvelope({ id, unlockAt, password, envelope }) {
  if (!envelope || envelope.version !== ENCRYPTION_VERSION || !envelope.kdf || !envelope.letter) {
    throw new Error('INVALID_ENVELOPE');
  }

  const saltBytes = base64ToBytes(envelope.kdf.salt);
  const key = await deriveKey(password, saltBytes, envelope.kdf.iterations);

  let letterBytes;
  try {
    letterBytes = await decryptPart(
      key,
      envelope.letter,
      buildAAD({ id, unlockAt, kind: 'letter' }),
    );
  } catch {
    throw new Error('DECRYPTION_FAILED');
  }

  const letter = JSON.parse(textDecoder.decode(letterBytes));

  let attachment = null;
  if (envelope.attachment) {
    try {
      const attBytes = await decryptPart(
        key,
        envelope.attachment,
        buildAAD({ id, unlockAt, kind: 'attachment' }),
      );
      attachment = {
        bytes: attBytes,
        mimeType: envelope.attachment.mimeType || 'image/webp',
        size: attBytes.length,
      };
    } catch {
      throw new Error('DECRYPTION_FAILED');
    }
  }

  return { letter, attachment };
}

/**
 * Evaluate password strength heuristically (returns 'weak' | 'medium' | 'strong').
 */
export function assessPasswordStrength(password) {
  if (!password || password.length < 8) return 'weak';
  let score = 0;
  if (password.length >= 10) score += 1;
  if (password.length >= 14) score += 1;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 1;
  if (/[^a-zA-Z0-9]/.test(password)) score += 1;
  if (score >= 4) return 'strong';
  if (score >= 2) return 'medium';
  return 'weak';
}

/**
 * Generate a random UUID v4 identifier for a new letter.
 */
export function generateLetterId() {
  return getCrypto().randomUUID();
}
