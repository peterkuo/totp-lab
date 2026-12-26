import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const TotpLab = require('../totp.js');
const { QrEncode } = require('../qr.js');

// Official RFC 6238 Appendix B test vectors (T0 = 0, X = 30, 8 digits).
const RFC6238_VECTORS = [
  [59, '94287082', '46119246', '90693936'],
  [1111111109, '07081804', '68084774', '25091201'],
  [1111111111, '14050471', '67062674', '99943326'],
  [1234567890, '89005924', '91819424', '93441116'],
  [2000000000, '69279037', '90698825', '38618901'],
  [20000000000, '65353130', '77737706', '47863826']
];

test('RFC 6238 Appendix B vectors match for SHA-1, SHA-256, and SHA-512', async () => {
  const algs = ['SHA-1', 'SHA-256', 'SHA-512'];
  for (let a = 0; a < algs.length; a++) {
    const alg = algs[a];
    const seedBytes = TotpLab.asciiToBytes(TotpLab.RFC6238_SEEDS[alg]);
    for (const row of RFC6238_VECTORS) {
      const timeSec = row[0];
      const expected = row[a + 1];
      const res = await TotpLab.computeTotp({
        secretBytes: seedBytes,
        algorithm: alg,
        digits: 8,
        period: 30,
        timestampMs: timeSec * 1000
      });
      assert.equal(res.code, expected, `${alg} @ t=${timeSec}`);
    }
  }
});

test('Base32 encode/decode round-trip and validation', () => {
  const sample = TotpLab.asciiToBytes('12345678901234567890');
  const encoded = TotpLab.encodeBase32(sample);
  assert.equal(encoded, 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ');

  const decoded = TotpLab.decodeBase32('gezd gnbv-gy3t qojq gezd gnbv gy3t qojq===');
  assert.equal(decoded.ok, true);
  assert.deepEqual(decoded.bytes, sample);

  const bad = TotpLab.decodeBase32('JBSWY3DP0189');
  assert.equal(bad.ok, false);
  assert.equal(bad.code, 'invalid_base32');
  assert.equal(bad.badChar, '0');

  assert.equal(TotpLab.decodeBase32('   ').code, 'empty');
  assert.equal(TotpLab.decodeBase32('A').code, 'too_short');
});

test('otpauth://totp/ URI parse, build round-trip, and error handling', () => {
  const uri = 'otpauth://totp/GitHub:alice%40example.com?secret=JBSWY3DPEHPK3PXP&issuer=GitHub&algorithm=SHA256&digits=8&period=60';
  const parsed = TotpLab.parseOtpInput(uri);
  assert.equal(parsed.ok, true);
  assert.equal(parsed.source, 'uri');
  assert.equal(parsed.issuer, 'GitHub');
  assert.equal(parsed.account, 'alice@example.com');
  assert.equal(parsed.algorithm, 'SHA-256');
  assert.equal(parsed.digits, 8);
  assert.equal(parsed.period, 60);

  const rebuilt = TotpLab.buildOtpAuthUri(parsed);
  const reparsed = TotpLab.parseOtpInput(rebuilt);
  assert.equal(reparsed.ok, true);
  assert.equal(reparsed.secret, parsed.secret);
  assert.equal(reparsed.algorithm, 'SHA-256');
  assert.equal(reparsed.digits, 8);
  assert.equal(reparsed.period, 60);
  assert.equal(reparsed.issuer, 'GitHub');
  assert.equal(reparsed.account, 'alice@example.com');

  assert.equal(TotpLab.parseOtpInput('otpauth://hotp/Test?secret=JBSWY3DPEHPK3PXP').code, 'unsupported_hotp');
  assert.equal(TotpLab.parseOtpInput('otpauth://totp/Test?secret=JBSWY3DPEHPK3PXP&algorithm=MD5').code, 'unsupported_alg');
  assert.equal(TotpLab.parseOtpInput('otpauth://totp/Test?secret=JBSWY3DPEHPK3PXP&digits=7').code, 'unsupported_digits');
  assert.equal(TotpLab.parseOtpInput('otpauth://totp/Test?secret=JBSWY3DPEHPK3PXP&period=5').code, 'invalid_period');
});

test('formatOtpCode, generateSecretBytes, zeroizeBytes, and offline QR encoding', () => {
  assert.equal(TotpLab.formatOtpCode('123456'), '123 456');
  assert.equal(TotpLab.formatOtpCode('12345678'), '1234 5678');

  const key = TotpLab.generateSecretBytes('SHA-1');
  assert.equal(key.length, 20);
  TotpLab.zeroizeBytes(key);
  assert.ok(key.every(b => b === 0));

  const uri = TotpLab.buildOtpAuthUri({
    secret: 'JBSWY3DPEHPK3PXP',
    issuer: 'OfflineLab',
    account: 'test@local',
    algorithm: 'SHA-1',
    digits: 6,
    period: 30
  });
  const matrix = QrEncode(uri, 'raw', { ecc: 'medium', border: 4 });
  assert.ok(Array.isArray(matrix) && matrix.length >= 29);
  assert.equal(matrix.length, matrix[0].length);
  assert.equal(matrix[0][0], false); // quiet zone border
});
