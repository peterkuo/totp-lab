'use strict';

const el = id => document.getElementById(id);
const storageKey = 'totp-lab.language';
const language = el('language');
const dialog = document.querySelector('dialog');
const toast = el('toast');
const RING_CIRCUMFERENCE = 2 * Math.PI * 26;
const RELEASE_LABEL = RELEASE + ' · Beta';

let toastTimer = 0;
function showToast(message, durationMs = 1800) {
  if (!toast) return;
  clearTimeout(toastTimer);
  toast.textContent = String(message ?? '');
  if (typeof toast.showPopover === 'function') {
    try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
    try { toast.showPopover(); } catch {}
  }
  toast.classList.add('show');
  toastTimer = setTimeout(() => {
    toast.classList.remove('show');
    if (typeof toast.hidePopover === 'function') {
      try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
    }
  }, durationMs);
}

// Language setup (template convention: only language preference is stored locally)
let choice = matchLanguage(new URLSearchParams(location.search).get('lang'));
try { choice ||= matchLanguage(localStorage.getItem(storageKey)); } catch {}

el('version').textContent = RELEASE_LABEL;
const activeVersionEl = el('activeVersion');
if (activeVersionEl) activeVersionEl.textContent = RELEASE_LABEL;

language.add(new Option('', 'auto'));
for (const [code, text] of Object.entries(messages)) language.add(new Option(text.name, code));

function currentLang() {
  return choice || detectLanguage(navigator.languages, navigator.language);
}

function t(key, vars) {
  const dict = messages[currentLang()] || messages.en;
  let str = dict[key] ?? messages.en[key] ?? key;
  if (vars) {
    for (const [k, v] of Object.entries(vars)) str = str.replaceAll('{' + k + '}', String(v));
  }
  return str;
}

// Ephemeral in-memory state (never written to browser storage, URL, or analytics)
const state = {
  secretBase32: '',
  secretBytes: null,
  issuer: '',
  account: '',
  algorithm: 'SHA-1',
  digits: 6,
  period: 30,
  offsetSeconds: 0,
  kind: '', // 'secret' | 'uri' | 'test' | 'vector' | ''
  currentCode: '',
  nextCode: '',
  secretVisible: false,
  qrOpen: false,
  statusKey: 'readyHint',
  statusTone: '', // '' | 'ok' | 'error'
  statusVars: null
};

// Exposed for site.js so manual installed-mode update won't reload over an active secret.
function hasActiveSecret() {
  return Boolean(state.secretBytes && state.secretBytes.length);
}

let renderSeq = 0;
let tickInterval = 0;
let lastCounterKey = '';

function syncTitleAndLabels() {
  const code = currentLang();
  const dict = messages[code] || messages.en;
  document.documentElement.lang = code;
  document.documentElement.dir = code === 'ar' ? 'rtl' : 'ltr';
  document.title = dict.appTitle;
  el('appTitle').textContent = dict.appTitle;
  language.options[0].textContent = dict.auto;
  language.value = choice || 'auto';
  for (const id of ['language', 'help', 'close']) el(id).setAttribute('aria-label', dict[id]);
  for (const node of document.querySelectorAll('[data-text]')) {
    const key = node.dataset.text;
    if (key === 'showQr') node.textContent = state.qrOpen ? t('hideQr') : t('showQr');
    else node.textContent = t(key);
  }
  el('toggleSecret').setAttribute('aria-label', state.secretVisible ? t('hideSecret') : t('showSecret'));
  el('toggleSecret').setAttribute('aria-pressed', String(state.secretVisible));
  updateStatusLine();
  updateLabelDisplay();
  updateSpecBadges();
  const fb = el('feedback');
  if (fb) {
    const params = new URLSearchParams({ app: 'totp-lab', v: RELEASE, lang: code });
    fb.setAttribute('href', 'https://peterkuo.github.io/webApps/feedback/?' + params.toString());
  }
}

language.onchange = () => {
  choice = matchLanguage(language.value);
  try {
    if (choice) localStorage.setItem(storageKey, choice);
    else localStorage.removeItem(storageKey);
  } catch {}
  if (location.protocol !== 'file:') {
    const url = new URL(location.href);
    url.searchParams.delete('lang');
    history.replaceState(null, '', url);
  }
  syncTitleAndLabels();
};
window.addEventListener('languagechange', () => { if (!choice) syncTitleAndLabels(); });
el('help').onclick = () => dialog.showModal();

