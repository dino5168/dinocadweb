# 2026-12-03 #04 DinoCad 原生 json 線上顯示（後端轉 DXF）

## 決策
- DinoCad 原生 `.json`（file_type `dinocad` / `dwt`）由**後端轉 DXF**，前端沿用 DxfView。原因：轉換結果與 DinoCad 匯出一致，不必在前端重寫一套 json 解析／繪圖。
- 後端以 path 依賴直接引用 DinoCad 本體 `dinocad-core`（`io::parse_json`）與 `dinocad-dxf`（`write_string`）；兩者純 Rust（serde、ttf-parser、encoding_rs），不含 OCCT。
  - 代價：後端編譯需要 DinoCad 原始碼在相對路徑 `../../../5-AutoCad基本操作/DinoCad/8-Project/crates/`（部署時要一併處理）。
- 新 API `GET /api/drawings/{id}/revs/{rev}/dxf`：
  - 只收 dinocad / dwt，其他類型回 422（新增 `AppError::Unprocessable`）。
  - 解壓（flate2）→ 解析 → 匯出 → gzip（fast）在 `spawn_blocking` 裡做。
  - ETag = `"dxf{DXF_CONVERTER_VERSION}-{sha256}"`，immutable 快取；轉換規則改變時遞增 `DXF_CONVERTER_VERSION`。
- 前端：`ViewerKind` 新增 `dinocad`；`dxfUrl()`；Viewer 用 DxfView 開 `/dxf`，下載仍是原始 json；DrawingList 圖示同 DXF。

## 完成
- 3 張 json 圖檔（#1 drawing 164 KB、#2 鑽恐測試 58 KB、#6 3D 33 KB DXF）轉換成功；If-None-Match → 304；DXF 類型 → 422。
- 使用者確認畫面正常。

## 踩坑
- 3D solid 不經 DXF（DinoCad 設計如此）：#6「3D」有 13 個實體被略過，只記 log，畫面無提示。
- 使用者的 3000 埠後端執行中會鎖住 `target/debug/dinocad-web.exe` → `cargo build` 失敗（存取被拒）。測試改用 `CARGO_TARGET_DIR`（scratchpad）另外編譯，`BIND=127.0.0.1:3001` 啟動（dotenvy 不覆蓋既有環境變數）。
