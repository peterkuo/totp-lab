'use strict';

// Pure local RFC 6238 (TOTP) / RFC 4226 (HOTP) / RFC 4648 (Base32) helpers.
// Zero network access, zero external dependencies, zero storage side effects.
(function (global) {
  const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const BASE32_MAP = Object.create(null);
  for (let i = 0; i < BASE32_ALPHABET.length; i++) BASE32_MAP[BASE32_ALPHABET[i]] = i;

  const ALGORITHMS = Object.freeze({
    'SHA-1': { label: 'SHA-1', uri: 'SHA1', byteLength: 20 },
    'SHA-256': { label: 'SHA-256', uri: 'SHA256', byteLength: 32 },
    'SHA-512': { label: 'SHA-512', uri: 'SHA512', byteLength: 64 }
  });

  // Official RFC 6238 Appendix B test seed strings (ASCII bytes).
  const RFC6238_SEEDS = Object.freeze({
    'SHA-1': '12345678901234567890',
    'SHA-256': '12345678901234567890123456789012',
    'SHA-512': '1234567890123456789012345678901234567890123456789012345678901234'
  });

  function normalizeAlgorithm(value) {
    if (!value) return 'SHA-1';
    const clean = String(value).trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (clean === 'SHA1') return 'SHA-1';
    if (clean === 'SHA256') return 'SHA-256';
    if (clean === 'SHA512') return 'SHA-512';
    return null;
  }

  function asciiToBytes(text) {
    const out = new Uint8Array(text.length);
    for (let i = 0; i < text.length; i++) out[i] = text.charCodeAt(i) & 0xff;
    return out;
  }

  function zeroizeBytes(bytes) {
    if (bytes && typeof bytes.fill === 'function') bytes.fill(0);
  }

  function encodeBase32(bytes) {
    if (!bytes || !bytes.length) return '';
    let bits = 0;
    let value = 0;
    let out = '';
    for (let i = 0; i < bytes.length; i++) {
      value = (value << 8) | bytes[i];
      bits += 8;
      while (bits >= 5) {
        bits -= 5;
        out += BASE32_ALPHABET[(value >>> bits) & 31];
      }
    }
    if (bits > 0) {
      out += BASE32_ALPHABET[(value << (5 - bits)) & 31];
    }
    return out;
  }

  function decodeBase32(raw) {
    const stripped = String(raw ?? '')
      .replace(/[\s-]+/g, '')
      .toUpperCase()
      .replace(/=+$/, '');
    if (!stripped) return { ok: false, code: 'empty' };

    for (let i = 0; i < stripped.length; i++) {
      const ch = stripped[i];
      if (BASE32_MAP[ch] === undefined) {
        return { ok: false, code: 'invalid_base32', badChar: ch };
      }
    }

    const bytes = new Uint8Array(Math.floor((stripped.length * 5) / 8));
    if (!bytes.length) return { ok: false, code: 'too_short' };

    let bits = 0;
    let value = 0;
    let offset = 0;
    for (let i = 0; i < stripped.length; i++) {
      value = (value << 5) | BASE32_MAP[stripped[i]];
      bits += 5;
      if (bits >= 8) {
        bits -= 8;
        bytes[offset++] = (value >>> bits) & 0xff;
      }
    }
    return {
      ok: true,
      normalized: stripped,
      bytes: bytes.subarray(0, offset)
    };
  }

  function groupSecret(secret) {
    return String(secret || '').replace(/(.{4})(?=.)/g, '$1 ');
  }

  function parseOtpInput(raw) {
    const trimmed = String(raw ?? '').trim();
    if (!trimmed) return { ok: false, code: 'empty' };

    if (/^otpauth:\/\//i.test(trimmed)) {
      let url;
      try {
        url = new URL(trimmed);
      } catch {
        return { ok: false, code: 'invalid_uri' };
      }
      const kind = (url.hostname || url.host || '').toLowerCase();
      if (kind === 'hotp') return { ok: false, code: 'unsupported_hotp' };
      if (kind !== 'totp') return { ok: false, code: 'unsupported_uri' };

      const rawLabel = url.pathname.replace(/^\/+/, '');
      let label = rawLabel;
      try { label = decodeURIComponent(rawLabel); } catch { /* keep raw label */ }

      let labelIssuer = '';
      let account = label.trim();
      const colon = label.indexOf(':');
      if (colon !== -1) {
        labelIssuer = label.slice(0, colon).trim();
        account = label.slice(colon + 1).trim();
      }

      const secretParam = url.searchParams.get('secret') || '';
      const decoded = decodeBase32(secretParam);
      if (!decoded.ok) return decoded;

      const algParam = url.searchParams.get('algorithm');
      const algorithm = normalizeAlgorithm(algParam);
      if (!algorithm) {
        return { ok: false, code: 'unsupported_alg', detail: String(algParam || '') };
      }

      const digitsParam = url.searchParams.get('digits');
      let digits = 6;
      if (digitsParam !== null && digitsParam.trim() !== '') {
        const parsedDigits = Number(digitsParam);
        if (parsedDigits !== 6 && parsedDigits !== 8) {
          return { ok: false, code: 'unsupported_digits', detail: digitsParam };
        }
        digits = parsedDigits;
      }

      const periodParam = url.searchParams.get('period');
      let period = 30;
      if (periodParam !== null && periodParam.trim() !== '') {
        const parsedPeriod = Number(periodParam);
        if (!Number.isInteger(parsedPeriod) || parsedPeriod < 10 || parsedPeriod > 300) {
          return { ok: false, code: 'invalid_period', detail: periodParam };
        }
        period = parsedPeriod;
      }

      const issuer = (url.searchParams.get('issuer') || labelIssuer || '').trim();
      return {
        ok: true,
        source: 'uri',
        secret: decoded.normalized,
        bytes: decoded.bytes,
        issuer,
        account,
        algorithm,
        digits,
        period
      };
    }

    const decoded = decodeBase32(trimmed);
    if (!decoded.ok) return decoded;
    return {
      ok: true,
      source: 'secret',
      secret: decoded.normalized,
      bytes: decoded.bytes
    };
  }

  function buildOtpAuthUri(config) {
    const secret = String(config?.secret || '').replace(/[\s-]+/g, '').toUpperCase().replace(/=+$/, '');
    if (!secret) return '';
    const issuer = String(config?.issuer || '').trim();
    const account = String(config?.account || '').trim() || 'demo@local';
    const algorithm = normalizeAlgorithm(config?.algorithm) || 'SHA-1';
    const digits = config?.digits === 8 ? 8 : 6;
    const rawPeriod = Number(config?.period);
    const period = Number.isInteger(rawPeriod) && rawPeriod >= 10 && rawPeriod <= 300 ? rawPeriod : 30;

    const label = issuer
      ? encodeURIComponent(issuer) + ':' + encodeURIComponent(account)
      : encodeURIComponent(account);
    const params = new URLSearchParams();
    params.set('secret', secret);
    if (issuer) params.set('issuer', issuer);
    params.set('algorithm', ALGORITHMS[algorithm].uri);
    params.set('digits', String(digits));
    params.set('period', String(period));
    return 'otpauth://totp/' + label + '?' + params.toString();
  }

  function generateSecretBytes(algorithm = 'SHA-1') {
    const meta = ALGORITHMS[normalizeAlgorithm(algorithm) || 'SHA-1'];
    const cryptoApi = global.crypto;
    if (!cryptoApi || typeof cryptoApi.getRandomValues !== 'function') {
      throw Error('crypto.getRandomValues unavailable');
    }
    const bytes = new Uint8Array(meta.byteLength);
    cryptoApi.getRandomValues(bytes);
    return bytes;
  }

  function counterToBytes(counter) {
    const buf = new ArrayBuffer(8);
    const view = new DataView(buf);
    const safe = BigInt(counter);
    view.setBigUint64(0, safe < 0n ? 0n : safe, false);
    return new Uint8Array(buf);
  }

  async function computeTotpAtCounter(secretBytes, counter, algorithm = 'SHA-1', digits = 6) {
    const subtle = global.crypto && global.crypto.subtle;
    if (!subtle || typeof subtle.importKey !== 'function' || typeof subtle.sign !== 'function') {
      const err = Error('Web Crypto API unavailable');
      err.code = 'crypto_unavailable';
      throw err;
    }
    const alg = normalizeAlgorithm(algorithm) || 'SHA-1';
    const digitCount = digits === 8 ? 8 : 6;
    const key = await subtle.importKey(
      'raw',
      secretBytes,
      { name: 'HMAC', hash: { name: alg } },
      false,
      ['sign']
    );
    const hmacBuf = await subtle.sign('HMAC', key, counterToBytes(counter));
    const hmac = new Uint8Array(hmacBuf);
    const offset = hmac[hmac.length - 1] & 0x0f;
    const binary =
      ((hmac[offset] & 0x7f) << 24) |
      ((hmac[offset + 1] & 0xff) << 16) |
      ((hmac[offset + 2] & 0xff) << 8) |
      (hmac[offset + 3] & 0xff);
    const mod = digitCount === 8 ? 100000000 : 1000000;
    return String(binary % mod).padStart(digitCount, '0');
  }

  async function computeTotp(options) {
    const period = Number.isInteger(options.period) && options.period >= 10 && options.period <= 300
      ? options.period : 30;
    const nowSec = Math.floor((options.timestampMs ?? Date.now()) / 1000) + (options.offsetSeconds || 0);
    const counter = Math.floor(nowSec / period);
    const remaining = period - ((nowSec % period) + period) % period;
    const code = await computeTotpAtCounter(options.secretBytes, counter, options.algorithm, options.digits);
    return { code, counter, remaining, period };
  }

  function formatOtpCode(code) {
    const text = String(code || '');
    if (text.length === 6) return text.slice(0, 3) + ' ' + text.slice(3);
    if (text.length === 8) return text.slice(0, 4) + ' ' + text.slice(4);
    return text;
  }

  function getRfcVectorSecret(algorithm = 'SHA-1') {
    const alg = normalizeAlgorithm(algorithm) || 'SHA-1';
    return encodeBase32(asciiToBytes(RFC6238_SEEDS[alg]));
  }

  const api = {
    ALGORITHMS,
    RFC6238_SEEDS,
    normalizeAlgorithm,
    asciiToBytes,
    zeroizeBytes,
    encodeBase32,
    decodeBase32,
    groupSecret,
    parseOtpInput,
    buildOtpAuthUri,
    generateSecretBytes,
    counterToBytes,
    computeTotpAtCounter,
    computeTotp,
    formatOtpCode,
    getRfcVectorSecret
  };

  global.TotpLab = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
