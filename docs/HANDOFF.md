# totp-lab 專案交接

> **目前狀態：已完成本機交付與驗收（`v001 · Beta`），待 GH 發布員統一建倉發布。**

## 目標與使用情境
- 通用型離線 RFC 6238 TOTP 動態驗證碼測試器（`totp-lab`，非硬地區限定，無 `data-region`）。
- 適用桌機、平板與手機，100% 本機 Web Crypto 計算、預設不寫入儲存空間、支援貼入 Base32 或 `otpauth://totp/...` URI、即時 6/8 碼大數字與倒數進度環、SHA-1 / SHA-256 / SHA-512、自訂週期（10–300 秒）、時鐘偏移核對（±30/±60 秒）、一鍵產生隨機測試密鑰與 `otpauth://` QR Code 供手機驗證器掃描核對、RFC 6238 官方測試向量與「閱後即焚」記憶體歸零。

## 施工前查核與適用條件（2026-12-26）
- 已讀：`C:\projects\webApp\AGENTS.md`、`webapp-kit/AGENTS.md`、`webapp-kit/publishing.md`、`webapp-kit/docs/TASTE.md`、`webapp-kit/languages.md`、`webapp-kit/legal.md`。
- 裝置與輸入：全裝置響應式（桌面 1280×800、手機直向 390×844、手機橫向 844×390），無須鏡頭或麥克風權限。
- 啟動與離線：瀏覽器自動查版、獨立安裝版（主畫面）手動點擊「檢查更新並安裝」且僅在無活動密鑰時自動重整、離線單檔 `offline.html` 固定版本。
- 分享二分（R053）：純個人隱私工具，分享按鈕 `#shareApp` 收於「？」說明頁頂端，只分享純淨網址（不含密鑰或 query 參數）。
- 許願箱：「？」說明頁底部保留 `#feedback` 低調連結，指向 `https://peterkuo.github.io/webApps/feedback/?app=totp-lab&v=v001&lang=...`（靜態 HTML 保留 `?app=totp-lab&amp;lang=en` 並於執行時帶入 `v=v001` 與當前語系）。
- 語系狀態（Beta）：`tools/directory-names.json` 已填齊 18 語系簡短在地名稱。`locales.js` 保留 18 語系結構；完整提供 `en`、`zh-TW`（及 `zh-CN`）介面，其餘 15 語系沿用範本通用翻譯＋TOTP 專用字串英文回退。**轉正式版（移除 `Beta`）前待補**：全 16 語系 TOTP 專用翻譯、5 角色黑盒假人驗貨（Persona QA）。

## 檔案分工、資料保存與版本機制
- 核心檔案：`index.html`、`style.css`、`totp.js`（RFC 6238/4226/4648）、`qr.js`（`@paulmillr/qr` 0.3.0 MIT 離線包裝）、`app.js`、`locales.js`、`site.js`、`download.js`、`versions.js`、`sw.js`、`version.js`、`manifest.webmanifest`、`icons/`、`offline.html`。
- 版本標記：`version.js` 維持標準 `const RELEASE = 'v001';`；畫面頁首與「？」歷史版本區顯示 `v001 · Beta`。
- 資料保存：僅 `totp-lab.language` 寫入 `localStorage`；密鑰、驗證碼、URI 皆僅留於記憶體並支援 `zeroizeBytes` 抹除。
- 歷史版本：`history/index.json` 為 `[]`（首版尚無舊版）。

## 單檔離線版與授權
- `offline.html` 由 `node tools/offline.mjs` / `node tools/prepare-preview.mjs` 產生，內嵌 `style.css`、`version.js`、`locales.js`、`totp.js`、`qr.js`、`app.js` 與完整 `LICENSE` 全文。
- 授權詳見 `docs/RIGHTS.md`：原創程式 MIT（TaiOne），離線 QR encoder 取自本機 `webapp-kit/tools/catalog-qr.mjs`（`@paulmillr/qr` 0.3.0 MIT，Copyright © 2023 Paul Miller）。