function updateStatusLine() {
  const node = el('inputStatus');
  if (!node) return;
  node.textContent = t(state.statusKey, state.statusVars);
  node.className = 'input-status' + (state.statusTone ? ' is-' + state.statusTone : '');
}

function setStatus(key, tone = '', vars = null) {
  state.statusKey = key;
  state.statusTone = tone;
  state.statusVars = vars;
  updateStatusLine();
}

function updateLabelDisplay() {
  const labelNode = el('labelDisplay');
  if (!hasActiveSecret()) {
    labelNode.textContent = t('emptyLabel');
  } else {
    const parts = [state.issuer, state.account].filter(Boolean);
    labelNode.textContent = parts.length ? parts.join(' · ') : t('kindSecret');
  }
  const pill = el('secretKind');
  if (state.kind) {
    const keyMap = {
      secret: 'kindSecret',
      uri: 'kindUri',
      test: 'kindTest',
      vector: 'kindVector'
    };
    pill.textContent = t(keyMap[state.kind] || 'kindSecret');
    pill.hidden = false;
  } else {
    pill.hidden = true;
  }
}

function updateSpecBadges() {
  const text = state.algorithm + ' · ' + state.digits + 'd · ' + state.period + 's' +
    (state.offsetSeconds ? ' (' + (state.offsetSeconds > 0 ? '+' : '') + state.offsetSeconds + 's)' : '');
  el('specBadge').textContent = text;
  el('paramsSummary').textContent = text;
}

function setControlsEnabled(active) {
  el('copyCode').disabled = !active;
  el('toggleQr').disabled = !active;
  el('burnBtn').disabled = !active;
  el('copySecretBtn').disabled = !active;
  el('copyUriBtn').disabled = !active;
}

function setSecretVisibility(visible) {
  state.secretVisible = Boolean(visible);
  el('secretInput').type = state.secretVisible ? 'text' : 'password';
  el('eyeOpenIcon').hidden = state.secretVisible;
  el('eyeOffIcon').hidden = !state.secretVisible;
  el('toggleSecret').setAttribute('aria-label', state.secretVisible ? t('hideSecret') : t('showSecret'));
  el('toggleSecret').setAttribute('aria-pressed', String(state.secretVisible));
}

function currentOtpUri() {
  if (!state.secretBase32) return '';
  return TotpLab.buildOtpAuthUri({
    secret: state.secretBase32,
    issuer: state.issuer || 'OfflineLab',
    account: state.account || 'demo@local',
    algorithm: state.algorithm,
    digits: state.digits,
    period: state.period
  });
}

// Render crisp offline QR Code using pure DOM SVG path (zero innerHTML, zero network).
function renderQr() {
  const panel = el('qrPanel');
  const wrap = el('qrCanvasWrap');
  const toggleBtn = el('toggleQr');
  const span = toggleBtn.querySelector('[data-text="showQr"]');
  if (span) span.textContent = state.qrOpen ? t('hideQr') : t('showQr');
  toggleBtn.setAttribute('aria-expanded', String(state.qrOpen && hasActiveSecret()));

  if (!state.qrOpen || !hasActiveSecret()) {
    panel.hidden = true;
    wrap.replaceChildren();
    el('qrSecretPreview').textContent = '';
    return;
  }
  const uri = currentOtpUri();
  const matrix = QrEncode(uri, 'raw', { ecc: 'medium', border: 4 });
  const size = matrix.length;
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 ' + size + ' ' + size);
  svg.setAttribute('aria-hidden', 'true');
  const bg = document.createElementNS(ns, 'rect');
  bg.setAttribute('width', String(size));
  bg.setAttribute('height', String(size));
  bg.setAttribute('fill', '#ffffff');
  svg.appendChild(bg);

  let d = '';
  for (let y = 0; y < size; y++) {
    const row = matrix[y];
    for (let x = 0; x < size; x++) {
      if (row[x]) d += 'M' + x + ' ' + y + 'h1v1h-1z';
    }
  }
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', d);
  path.setAttribute('fill', '#1c241e');
  svg.appendChild(path);

  wrap.replaceChildren(svg);
  el('qrSecretPreview').textContent = TotpLab.groupSecret(state.secretBase32);
  panel.hidden = false;
}

