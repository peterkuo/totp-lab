# totp-lab 專案規則

此為獨立的 GitHub Pages 純靜態 Web App（離線 RFC 6238 TOTP 動態驗證碼測試器，Offline TOTP Lab）。先讀相鄰的 `../webapp-kit/AGENTS.md` 及其共用章節；無法存取時讀 [完整規則快照](docs/WEBAPP-RULES.md)。用繁體中文（台灣）溝通。

- 開工固定順序：檢查共用規範更新 → `README.md` → `docs/HANDOFF.md` → `docs/KNOWLEDGE.md`（先讀第一、二層，絕不擅改真人原話與憲法）→ `docs/RIGHTS.md` → Git 狀態。預設嚴格隔離不讀其他 App。
- 版號格式為小寫 `v` 加至少三位數（`v001`）。Beta 試作期僅在畫面顯示 `v001 · Beta`，`version.js` 維持 `const RELEASE = 'v001';`。
- **通用型工具（非硬地區限定）**：公開清單不標記 `data-region`；`tools/directory-names.json` 必須填齊 18 語系簡短在地名稱。Beta 首版完整提供 `en` 與 `zh-TW`（含 `zh-CN`）介面，其餘 15 語系保留範本通用翻譯並安全回退英文。轉正式版（移除 Beta 標記）前須補齊全 18 語系專用譯文並通過 5 角色黑盒假人驗貨（Persona QA）。
- **零上傳隱私底線**：Secret 與 `otpauth://` URI 僅留於記憶體，禁止寫入 `localStorage`、`sessionStorage`、`IndexedDB`、URL 參數、分享連結或統計；唯一允許的本機儲存鍵為 `totp-lab.language`。
- **分享二分（R053）**：純個人即時隱私工具，分享按鈕 `#shareApp` 僅放在「？」說明頁頂端，且僅分享無參數的純淨網站網址。
- **GH 單線發布解耦**：首發未建倉前禁止個別對話跑 `gh repo create`、`git push` 或等待 `gh-throttle.mjs` 冷卻，統一交由常駐窗口「GH 發布員」單線發布。
- **預覽與測試指令**：
  - `node tools/prepare-preview.mjs`
  - `node --test tools/verify.mjs tools/totp.test.mjs`
  - `node ../webapp-kit/tools/stability-lint.mjs totp-lab`
  - `node ../webapp-kit/tools/stability-smoke.mjs totp-lab`（並行批次須透過 `concurrency-gate.mjs` 控管）
  - `node tools/preview.mjs`
- 保留 `qr.js` 的 MIT 授權標頭與 `docs/RIGHTS.md` 紀錄；呼叫 `QrEncode(text, 'raw', ...)`（禁止呼叫 `QrEncode.encodeQR`）。
