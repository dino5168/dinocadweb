# DinoCad Web — Claude 作業指引

全端網頁：唯讀瀏覽 PostgreSQL `dinocad` 資料庫裡由 DinoCad（桌面 CAD）存入的圖檔，線上顯示 DXF（2D）與 GLB（3D）。滾動式開發。

## 開工 / 收工
- 開工：讀 `Progress.md`（現況＋下一步）。需求原文：`1-系統目標.md`。
- 收工：執行 `/wrap-up`（驗證建置、寫 `History/`、更新 Progress.md），然後提醒使用者 `/clear`。
- 不要整份讀 `History/`，需要時 grep。
- DinoCad 本體：`../5-AutoCad基本操作/DinoCad/`（資料表定義 `8-Project/crates/dinocad-db/sql/*.sql`，寫入邏輯 `src/drawing.rs`）。需要時只讀相關檔。

## 版控
- Git 根目錄 = 專案根目錄；遠端 `origin` = https://github.com/dino5168/dinocadweb，分支 `main`。`.gitignore` 在根目錄。
- 只在使用者要求時 commit / push。PowerShell 寫中文 commit 訊息：先存 UTF-8 暫存檔，再 `git commit -F 檔案`。

## 結構（程式碼在 `8-Project/`）
- `backend/`：Rust（edition 2024）Axum 0.8 + Tokio + SQLx 0.8（執行期 `query_as`，**不用**編譯期巨集，編譯不需連 DB）。
  - `src/main.rs`：設定（`.env`：DATABASE_URL、DB_SCHEMA、BIND、STATIC_DIR）、連線池（`search_path=dinocad`、`default_transaction_read_only=on`）、靜態檔＋SPA fallback。
  - `src/api.rs`：全部 API；`src/error.rs`：`AppError` → `{ "error": "..." }`。
- `frontend/`：Vite 8 + React 19 + TypeScript + Tailwind v4 + shadcn/ui（new-york，`src/components/ui`）+ lucide-react。
  - `src/api.ts`：API 型別、`useApi` hook、`viewerKind()`（依 file_type 或副檔名選檢視器）。
  - `src/hooks/useHashState.ts`：選取狀態放網址 hash `#p=&d=&r=`。
  - `src/components/`：`ProjectPicker`、`DrawingList`、`Viewer`（標頭＋版本切換＋下載，lazy 載入檢視器）、`DxfView`（dxf-viewer＋Web Worker `dxfWorker.ts`、圖層面板）、`GlbView`（R3F + drei）。

## API（唯讀）
`GET /api/health`、`/api/projects`、`/api/projects/{id}/drawings`、`/api/drawings/{id}`（含 revisions）、`/api/drawings/{id}/revs/{rev}/content[?download=1]`、`/api/drawings/{id}/revs/{rev}/dxf`（dinocad/dwt json → DXF，用 DinoCad 本體 `dinocad-core`/`dinocad-dxf` path 依賴；改轉換規則時遞增 `DXF_CONVERTER_VERSION`）、`/api/drawings/{id}/revs/{rev}/thumbnail`

## 資料庫要點（DinoCad 擁有 schema，本專案**不寫入、不 migrate**）
- `project` → `drawing`（`file_type_id`、`current_rev`）→ `drawing_blob`（`drawing_id, rev` PK；`encoding` 0 raw / 1 gzip；`data`、`thumbnail` PNG、`sha256`）。
- `file_type.code`：dxf / stl / step / dinocad / dwt / svg / pdf / gltf / iges / other。v3 前上傳的 .glb 是 other → 看副檔名。
- gzip 內容**原樣**回傳＋`Content-Encoding: gzip`，由瀏覽器解壓；ETag = sha256，版本內容不變 → immutable 快取。

## 指令（PowerShell）
- 後端：`cd 8-Project/backend; cargo run`（先 `Copy-Item .env.example .env` 填密碼）→ http://127.0.0.1:3000
- 前端開發：`cd 8-Project/frontend; npm run dev` → http://localhost:5173（`/api` proxy 到 3000）
- 前端建置：`npm run build`（`tsc -b && vite build`）→ `dist/` 由後端直接提供。
- 字型：`frontend/scripts/copy-fonts.ps1`（Noto Sans TC VF → fontTools 產生 Regular → `public/fonts/`，不進版控）。

## 版本陷阱
- three 鎖 `~0.186`（dxf-viewer 1.0.x 需 ^0.186；不同版會裝兩份 three）。
- shadcn CLI 產生的元件曾把 `cn` 匯入寫成 `from "cn"` → 改 `@/lib/utils`。
- TypeScript 7（`tsc -b`）；vite.config 用 `import.meta.dirname`，不用 `__dirname`。
- DXF 字型**禁用標楷體/細明體**：字形靠 hinting 組筆畫，opentype.js 繪出會錯位。DinoCad 文字樣式用 NotoSansTC-Regular。DXF 為 UTF-8（AC1027）。
- 後端執行中（3000 埠）會鎖住 exe，`cargo build` 報「存取被拒」→ 先停後端，或用 `CARGO_TARGET_DIR` 另建、`BIND` 換埠測試。
- `useGLTF(url, false)`：關 Draco，避免連 CDN。dxf-viewer 的 URL（檔案、字型）要給絕對網址（在 Worker 裡解析）。