function emptyPlaceholder() {
  return state.digits === 8 ? '---- ----' : '--- ---';
}

function updateCountdownVisual(remaining, period, active) {
  const wrap = el('countdownWrap');
  const arc = el('countdownArc');
  const txt = el('secondsLeft');
  const codeEl = el('codeDisplay');
  if (!active) {
    arc.style.strokeDashoffset = '0';
    txt.textContent = '--s';
    wrap.classList.remove('is-expiring');
    codeEl.classList.remove('is-expiring');
    return;
  }
  const ratio = Math.max(0, Math.min(1, remaining / period));
  arc.style.strokeDashoffset = String((1 - ratio) * RING_CIRCUMFERENCE);
  txt.textContent = remaining + 's';
  const expiring = remaining <= 5;
  wrap.classList.toggle('is-expiring', expiring);
  codeEl.classList.toggle('is-expiring', expiring);
}

async function refreshCode(forceCompute = false) {
  if (!hasActiveSecret()) {
    el('codeDisplay').textContent = emptyPlaceholder();
    el('codeDisplay').classList.add('is-empty');
    el('nextCode').textContent = emptyPlaceholder();
    updateCountdownVisual(0, state.period, false);
    return;
  }
  const nowSec = Math.floor(Date.now() / 1000) + state.offsetSeconds;
  const counter = Math.floor(nowSec / state.period);
  const remaining = state.period - (((nowSec % state.period) + state.period) % state.period);
  const counterKey = [state.secretBase32, state.algorithm, state.digits, state.period, counter].join('|');

  updateCountdownVisual(remaining, state.period, true);

  if (!forceCompute && counterKey === lastCounterKey && state.currentCode) return;
  lastCounterKey = counterKey;
  const seq = ++renderSeq;
  try {
    const [cur, nxt] = await Promise.all([
      TotpLab.computeTotpAtCounter(state.secretBytes, counter, state.algorithm, state.digits),
      TotpLab.computeTotpAtCounter(state.secretBytes, counter + 1, state.algorithm, state.digits)
    ]);
    if (seq !== renderSeq) return;
    state.currentCode = cur;
    state.nextCode = nxt;
    el('codeDisplay').textContent = TotpLab.formatOtpCode(cur);
    el('codeDisplay').classList.remove('is-empty');
    el('nextCode').textContent = TotpLab.formatOtpCode(nxt);
  } catch (err) {
    if (seq !== renderSeq) return;
    state.currentCode = '';
    state.nextCode = '';
    el('codeDisplay').textContent = emptyPlaceholder();
    el('codeDisplay').classList.add('is-empty');
    el('nextCode').textContent = emptyPlaceholder();
    if (err && err.code === 'crypto_unavailable') {
      setStatus('statusCryptoUnavailable', 'error');
    }
  }
}

function clearSecretBytesOnly() {
  if (state.secretBytes) {
    TotpLab.zeroizeBytes(state.secretBytes);
    state.secretBytes = null;
  }
  state.secretBase32 = '';
  state.currentCode = '';
  state.nextCode = '';
  lastCounterKey = '';
  renderSeq++;
}

function syncParamControls() {
  el('algSelect').value = state.algorithm;
  el('digitsSelect').value = String(state.digits);
  el('periodInput').value = String(state.period);
  el('offsetSelect').value = String(state.offsetSeconds);
  el('issuerInput').value = state.issuer;
  el('accountInput').value = state.account;
  updateSpecBadges();
}

function mapErrorStatus(result) {
  switch (result.code) {
    case 'invalid_base32': return ['statusInvalidBase32', { ch: result.badChar }];
    case 'too_short': return ['statusTooShort', null];
    case 'unsupported_hotp': return ['statusUnsupportedHotp', null];
    case 'invalid_uri': return ['statusInvalidUri', null];
    case 'unsupported_alg': return ['statusUnsupportedAlg', { detail: result.detail }];
    case 'unsupported_digits': return ['statusUnsupportedDigits', { detail: result.detail }];
    case 'invalid_period': return ['statusInvalidPeriod', null];
    default: return ['readyHint', null];
  }
}

