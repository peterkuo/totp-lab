# Offline TOTP Lab

An offline RFC 6238 TOTP 2FA code generator and tester powered by the browser's built-in Web Crypto API. Designed for phones, tablets, and desktops with zero uploads, zero secret storage by default, and one-tap burn-after-reading.

> Planned public site: `https://peterkuo.github.io/totp-lab/` (Beta · pending initial GitHub Pages publication)

## Features

- **Pure local Web Crypto HMAC**: Implements RFC 6238 (TOTP), RFC 4226 (dynamic truncation), and RFC 4648 (Base32) completely in the browser with no external dependencies.
- **Flexible input**: Paste a Base32 secret or a full `otpauth://totp/...` URI (auto-syncs issuer, account, algorithm, digits, and period).
- **Live monospace display**: Tabular monospace 6- or 8-digit codes, next-window preview, and a smooth SVG countdown ring (highlights amber in the final 5 seconds).
- **Test key & QR verification**: Generate a cryptographically random local test key and display its scannable `otpauth://` QR Code to cross-check against any phone authenticator app.
- **Custom parameters & test vectors**: Supports SHA-1, SHA-256, SHA-512, 6 or 8 digits, custom periods (10–300 s), clock offset checks (−60 s to +60 s), and built-in RFC 6238 Appendix B test vectors.
- **Privacy first**: Secrets stay strictly in memory—never uploaded, never placed in URLs, never stored in `localStorage`, cookies, or analytics. Click **Burn** to zeroize memory and clear the UI immediately.

## Privacy and page views

Only the selected interface language preference (`totp-lab.language`) is stored in `localStorage`. Secrets, generated keys, codes, and QR URIs are never persisted or transmitted.

On the official site, [GoatCounter](https://www.goatcounter.com/help/privacy) counts online page visits under the fixed path `/totp-lab/`. The request uses a fixed title and a random cache buster, excluding URL parameters, fragments, user input, and actions. Local previews, offline launches, and downloaded HTML files skip counting.

## Updates and offline use

Browser tabs check for a new release each time you open or reload the page. An installed app keeps a separate copy. Use **? → Check for updates and install** in the installed app to upgrade it.

With the page focused, press `Ctrl+S`, `⌘S`, or click **? → Download offline HTML** to save a standalone single-file copy. The offline HTML file includes the full TOTP engine, offline QR encoder, and styles, and never updates itself even when online.

For iPhone and iPad, use Safari's Share menu → **Add to Home Screen**. For Android phones and tablets, open Chrome's menu → **Install** or **Add to Home screen**.

## Languages

Beta `v001 · Beta` provides full English (`en`), Traditional Chinese (`zh-TW`), and Simplified Chinese (`zh-CN`) interfaces. The remaining 15 languages preserve template common controls and safely fall back to English for TOTP-specific strings. All 18 localized directory names are maintained in `tools/directory-names.json`.

## Version history

Open Help (`?`) and expand **Version history** while online. Earlier published releases can be opened in separate tabs with isolated preferences or downloaded as standalone HTML files.

## Development

Use Node.js 22.15+ or 24+ and Git. Run from the project root:

```sh
node tools/prepare-preview.mjs
node --test tools/verify.mjs tools/totp.test.mjs
node ../webapp-kit/tools/stability-lint.mjs totp-lab
node ../webapp-kit/tools/stability-smoke.mjs totp-lab
node tools/preview.mjs
```

## Author and license

I write under the pen name TaiOne, which sounds like Taiwan. If these little tools make your day a bit easier, I hope they’ll bring Taiwan a little closer to your heart.

- Offline QR encoder derived from `@paulmillr/qr` 0.3.0 (MIT License, Copyright © 2023 Paul Miller).
- [MIT License](LICENSE) · [Handoff](docs/HANDOFF.md) · [Rights](docs/RIGHTS.md)
