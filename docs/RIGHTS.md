# totp-lab 素材與授權

起始程式、通用翻譯與工具來自本機 `webapp-kit`（MIT 授權），保留原聲明。主畫面圖示由 `tools/icons.mjs` 自行以數學 SDF 演算法繪製，使用系統等寬與無襯線字型。TaiOne 僅作個人筆名，商標已查核過，不再重複查核。

| 內容與來源 | 權利人與授權 | 修改與散布條件 | 聲明位置及查核日期 |
| --- | --- | --- | --- |
| `totp.js`（RFC 6238 / 4226 / 4648） | 原創實作（TaiOne），使用瀏覽器原生 Web Crypto API，MIT License | 保留 `LICENSE` 著作權聲明 | 根目錄 `LICENSE`（2026-12-26） |
| `qr.js`（取自本機 `webapp-kit/tools/catalog-qr.mjs`，上游 `@paulmillr/qr` 0.3.0） | Copyright (c) 2023 Paul Miller，雙授權 Apache 2.0 OR **MIT**（本專案選用 MIT） | 須保留 MIT 授權全文與著作權聲明；離線單檔打包後仍保留標頭註解 | `qr.js` 檔首完整 MIT 全文與 `README.md`（2026-12-26） |
| `icons/app-180.png`, `app-192.png`, `app-512.png`（由 `tools/icons.mjs` 產生） | 原創幾何圖形（TaiOne），MIT License | 保留 `LICENSE` 著作權聲明 | `tools/icons.mjs`（2026-12-26） |
| 介面 SVG 圖示 | 原創極簡線條 SVG（inline於 `index.html`），MIT License | 保留 `LICENSE` 著作權聲明 | `index.html`（2026-12-26） |

## 歷史版本

每次封存核對原版 LICENSE、第三方素材與再散布條件，保留原始署名及完整授權。歷史檔不載入統計，排除重大風險版時也要撤下檔案。

## 瀏覽統計（2026-12-26）

正式站以 [GoatCounter 計數端點](https://www.goatcounter.com/help/pixel) 統計連線瀏覽（固定路徑 `/totp-lab/`）。未散布第三方統計程式。固定路徑和標題，排除網址參數、操作、輸入與任何密鑰。本機預覽、離線啟動與下載版不啟用。見[隱私說明](https://www.goatcounter.com/help/privacy)和[使用條款](https://www.goatcounter.com/help/terms)。