function applyRawInput(raw, kindOverride = '') {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) {
    clearSecretBytesOnly();
    state.kind = '';
    setControlsEnabled(false);
    updateLabelDisplay();
    state.qrOpen = false;
    renderQr();
    setStatus('readyHint', '');
    refreshCode(true);
    return;
  }
  const parsed = TotpLab.parseOtpInput(trimmed);
  if (!parsed.ok) {
    clearSecretBytesOnly();
    state.kind = '';
    setControlsEnabled(false);
    updateLabelDisplay();
    renderQr();
    const [msgKey, vars] = mapErrorStatus(parsed);
    setStatus(msgKey, 'error', vars);
    refreshCode(true);
    return;
  }
  if (state.secretBytes) TotpLab.zeroizeBytes(state.secretBytes);
  state.secretBytes = parsed.bytes;
  state.secretBase32 = parsed.secret;
  if (parsed.source === 'uri') {
    state.algorithm = parsed.algorithm;
    state.digits = parsed.digits;
    state.period = parsed.period;
    state.issuer = parsed.issuer;
    state.account = parsed.account;
    syncParamControls();
    state.kind = kindOverride || 'uri';
    setStatus('statusUriLoaded', 'ok');
  } else {
    state.kind = kindOverride || 'secret';
    setStatus(kindOverride === 'test' ? 'statusGenerated' :
      kindOverride === 'vector' ? 'statusVectorLoaded' : 'statusSecretLoaded',
      'ok',
      kindOverride === 'vector' ? { alg: state.algorithm } : null);
  }
  setControlsEnabled(true);
  updateLabelDisplay();
  updateSpecBadges();
  refreshCode(true);
  if (state.qrOpen) renderQr();
}

function burnAll() {
  clearSecretBytesOnly();
  state.issuer = '';
  state.account = '';
  state.kind = '';
  state.qrOpen = false;
  state.offsetSeconds = 0;
  el('secretInput').value = '';
  el('issuerInput').value = '';
  el('accountInput').value = '';
  el('offsetSelect').value = '0';
  setSecretVisibility(false);
  setControlsEnabled(false);
  updateLabelDisplay();
  updateSpecBadges();
  renderQr();
  setStatus('statusBurned', '');
  refreshCode(true);
  showToast(t('toastBurned'));
}

async function copyTextWithFallback(text, okKey) {
  if (!text) return;
  let copied = false;
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      copied = true;
    }
  } catch { /* fallback below */ }
  if (!copied) {
    try {
      const area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      copied = document.execCommand('copy');
      area.remove();
    } catch { copied = false; }
  }
  showToast(t(copied ? okKey : 'toastCopyFailed'));
}

// Event bindings
el('secretInput').addEventListener('input', event => {
  applyRawInput(event.target.value);
});

el('toggleSecret').addEventListener('click', () => {
  setSecretVisibility(!state.secretVisible);
});

el('generateBtn').addEventListener('click', () => {
  const randomBytes = TotpLab.generateSecretBytes(state.algorithm);
  const b32 = TotpLab.encodeBase32(randomBytes);
  TotpLab.zeroizeBytes(randomBytes);
  if (!state.issuer) state.issuer = 'OfflineLab';
  if (!state.account) state.account = 'test@local';
  syncParamControls();
  el('secretInput').value = b32;
  setSecretVisibility(true);
  state.qrOpen = true;
  applyRawInput(b32, 'test');
  renderQr();
  showToast(t('toastGenerated'));
});

el('pasteBtn').addEventListener('click', async () => {
  try {
    if (!navigator.clipboard || typeof navigator.clipboard.readText !== 'function') {
      throw Error('Clipboard read unavailable');
    }
    const text = await navigator.clipboard.readText();
    if (!text || !text.trim()) {
      showToast(t('toastPasteEmpty'));
      return;
    }
    el('secretInput').value = text.trim();
    applyRawInput(text.trim());
  } catch {
    el('secretInput').focus();
    showToast(t('toastPasteHint'));
  }
});

