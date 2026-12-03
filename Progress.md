# Progress — DinoCad Web

> 更新：2026-12-03。歷史細節見 `History/`。

## 現況（P1 原型：唯讀瀏覽，DXF 已驗證）
- 技術：Axum + SQLx、React + Tailwind + shadcn + lucide；GLB 用 R3F + drei、DXF 用 dxf-viewer；第一版唯讀。
- 後端：7 支唯讀 API，已用真實 DB 驗證（PG 17.5、schema v3、3 專案 6 圖檔）。`.env` 已設定。
- 前端：專案選擇 → 圖檔列表（縮圖）→ 檢視器（版本切換、下載）；DXF 圖層開關／全部顯示；GLB 軌道控制、格線、Gizmo。
- DinoCad 原生 json（dinocad / dwt）：後端用 DinoCad 本體 `dinocad-core` + `dinocad-dxf` 轉 DXF（`/dxf` API），前端用 DxfView 顯示；使用者已確認畫面正常。
- 使用者確認：DXF 畫面與中文字（Noto Sans TC）正常。
- 版控：Git 建在專案根目錄，遠端 https://github.com/dino5168/dinocadweb（`main`）。
- DB 目前沒有 GLB、沒有多版本資料；6 個圖檔中 3 個是 DinoCad 原生 json（含專案 3「柱子」）。

## 下一步
1. GLB 實測：需先用 DinoCad 存一個 .glb 進 DB（確認單位、方向、光源）。
2. 多版本切換實測（目前 DB 全是 v1）。
3. 待討論：含 3D solid 的 json 要不要另轉 GLB 顯示（目前 DXF 只有 2D 部分）。
4. 待討論：搜尋／篩選、上傳（寫入需與 DinoCad 規則一致：gzip、sha256、rev）、登入權限、部署方式。

## 已知問題
- 字型檔 7 MB，首次開 DXF 較慢（之後走瀏覽器快取）；可考慮依圖面用字做子集化。
- DXF 進度百分比以壓縮後大小計算，可能不準。
- `.gltf`（非 .glb）若引用外部檔案無法載入（DB 只存單一檔）。
- json 轉 DXF 會略過 3D solid（例：專案「3D」圖檔略過 13 個），畫面無提示。
- 後端編譯依賴 DinoCad 原始碼的相對路徑（部署時要一併帶上）。
- STL / STEP / IGES / PDF / SVG 尚無線上檢視器（顯示縮圖＋下載）。
- Claude in Chrome 連不到本機 3000 埠，畫面驗證需使用者協助。