## 共用測試清單與 GitHub 發布規劃（GH 單線解耦）
- **未執行** `gh repo create`、`git push`、Pages 啟用或投遞 `directory-queue`（嚴守新 App 首發 GH 單線解耦原則）。
- 待「**GH 發布員**」接手規格：
  - 本機路徑：`C:\projects\webApp\totp-lab`
  - 目標 Repo：`peterkuo/totp-lab`（public，`main` 根目錄 Pages）
  - 正式網址：`https://peterkuo.github.io/totp-lab/`
  - 公開清單標記：通用型工具（**不加** `data-region`），標記 `Beta` 標籤
  - 英文 About：`Offline RFC 6238 TOTP 2FA code tester powered by Web Crypto. Zero uploads, burn-after-reading.`
  - 統計端點：GoatCounter `/totp-lab/`（已配置於 `site.js`，僅正式站連線頂層開啟時送出）
  - Local 測試清單：`catalog.mjs --add totp-lab`（已於收尾階段登記至共用本機清單）

## 本機預覽、測試與驗收指令
```sh
node tools/prepare-preview.mjs
node --test tools/verify.mjs tools/totp.test.mjs
node ../webapp-kit/tools/stability-lint.mjs totp-lab
node ../webapp-kit/tools/stability-smoke.mjs totp-lab
node tools/preview.mjs
```

## 已測項目與結果、實機待測項目
- `node tools/icons.mjs` & `node tools/prepare-preview.mjs`：PASS（產出專屬鎖孔倒數環圖示 180/192/512 PNG 與 `Preview v001` 單檔 `offline.html`）。
- `node --test tools/verify.mjs tools/totp.test.mjs`：PASS（23/23 全過，含 RFC 6238 Appendix B 全部 18 組 SHA-1/256/512 官方向量、Base32、`otpauth://` 往返、QR 編碼、18 語 `directory-names.json`、歷史隔離、離線單檔一致性）。
- `node ../webapp-kit/tools/stability-lint.mjs totp-lab --strict`：PASS（0 error(s), 0 warn(s)）。
- `node ../webapp-kit/tools/stability-smoke.mjs totp-lab --wait 180`（經 `concurrency-gate`）：PASS（5/5 gates）。
- 深度功能與離線無頭瀏覽器 QA（經 `concurrency-gate`）：PASS（桌面 1280×800 與手機 390×844 Hit-Test 無遮擋且按鈕 ≥ 44px、產生測試密鑰＋QR SVG、URI 同步參數、非法 Base32 錯誤處理、RFC 6238 向量、閱後即焚歸零且 `localStorage` 僅存語系鍵、Help `#shareApp` / `#feedback`、`zh-TW` / `de` / `ar` RTL 零溢位、`file:// offline.html` 實開互動、0 錯誤）。
- 實機待測：iPhone / Android 實機掃描 QR Code 與 Google Authenticator / Apple Passwords / 1Password 動態碼比對、iOS Safari 加入主畫面與獨立安裝版手動更新、Android Chrome 安裝與離線重開。

## 已知限制與下一步
- Beta 試作版僅完整翻譯 `en`、`zh-TW`、`zh-CN`，其餘 15 語系 TOTP 專用語句回退英文。
- 待 GH 發布員統一建倉、推送、啟用 Pages、投遞 `directory-queue` 並驗收線上版。

## GitHub 發布紀錄（GH 發布員）
- **發布時間**：2026-12-26T18:53:46.327Z
- **GitHub 儲存庫**：https://github.com/peterkuo/totp-lab（Public，分支 `main`）
- **Pages 來源**：`main` 根目錄（`/`）
- **正式網址**：https://peterkuo.github.io/totp-lab/
- **發布版號**：v001
- **公關佇列**：已透過 `publish-app.mjs totp-lab --sync --queue` 投遞至 `webApps` 待合批收錄。

- 2026-12-27 (v002): 依 R105/R154 補齊 `[hidden] { display: none !important; }` / `#toast:not(:popover-open):not(.show)` 防護，`stability-lint` 0 錯誤與 `stability-smoke` 8/8 通過。