el('copyCode').addEventListener('click', () => {
  if (!state.currentCode) return;
  copyTextWithFallback(state.currentCode, 'toastCodeCopied');
});

el('toggleQr').addEventListener('click', () => {
  if (!hasActiveSecret()) return;
  state.qrOpen = !state.qrOpen;
  renderQr();
});

el('burnBtn').addEventListener('click', burnAll);

el('copySecretBtn').addEventListener('click', () => {
  if (!state.secretBase32) return;
  copyTextWithFallback(state.secretBase32, 'toastSecretCopied');
});

el('copyUriBtn').addEventListener('click', () => {
  const uri = currentOtpUri();
  if (!uri) return;
  copyTextWithFallback(uri, 'toastUriCopied');
});

el('algSelect').addEventListener('change', event => {
  state.algorithm = TotpLab.normalizeAlgorithm(event.target.value) || 'SHA-1';
  updateSpecBadges();
  refreshCode(true);
  if (state.qrOpen) renderQr();
});

el('digitsSelect').addEventListener('change', event => {
  state.digits = Number(event.target.value) === 8 ? 8 : 6;
  updateSpecBadges();
  refreshCode(true);
  if (state.qrOpen) renderQr();
});

el('periodInput').addEventListener('change', event => {
  const val = Number(event.target.value);
  if (!Number.isInteger(val) || val < 10 || val > 300) {
    event.target.value = String(state.period);
    setStatus('statusInvalidPeriod', 'error');
    return;
  }
  state.period = val;
  updateSpecBadges();
  if (hasActiveSecret()) setStatus(state.kind === 'uri' ? 'statusUriLoaded' : 'statusSecretLoaded', 'ok');
  refreshCode(true);
  if (state.qrOpen) renderQr();
});

el('offsetSelect').addEventListener('change', event => {
  const val = Number(event.target.value);
  state.offsetSeconds = Number.isFinite(val) ? val : 0;
  updateSpecBadges();
  refreshCode(true);
});

el('issuerInput').addEventListener('input', event => {
  state.issuer = event.target.value.trim();
  updateLabelDisplay();
  if (state.qrOpen) renderQr();
});

el('accountInput').addEventListener('input', event => {
  state.account = event.target.value.trim();
  updateLabelDisplay();
  if (state.qrOpen) renderQr();
});

el('loadVectorBtn').addEventListener('click', () => {
  const vectorSecret = TotpLab.getRfcVectorSecret(state.algorithm);
  state.issuer = 'RFC6238';
  state.account = state.algorithm.toLowerCase() + '@vector';
  state.digits = 8;
  state.period = 30;
  state.offsetSeconds = 0;
  syncParamControls();
  el('secretInput').value = vectorSecret;
  setSecretVisibility(true);
  applyRawInput(vectorSecret, 'vector');
  if (state.qrOpen) renderQr();
});

// R053: share lives inside Help (?) and NEVER includes secrets or query params.
el('shareApp').addEventListener('click', async () => {
  const shareUrl = location.protocol === 'file:'
    ? 'https://peterkuo.github.io/totp-lab/'
    : location.origin + location.pathname;
  const shareData = { title: t('appTitle'), text: t('shareText'), url: shareUrl };
  if (typeof navigator.share === 'function') {
    try {
      await navigator.share(shareData);
      return;
    } catch (err) {
      if (err && err.name === 'AbortError') return;
    }
  }
  await copyTextWithFallback(shareUrl, 'toastShared');
});

// Lifecycle-managed ticking interval (paused while tab is hidden, resyncs immediately on return)
function startClock() {
  if (tickInterval) return;
  tickInterval = setInterval(() => {
    if (hasActiveSecret()) refreshCode(false);
  }, 250);
}
function stopClock() {
  if (!tickInterval) return;
  clearInterval(tickInterval);
  tickInterval = 0;
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') {
    stopClock();
  } else {
    refreshCode(false);
    startClock();
  }
});
window.addEventListener('pagehide', stopClock);

// Init
syncTitleAndLabels();
setControlsEnabled(false);
refreshCode(true);
startClock();
