---
name: wrap-up
description: DinoCad Web 收工流程：驗證建置、寫入 History、更新 Progress.md、必要時精簡 CLAUDE.md，最後提醒使用者 /clear。使用者說「收工」「wrap up」「記錄進度」或一段開發完成時使用。
---

# 收工流程

目標：下次 Claude Code 只讀 CLAUDE.md + Progress.md 就能接續，且兩份保持精簡（省 token）。

1. 驗證（失敗就如實記錄，不要隱瞞）：
   - `8-Project/backend`：`cargo build`（有測試時 `cargo test`）
   - `8-Project/frontend`：`npm run build`
2. 新增 `History/YYYY-MM-DD_NN_<主題>.md`（NN 為當日流水號），只寫：
   **決策**（含原因）、**完成**、**踩坑**（API 變動、繞過方法）。
3. 更新 `Progress.md`：
   - 「現況」改寫為目前狀態（不累加流水帳）。
   - 完成的待辦從「下一步」移除；新問題加進「已知問題」。
   - 目標 ≤ 60 行；超過就把細節搬到 History。
4. `CLAUDE.md` 只在「結構 / 架構規則 / 指令 / 版本陷阱」有變時才改，保持 ≤ 60 行。
5. 若本次建立了新的 rule / skill，在回覆中告知使用者名稱與用法。
6. 回報：一句話摘要 + 改了哪些檔案，最後提醒使用者執行 `/clear` 開始新段落。
