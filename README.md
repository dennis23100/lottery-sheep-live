# 抽獎羊・連動版

投影抽獎頁＋手機遙控設定頁＋民眾中獎查詢＋兌獎核對，用 Firebase Realtime Database 同步。

| 頁面 | 用途 | 登入 |
|---|---|---|
| `index.html?room=活動代號` | 投影抽獎畫面 | 要 |
| `control.html?room=活動代號` | 設定獎項、遙控抽獎、名單、匯出、QR、重置 | 要 |
| `claim.html?room=活動代號` | 兌獎處打勾核對 | 要 |
| `check.html?room=活動代號` | 民眾輸入序號查中獎 | 不用 |

- 還沒填 `firebase-config.js` 時，自動用「本機測試模式」（只在同一台電腦的分頁間同步）。
- 設定步驟見 [Firebase設定說明.md](Firebase設定說明.md)。
- `範例名單-100筆.xlsx` 為假資料，可直接在設定頁匯入試用。
