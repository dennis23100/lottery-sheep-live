/*
 * shared.js — 抽獎頁（index.html）、設定頁（control.html）、民眾查詢頁（check.html）共用的資料層。
 *
 * 兩種模式，三個頁面的寫法完全一樣：
 *   1. Firebase 模式：firebase-config.js 有填設定時使用。資料放在 Firebase Realtime Database，
 *      手機、投影電腦、民眾的手機都能即時同步。工作人員要登入；民眾查詢不用登入。
 *   2. 本機測試模式：沒填設定（或網址加 ?local=1）時使用。資料存在這台電腦瀏覽器的 localStorage，
 *      只能同一個瀏覽器的分頁互相同步（就是上一版的做法，也是原 GitHub 專案 demo-state.js 的做法）。
 *
 * 資料結構（兩種模式相同）：
 *   rooms/{room}/settings          設定頁送出的 {prize, count, version, updatedAt}
 *   rooms/{room}/stage             抽獎頁回報 {version, prize, count, phase, at}
 *   rooms/{room}/roster/{序號}     參加名單 {name, at}；用序號當 key，天然不會重複
 *   rooms/{room}/draws/{id}        中獎紀錄 {name, number, prize, batch, time, seq, claimed?: {at, by}}
 *   rooms/{room}/command           設定頁遙控指令 {id, type: "draw", at}
 *   public/{room}/{序號}           給民眾查詢用 {prize, time, claimedAt?}；不放姓名，而且規則只允許「一次查一個序號」
 *   staff/{emailKey}               工作人員白名單 {email, at, pages: {index, control, claim}}；只有最高管理員能改，本人只能讀自己那筆
 *   access/{index|control|claim}   true = 這一頁不用登入也能用（最高管理員在設定頁 🔧 權限設定開關）
 *
 * 登入方式（照「賴義鍠議員網站」後台的做法）：用 Google 帳號登入 + Email 白名單。
 *   最高管理員的 Gmail 寫死在 OWNER_EMAIL 和 database.rules.json，不用另外設定；
 *   其他工作人員由最高管理員在設定頁「工作人員名單」加入他們的 Gmail。
 *
 * 用一般 <script>（不是 ES module）+ 動態 import 載入 Firebase，
 * 這樣本機測試模式雙擊檔案（file://）也能跑。
 */
