/*
 * firebase-config.js — 填入你自己的 Firebase 網頁應用程式設定。
 *
 * 取得方式見「Firebase設定說明.md」第 6 步：
 *   Firebase 主控台 → 專案設定 → 一般 → 你的應用程式 → SDK 設定和配置 → 「設定」，
 *   把 firebaseConfig 那一段的內容貼進下面的大括號裡。
 *
 * 保持 null = 本機測試模式：資料只存在這台電腦的瀏覽器，只能同一個瀏覽器的分頁互相同步。
 *
 * 說明：這組設定是 Firebase 設計上就會公開在網頁裡的「專案識別碼」，不是密碼；
 * 真正的保護靠 database.rules.json 的安全規則＋工作人員登入。
 */
// 正式專案 lottery-sheep-live（2026-12-09 填入）。要改回本機測試可在網址加 ?local=1
window.FIREBASE_CONFIG = {
  apiKey: "AIzaSyCzyJCJuaq9rgDa9KB9onz6pxKCNwNDqx4",
  authDomain: "lottery-sheep-live.firebaseapp.com",
  databaseURL: "https://lottery-sheep-live-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "lottery-sheep-live",
  storageBucket: "lottery-sheep-live.firebasestorage.app",
  messagingSenderId: "1033554039609",
  appId: "1:1033554039609:web:a04338d8ea9904b3f08ee8"
};

/* 填好後大概長這樣（以下是格式範例，不是可用的值）：
window.FIREBASE_CONFIG = {
  apiKey: "AIza....",
  authDomain: "你的專案.firebaseapp.com",
  databaseURL: "https://你的專案-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "你的專案",
  storageBucket: "你的專案.appspot.com",
  messagingSenderId: "1234567890",
  appId: "1:1234567890:web:abcdef"
};
*/
