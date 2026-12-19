import test from 'node:test';
import assert from 'node:assert/strict';
import {
  encryptLetterEnvelope,
  decryptLetterEnvelope,
  assessPasswordStrength,
  generateLetterId,
  bytesToBase64,
  base64ToBytes,
} from '../src/core/crypto.js';

// Use a modest iteration count in unit tests to keep the suite fast while exercising the full Web Crypto path
const TEST_ITERATIONS = 100_000;

test('base64 helpers round-trip binary data safely (including large arrays)', () => {
  const sample = new Uint8Array(70_000);
  for (let i = 0; i < sample.length; i += 1) {
    sample[i] = i % 256;
  }
  const encoded = bytesToBase64(sample);
  const decoded = base64ToBytes(encoded);
  assert.deepEqual(decoded, sample);
});

test('encrypt and decrypt letter round-trip preserves Unicode (Turkish) content', async () => {
  const id = generateLetterId();
  const unlockAt = '2027-06-15T00:00:00.000Z';
  const password = 'correct-horse-battery-staple!';
  const letter = {
    mode: 'other',
    recipientName: 'Çağrı Şahin',
    senderName: 'İpek Güneş',
    text: 'Sevgili Gelecek,\n\nIşıklar içinde uyan; öğütlerini unutma. ğüşiöç İĞÜŞÖÇ',
    writtenAt: '2026-12-20T00:00:00.000Z',
  };

  const envelope = await encryptLetterEnvelope({
    id,
    unlockAt,
    password,
    letter,
    iterations: TEST_ITERATIONS,
  });

  // Plaintext must never appear in ciphertext envelope
  const rawEnvelope = JSON.stringify(envelope);
  assert.equal(rawEnvelope.includes('Sevgili Gelecek'), false);
  assert.equal(rawEnvelope.includes(password), false);
  assert.equal(envelope.version, 1);
  assert.equal(envelope.attachment, null);

  const decrypted = await decryptLetterEnvelope({ id, unlockAt, password, envelope });
  assert.deepEqual(decrypted.letter, letter);
  assert.equal(decrypted.attachment, null);
});

test('encrypt and decrypt letter with binary photo attachment uses distinct IVs', async () => {
  const id = generateLetterId();
  const unlockAt = '2028-01-01T00:00:00.000Z';
  const password = 'photo-secret-password-99';
  const photoBytes = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 1, 2, 3, 4, 5, 250, 251]);

  const envelope = await encryptLetterEnvelope({
    id,
    unlockAt,
    password,
    letter: { text: 'With photo', mode: 'self', recipientName: '', senderName: '' },
    attachment: { bytes: photoBytes, mimeType: 'image/png' },
    iterations: TEST_ITERATIONS,
  });

  assert.ok(envelope.attachment);
  assert.notEqual(envelope.letter.iv, envelope.attachment.iv);

  const decrypted = await decryptLetterEnvelope({ id, unlockAt, password, envelope });
  assert.equal(decrypted.letter.text, 'With photo');
  assert.equal(decrypted.attachment.mimeType, 'image/png');
  assert.deepEqual(decrypted.attachment.bytes, photoBytes);
});

test('decrypt fails with wrong password', async () => {
  const id = generateLetterId();
  const unlockAt = '2027-03-01T00:00:00.000Z';
  const envelope = await encryptLetterEnvelope({
    id,
    unlockAt,
    password: 'right-password-123',
    letter: { text: 'Hidden message' },
    iterations: TEST_ITERATIONS,
  });

  await assert.rejects(
    () => decryptLetterEnvelope({ id, unlockAt, password: 'wrong-password-123', envelope }),
    /DECRYPTION_FAILED/,
  );
});

test('AAD tampering protection rejects altered unlockAt or id', async () => {
  const id = generateLetterId();
  const unlockAt = '2027-09-01T00:00:00.000Z';
  const password = 'tamper-check-password';
  const envelope = await encryptLetterEnvelope({
    id,
    unlockAt,
    password,
    letter: { text: 'Do not tamper with my date' },
    iterations: TEST_ITERATIONS,
  });

  await assert.rejects(
    () => decryptLetterEnvelope({ id, unlockAt: '2026-12-21T00:00:00.000Z', password, envelope }),
    /DECRYPTION_FAILED/,
  );

  await assert.rejects(
    () => decryptLetterEnvelope({ id: generateLetterId(), unlockAt, password, envelope }),
    /DECRYPTION_FAILED/,
  );
});

test('repeated encryptions produce unique salts and IVs', async () => {
  const id = generateLetterId();
  const unlockAt = '2027-05-05T00:00:00.000Z';
  const password = 'same-password-123';
  const letter = { text: 'Identical text' };

  const a = await encryptLetterEnvelope({ id, unlockAt, password, letter, iterations: TEST_ITERATIONS });
  const b = await encryptLetterEnvelope({ id, unlockAt, password, letter, iterations: TEST_ITERATIONS });

  assert.notEqual(a.kdf.salt, b.kdf.salt);
  assert.notEqual(a.letter.iv, b.letter.iv);
  assert.notEqual(a.letter.ciphertext, b.letter.ciphertext);
});

test('assessPasswordStrength classifies weak, medium, and strong passwords', () => {
  assert.equal(assessPasswordStrength('short'), 'weak');
  assert.equal(assessPasswordStrength('1234567'), 'weak');
  assert.equal(assessPasswordStrength('simpleword'), 'weak');
  assert.equal(assessPasswordStrength('Simpleword9'), 'medium');
  assert.equal(assessPasswordStrength('MyWarmLetter#2027'), 'strong');
});