(function () {
  "use strict";

  var FIREBASE_VERSION = "12.6.0";
  var LOCAL_KEY = "lottery-sheep-localdb";
  // 最高管理員（對應議員網站 js/firebase-client.js 的 OWNER_EMAIL）；要換人時這裡和 database.rules.json 一起改
  var OWNER_EMAIL = "odenniso921334556@gmail.com";
  // Firebase 路徑不能有「.」，所以白名單的 key 用小寫 Email 把「.」換成「,」（規則裡用同樣的算法比對）
  function emailKey(email) { return String(email || "").trim().toLowerCase().replace(/\./g, ","); }
  function isOwnerEmail(email) { return String(email || "").trim().toLowerCase() === OWNER_EMAIL; }

  // ---------- 分頁權限 ----------
  // 依檔名判斷目前是哪一頁；權限設定裡的 index／control／claim 就是這三頁
  var PAGE_NAMES = { index: "抽獎頁", control: "設定頁", claim: "兌獎核對頁" };
  function currentPage() {
    var f = (window.location.pathname.split("/").pop() || "").toLowerCase();
    if (f === "control.html") return "control";
    if (f === "claim.html") return "claim";
    if (f === "check.html") return "check";
    return "index";
  }
  var page = currentPage();
  // 免登入模式的「使用者」：沒有 Email，資料庫規則靠 access/{page} 放行
  var PUBLIC_USER = { uid: "public", email: "", public: true };
  var deniedMsg = ""; // 最近一次「登入了但沒權限」的原因，給頁面顯示在登入框

  // ---------- 房間 ----------
  // 從網址取房間代號；只留英數、底線、連字號（Firebase 路徑不能有 . # $ [ ]）
  function getRoom() {
    var raw = new URLSearchParams(window.location.search).get("room") || "default";
    return raw.replace(/[^\w-]/g, "").slice(0, 40) || "default";
  }
  var room = getRoom();
  var R = "rooms/" + room;   // 工作人員資料
  var P = "public/" + room;  // 民眾查詢資料

  var forceLocal = new URLSearchParams(window.location.search).get("local") === "1";
  var cfg = window.FIREBASE_CONFIG;
  var mode = (!forceLocal && cfg && cfg.apiKey) ? "firebase" : "local";

  // 路徑工具："a/b/c" → ["a","b","c"]
  function parts(path) { return String(path).split("/").filter(Boolean); }
  function clone(v) { return v === undefined ? null : JSON.parse(JSON.stringify(v)); }

  // =====================================================================
  // 本機測試模式：整棵資料樹存在 localStorage 一個 key 裡
  // =====================================================================
  function createLocalBackend() {
    var listeners = []; // {path, cb, last}
    var channel = null;
    try { if ("BroadcastChannel" in window) channel = new BroadcastChannel(LOCAL_KEY); } catch (e) {}

    function loadTree() {
      try { return JSON.parse(window.localStorage.getItem(LOCAL_KEY)) || {}; } catch (e) { return {}; }
    }
    function getAt(tree, path) {
      var node = tree;
      var ps = parts(path);
      for (var i = 0; i < ps.length; i++) {
        if (node === null || typeof node !== "object") return null;
        node = node[ps[i]];
        if (node === undefined) return null;
      }
      return node === undefined ? null : node;
    }
    // 在樹上設定或刪除（value 為 null）某個路徑，並清掉刪除後變空的上層
    function setAt(tree, path, value) {
      var ps = parts(path);
      var stack = [tree];
      var node = tree;
      for (var i = 0; i < ps.length - 1; i++) {
        if (node[ps[i]] === null || typeof node[ps[i]] !== "object") {
          if (value === null) return;
          node[ps[i]] = {};
        }
        node = node[ps[i]];
        stack.push(node);
      }
      var last = ps[ps.length - 1];
      if (value === null) delete node[last];
      else node[last] = clone(value);
      // 往上清空物件（Firebase 也是這樣：沒有子節點的節點就不存在）
      for (var j = stack.length - 1; j > 0; j--) {
        if (Object.keys(stack[j]).length === 0) delete stack[j - 1][ps[j - 1]];
        else break;
      }
    }
    function notifyAll() {
      var tree = loadTree();
      listeners.forEach(function (l) {
        var v = getAt(tree, l.path);
        var s = JSON.stringify(v);
        if (s === l.last) return; // 沒變就不通知
        l.last = s;
        l.cb(clone(v));
      });
    }
    window.addEventListener("storage", function (ev) { if (ev.key === LOCAL_KEY) notifyAll(); });
    if (channel) channel.addEventListener("message", notifyAll);

    return {
      init: function () { return Promise.resolve(); },
      // 本機模式不用登入，直接當作已登入
      onAuth: function (cb) { setTimeout(function () { cb({ uid: "local", email: "本機測試模式", owner: true }); }, 0); },
      signIn: function () { return Promise.resolve(); },
      signOut: function () { return Promise.resolve(); },
      watch: function (path, cb) {
        var v = getAt(loadTree(), path);
        var l = { path: path, cb: cb, last: JSON.stringify(v) };
        listeners.push(l);
        setTimeout(function () { cb(clone(v)); }, 0);
      },
      get: function (path) { return Promise.resolve(clone(getAt(loadTree(), path))); },
      getPublic: function (path) { return Promise.resolve(clone(getAt(loadTree(), path))); },
      onConnection: function (cb) { setTimeout(function () { cb(navigator.onLine !== false); }, 0); },
      // 一次寫入多個路徑（對應 Firebase 的 update(ref(db), {...})）
      commit: function (updates) {
        var tree = loadTree();
        Object.keys(updates).forEach(function (p) { setAt(tree, p, updates[p] === undefined ? null : updates[p]); });
        try {
          window.localStorage.setItem(LOCAL_KEY, JSON.stringify(tree));
        } catch (e) {
          return Promise.reject(new Error("瀏覽器儲存空間已滿，無法存檔"));
        }
        if (channel) { try { channel.postMessage(1); } catch (e) {} }
        notifyAll(); // 自己這頁也要通知
        return Promise.resolve();
      },
      newId: function () { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
    };
  }

  // =====================================================================
  // Firebase 模式（Realtime Database + Google 帳號登入）
  // =====================================================================
  function createFirebaseBackend() {
    var fb = null; // 載入後的 SDK 函式與實例
    var base = "https://www.gstatic.com/firebasejs/" + FIREBASE_VERSION + "/";
    var ready = null;

    function init() {
      if (ready) return ready;
      ready = Promise.all([
        import(base + "firebase-app.js"),
        import(base + "firebase-auth.js"),
        import(base + "firebase-database.js")
      ]).then(function (mods) {
        var appMod = mods[0], authMod = mods[1], dbMod = mods[2];
        var app = appMod.initializeApp(cfg);
        fb = {
          auth: authMod.getAuth(app),
          db: dbMod.getDatabase(app),
          authMod: authMod,
          dbMod: dbMod
        };
      });
      return ready;
    }
    function translateError(e) {
      var code = (e && e.code) || "";
      var map = {
        "auth/popup-closed-by-user": "登入視窗被關掉了，請再按一次",
        "auth/cancelled-popup-request": "登入視窗被關掉了，請再按一次",
        "auth/popup-blocked": "瀏覽器擋住了 Google 登入視窗，請允許這個網站開彈出視窗",
        "auth/unauthorized-domain": "這個網址還沒加進 Firebase 的「授權網域」",
        "auth/operation-not-allowed": "Firebase 還沒啟用 Google 登入方式",
        "auth/configuration-not-found": "Firebase 還沒啟用 Google 登入：請到 Authentication →「登入方式」新增 Google 並啟用",
        "auth/user-disabled": "這個帳號已被停用",
        "auth/too-many-requests": "嘗試太多次，請稍後再試",
        "auth/network-request-failed": "網路連線失敗",
        "PERMISSION_DENIED": "沒有權限：這個 Google 帳號不在工作人員名單，請最高管理員在設定頁加入"
      };
      var msg = map[code] || (String(e && e.message || e).indexOf("permission_denied") >= 0 ? map.PERMISSION_DENIED : "");
      var err = new Error(msg || ("Firebase 錯誤：" + (e && e.message || e)));
      err.code = code;
      return err;
    }

    var api = {
      init: init,
      // 登入狀態改變時判斷「這個人能不能用這一頁」：
      //   最高管理員 → 可以；白名單且勾了這一頁 → 可以；
      //   其他情況：這一頁設成免登入 → 用免登入身分；否則回傳 null（頁面顯示登入框＋原因）
      onAuth: function (cb) {
        var accessReq = api.getPublic("access").catch(function () { return null; });
        Promise.all([init(), accessReq]).then(function (r) {
          var access = r[1] || {};
          var isPublic = access[page] === true;
          fb.authMod.onAuthStateChanged(fb.auth, function (u) {
            deniedMsg = "";
            if (!u) { cb(isPublic ? PUBLIC_USER : null); return; }
            var user = { uid: u.uid, email: u.email };
            function deny(text) {
              deniedMsg = text;
              cb(isPublic ? PUBLIC_USER : null);
            }
            if (!u.emailVerified) { deny("這個 Google 帳號的 Email 還沒驗證"); return; }
            if (isOwnerEmail(u.email)) { user.owner = true; cb(user); return; }
            fb.dbMod.get(fb.dbMod.ref(fb.db, "staff/" + emailKey(u.email))).then(function (snap) {
              var v = snap.val();
              if (v && v.pages && v.pages[page] === true) cb(user);
              else deny("這個 Google 帳號（" + u.email + "）" + (v ? "沒有「" + PAGE_NAMES[page] + "」的權限" : "不在工作人員名單") + "，請最高管理員到設定頁的 🔧 權限設定開啟");
            }, function () {
              deny("這個 Google 帳號（" + u.email + "）不在工作人員名單，請最高管理員到設定頁的 🔧 權限設定加入");
            });
          });
        });
      },
      // Google 登入（彈出視窗）；select_account 讓共用電腦每次都能選帳號
      signIn: function () {
        return init().then(function () {
          var provider = new fb.authMod.GoogleAuthProvider();
          provider.setCustomParameters({ prompt: "select_account" });
          return fb.authMod.signInWithPopup(fb.auth, provider);
        }).catch(function (e) { throw translateError(e); });
      },
      signOut: function () { return init().then(function () { return fb.authMod.signOut(fb.auth); }); },
      // 監聽某路徑；onError 收到沒權限等錯誤（Firebase 出錯後會自動取消監聽）
      // 連線狀態：Firebase 的 .info/connected（斷網時變 false），給抽獎頁顯示「離線中」
      onConnection: function (cb) {
        init().then(function () {
          fb.dbMod.onValue(fb.dbMod.ref(fb.db, ".info/connected"), function (snap) { cb(snap.val() === true); });
        });
      },
      watch: function (path, cb, onError) {
        init().then(function () {
          fb.dbMod.onValue(fb.dbMod.ref(fb.db, path), function (snap) { cb(snap.val()); }, function (e) {
            if (onError) onError(translateError(e));
          });
        });
      },
      get: function (path) {
        return init().then(function () {
          return fb.dbMod.get(fb.dbMod.ref(fb.db, path));
        }).then(function (snap) { return snap.val(); }).catch(function (e) { throw translateError(e); });
      },
      // 民眾查詢專用：用 REST（一般 HTTPS 請求）讀一次就結束，不載入 SDK、不佔「同時連線數」。
      // 免費方案同時連線上限 100，SDK 的連線會一直掛著；活動現場很多人同時掃 QR 時用 REST 才不會被擋。
      getPublic: function (path) {
        var url = String(cfg.databaseURL).replace(/\/+$/, "") + "/" + path.split("/").map(encodeURIComponent).join("/") + ".json";
        return fetch(url, { cache: "no-store" }).then(function (res) {
          return res.json().then(function (body) {
            if (!res.ok) throw translateError({ code: res.status === 401 ? "PERMISSION_DENIED" : "", message: (body && body.error) || ("HTTP " + res.status) });
            return body;
          });
        }, function () { throw translateError({ code: "auth/network-request-failed" }); });
      },
      commit: function (updates) {
        var clean = {};
        Object.keys(updates).forEach(function (k) { clean[k] = updates[k] === undefined ? null : updates[k]; });
        return init().then(function () {
          return fb.dbMod.update(fb.dbMod.ref(fb.db), clean);
        }).catch(function (e) { throw translateError(e); });
      },
      // Firebase 的 push key 依時間排序，當中獎紀錄 id 剛好
      newId: function () { return fb ? fb.dbMod.push(fb.dbMod.ref(fb.db, R + "/draws")).key : Date.now().toString(36); }
    };
    return api;
  }

  var backend = mode === "firebase" ? createFirebaseBackend() : createLocalBackend();

  // ---------- 共用的小工具 ----------
  var DEFAULT_SETTINGS = { prize: "幸運獎", count: 1, version: 0, updatedAt: 0, tier: "normal", prizeId: "", unique: "ticket" };
  // 特效等級：五級，越高鋪陳越長、光越亮、爆發越大（設計參考遊戲抽卡的「稀有度分級」）
  // [代號, 名稱, 說明]；設定頁的下拉選單也用這份清單產生
  var TIER_LIST = [
    ["normal", "普通獎", "約 3 秒・金光掃過＋點點星光"],
    ["small", "小獎", "約 4.5 秒・金色星雨＋兩側彩帶"],
    ["medium", "中獎", "約 6 秒・神秘禮盒開啟＋放射光芒"],
    ["big", "大獎", "約 7.5 秒・全場暗場聚光＋逐碼重擊＋金色煙火"],
    ["super", "超級大獎", "約 11 秒・全場倒數＋探照燈＋逐碼揭曉＋煙火金幣雨"]
  ];
  var TIERS = {};
  TIER_LIST.forEach(function (t) { TIERS[t[0]] = { label: t[1], desc: t[2] }; });
  // 舊版三級的代號：bonus（驚喜）→ 中獎、grand（震撼）→ 超級大獎
  var TIER_ALIAS = { bonus: "medium", grand: "super" };
  function normTier(t) { t = TIER_ALIAS[t] || t; return TIERS[t] ? t : "normal"; }

  function normalizeSettings(s) {
    s = s || {};
    var count = Math.floor(Number(s.count));
    return {
      prize: String(s.prize || "").trim().slice(0, 30) || DEFAULT_SETTINGS.prize,
      count: count >= 1 && count <= 999 ? count : 1,
      version: Number(s.version) || 0,
      updatedAt: Number(s.updatedAt) || 0,
      tier: normTier(s.tier),
      prizeId: typeof s.prizeId === "string" ? s.prizeId : "",
      // 重複中獎規則：ticket＝每張券各自可中（以序號判斷，原版做法）；person＝同一個姓名只能中一次
      unique: s.unique === "person" ? "person" : "ticket"
    };
  }
  // 獎項清單 {id: {name, total, tier, order}} → 陣列，依 order 排
  function prizesToList(obj) {
    obj = obj || {};
    return Object.keys(obj).map(function (id) {
      var p = obj[id] || {};
      return { id: id, name: String(p.name || ""), total: Math.max(0, Math.floor(Number(p.total) || 0)), tier: normTier(p.tier), order: Number(p.order) || 0 };
    }).sort(function (a, b) { return a.order - b.order; });
  }
  // 還能被抽的名單（抽獎頁抽人、設定頁顯示剩餘人數共用，兩邊才會一致）
  //   ticket：序號抽過就不再抽（原版做法）；person：同一個姓名抽過就整個人不再抽
  //   取消資格的人也不會再被抽到（不然補抽可能又抽到同一個沒到場的人）
  function eligiblePool(participants, draws, unique) {
    var wonNum = {}, wonName = {};
    draws.forEach(function (d) { wonNum[d.number] = true; wonName[d.name] = true; });
    return participants.filter(function (p) {
      return !wonNum[p.number] && !(unique === "person" && wonName[p.name]);
    });
  }
  // 某獎項已用掉的名額：取消資格的不算（可以補抽）
  function usedOf(prizeId, draws) {
    return draws.filter(function (d) { return d.prizeId === prizeId && d.status !== "cancelled"; }).length;
  }
  // roster 物件 {序號: {name, at}} → 陣列，依加入順序
  function rosterToList(obj) {
    obj = obj || {};
    return Object.keys(obj).map(function (num) {
      return { number: num, name: (obj[num] && obj[num].name) || "", at: (obj[num] && obj[num].at) || 0 };
    }).sort(function (a, b) { return a.at - b.at || (a.number < b.number ? -1 : 1); });
  }
  // draws 物件 {id: {...}} → 陣列，新的在前（同一輪依抽出順序 seq）
  function drawsToList(obj) {
    obj = obj || {};
    return Object.keys(obj).map(function (id) {
      var d = obj[id] || {};
      // claimed：兌獎核對頁打勾後寫入 {at, by}，沒有就是還沒兌獎
      return { id: id, name: d.name || "", number: d.number || "", prize: d.prize || "", batch: d.batch || 0, time: d.time || 0, seq: d.seq || 0, claimed: d.claimed || null,
        // prizeId/tier：抽出時對應的獎項清單項目與特效；status：kept＝未到場保留、cancelled＝取消資格
        prizeId: d.prizeId || "", tier: normTier(d.tier), status: d.status || "",
        redrawn: !!d.redrawn }; // 取消資格後已經補抽過（設定頁不再顯示補抽按鈕）
    }).sort(function (a, b) { return b.batch - a.batch || a.seq - b.seq; });
  }
  function isValidLotteryNumber(s) {
    if (!/^\d{5}$/.test(s)) return false;
    var v = Number(s);
    return v >= 30001 && v <= 99999;
  }

  window.LotteryStore = {
    mode: mode,
    room: room,
    R: R,
    P: P,
    init: backend.init,
    onAuth: backend.onAuth,
    signIn: backend.signIn,
    signOut: backend.signOut,
    OWNER_EMAIL: OWNER_EMAIL,
    emailKey: emailKey,
    isOwnerEmail: isOwnerEmail,
    page: page,
    PAGE_NAMES: PAGE_NAMES,
    deniedMessage: function () { return deniedMsg; },
    watch: backend.watch,
    get: backend.get,
    onConnection: backend.onConnection,
    getPublic: backend.getPublic,
    commit: backend.commit,
    newId: backend.newId,
    DEFAULT_SETTINGS: DEFAULT_SETTINGS,
    normalizeSettings: normalizeSettings,
    rosterToList: rosterToList,
    prizesToList: prizesToList,
    usedOf: usedOf,
    eligiblePool: eligiblePool,
    TIERS: TIERS,
    TIER_LIST: TIER_LIST,
    normTier: normTier,
    drawsToList: drawsToList,
    isValidLotteryNumber: isValidLotteryNumber
  };
})();
