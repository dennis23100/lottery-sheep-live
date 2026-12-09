/*
 * theme-bg.js — 把節慶背景的 SVG 裝飾放進 <div class="festive-bg">（樣式在 theme.css）。
 * 全部是程式畫的原創圖形：燈籠、梅花枝、回紋角飾、紅金波浪、煙火光點、光暈。
 * 用 JS 產生是為了讓抽獎頁與查詢頁共用同一份，不用各貼一大段 SVG。
 */
(function () {
  "use strict";
  var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // 共用的漸層與圖形（symbol 讓同一朵梅花、同一盞燈籠可以重複使用）
  var defs =
    '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>' +
      '<radialGradient id="fbPetal" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#ffd1dc"/><stop offset="0.55" stop-color="#f05a7e"/><stop offset="1" stop-color="#c8102e"/></radialGradient>' +
      '<radialGradient id="fbPetalRed" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#ff8a80"/><stop offset="0.6" stop-color="#e53935"/><stop offset="1" stop-color="#a50f14"/></radialGradient>' +
      '<radialGradient id="fbLantern" cx="42%" cy="40%" r="65%"><stop offset="0" stop-color="#ffb070"/><stop offset="0.35" stop-color="#f0392b"/><stop offset="1" stop-color="#8f0d10"/></radialGradient>' +
      '<linearGradient id="fbGold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff0b3"/><stop offset="0.5" stop-color="#f5c542"/><stop offset="1" stop-color="#b8860b"/></linearGradient>' +
      '<linearGradient id="fbRedWave" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ef4444"/><stop offset="1" stop-color="#9b1015"/></linearGradient>' +
      '<linearGradient id="fbGoldWave" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe7a0"/><stop offset="1" stop-color="#e0a82e"/></linearGradient>' +
      // 五瓣梅花
      '<symbol id="fbPlum" viewBox="-12 -12 24 24">' +
        '<g fill="url(#fbPetal)"><circle cx="0" cy="-5.4" r="5"/><circle cx="5.1" cy="-1.7" r="5"/><circle cx="3.2" cy="4.4" r="5"/><circle cx="-3.2" cy="4.4" r="5"/><circle cx="-5.1" cy="-1.7" r="5"/></g>' +
        '<circle r="2.6" fill="#ffd76a"/>' +
        '<g fill="#b45309"><circle cx="0" cy="-3.6" r="0.8"/><circle cx="3.4" cy="-1.1" r="0.8"/><circle cx="2.1" cy="2.9" r="0.8"/><circle cx="-2.1" cy="2.9" r="0.8"/><circle cx="-3.4" cy="-1.1" r="0.8"/></g>' +
      '</symbol>' +
      '<symbol id="fbPlumRed" viewBox="-12 -12 24 24">' +
        '<g fill="url(#fbPetalRed)"><circle cx="0" cy="-5.4" r="5"/><circle cx="5.1" cy="-1.7" r="5"/><circle cx="3.2" cy="4.4" r="5"/><circle cx="-3.2" cy="4.4" r="5"/><circle cx="-5.1" cy="-1.7" r="5"/></g>' +
        '<circle r="2.6" fill="#ffe08a"/>' +
      '</symbol>' +
      // 花苞
      '<symbol id="fbBud" viewBox="-6 -6 12 12"><circle r="4.2" fill="url(#fbPetal)"/><path d="M-3 3 Q0 6 3 3" stroke="#6b3e12" stroke-width="1" fill="none"/></symbol>' +
      // 煙火光點：放射線 + 四角星
      '<symbol id="fbBurst" viewBox="-50 -50 100 100"><g stroke="#f5c542" stroke-width="2.2" stroke-linecap="round">' +
        '<path d="M0 -44 V-24 M0 24 V44 M-44 0 H-24 M24 0 H44 M-31 -31 L-18 -18 M18 18 L31 31 M-31 31 L-18 18 M18 -18 L31 -31"/></g>' +
        '<path d="M0 -16 L4 -4 L16 0 L4 4 L0 16 L-4 4 L-16 0 L-4 -4 Z" fill="#ffe08a"/></symbol>' +
    '</defs></svg>';

  // 回紋角飾（左上角的樣子，其他三角用 CSS 鏡像）
  var corner =
    '<svg viewBox="0 0 80 80" fill="none" stroke="url(#fbGold)" stroke-width="3.2" stroke-linecap="square">' +
      '<path d="M6 76 V6 H76"/><path d="M15 66 V15 H66"/>' +
      '<path d="M24 48 V24 H48 V38 H34 V34"/><path d="M15 66 H24 V56"/><path d="M66 15 V24 H56"/>' +
    '</svg>';

  // 燈籠：上蓋、橢圓燈身與金色骨架、下蓋、流蘇；吊線長度由外層高度決定
  function lantern(stringLen) {
    var top = stringLen;
    return '<svg viewBox="0 0 100 ' + (top + 175) + '" preserveAspectRatio="xMidYMin meet">' +
      '<line x1="50" y1="0" x2="50" y2="' + (top + 4) + '" stroke="#8a5a1a" stroke-width="2"/>' +
      '<rect x="34" y="' + top + '" width="32" height="11" rx="3" fill="url(#fbGold)"/>' +
      '<ellipse cx="50" cy="' + (top + 64) + '" rx="46" ry="54" fill="url(#fbLantern)"/>' +
      '<g fill="none" stroke="#f5c542" stroke-width="1.6" opacity="0.75">' +
        '<ellipse cx="50" cy="' + (top + 64) + '" rx="31" ry="54"/><ellipse cx="50" cy="' + (top + 64) + '" rx="14" ry="54"/>' +
        '<line x1="50" y1="' + (top + 10) + '" x2="50" y2="' + (top + 118) + '"/>' +
      '</g>' +
      '<ellipse cx="36" cy="' + (top + 44) + '" rx="10" ry="18" fill="#fff" opacity="0.18"/>' +
      '<rect x="34" y="' + (top + 112) + '" width="32" height="11" rx="3" fill="url(#fbGold)"/>' +
      '<line x1="50" y1="' + (top + 123) + '" x2="50" y2="' + (top + 134) + '" stroke="#b8860b" stroke-width="2"/>' +
      '<circle cx="50" cy="' + (top + 137) + '" r="4.5" fill="url(#fbGold)"/>' +
      '<g stroke="#d62828" stroke-width="2.4" stroke-linecap="round">' +
        '<path d="M44 ' + (top + 141) + ' V' + (top + 172) + ' M48 ' + (top + 141) + ' V' + (top + 175) + ' M52 ' + (top + 141) + ' V' + (top + 175) + ' M56 ' + (top + 141) + ' V' + (top + 172) + '"/>' +
      '</g>' +
    '</svg>';
  }

  // 右上角梅花枝（從右邊伸進畫面）
  var branchTR =
    '<svg viewBox="0 0 360 230" aria-hidden="true">' +
      '<g fill="none" stroke="#6b3e12" stroke-linecap="round">' +
        '<path d="M360 18 C300 30 250 22 200 52 C160 76 120 70 70 96" stroke-width="7"/>' +
        '<path d="M230 40 C215 80 222 120 196 160" stroke-width="4.5"/>' +
        '<path d="M150 72 C130 60 112 40 98 22" stroke-width="3.5"/>' +
        '<path d="M300 26 C290 60 300 90 280 130" stroke-width="3.5"/>' +
      '</g>' +
      '<use href="#fbPlum" x="52" y="80" width="34" height="34"/>' +
      '<use href="#fbPlumRed" x="120" y="52" width="38" height="38"/>' +
      '<use href="#fbPlum" x="88" y="6" width="26" height="26"/>' +
      '<use href="#fbPlumRed" x="184" y="140" width="36" height="36"/>' +
      '<use href="#fbPlum" x="206" y="88" width="28" height="28"/>' +
      '<use href="#fbPlumRed" x="182" y="30" width="30" height="30"/>' +
      '<use href="#fbPlum" x="270" y="118" width="30" height="30"/>' +
      '<use href="#fbPlumRed" x="290" y="58" width="26" height="26"/>' +
      '<use href="#fbBud" x="236" y="14" width="14" height="14"/>' +
      '<use href="#fbBud" x="158" y="96" width="12" height="12"/>' +
      '<use href="#fbBud" x="322" y="20" width="12" height="12"/>' +
    '</svg>';

  // 左下角梅花枝（從左邊伸出，在波浪上方）
  var branchBL =
    '<svg viewBox="0 0 280 170" aria-hidden="true">' +
      '<g fill="none" stroke="#6b3e12" stroke-linecap="round">' +
        '<path d="M0 150 C60 140 100 110 150 104 C190 98 220 70 250 40" stroke-width="6"/>' +
        '<path d="M110 118 C120 90 112 64 128 38" stroke-width="3.5"/>' +
      '</g>' +
      '<use href="#fbPlumRed" x="42" y="118" width="38" height="38"/>' +
      '<use href="#fbPlum" x="132" y="84" width="32" height="32"/>' +
      '<use href="#fbPlumRed" x="112" y="26" width="30" height="30"/>' +
      '<use href="#fbPlum" x="230" y="20" width="30" height="30"/>' +
      '<use href="#fbPlumRed" x="188" y="72" width="28" height="28"/>' +
      '<use href="#fbBud" x="96" y="70" width="12" height="12"/>' +
    '</svg>';

  // 底部波浪：三層紅、金，加金色描邊
  var waves =
    '<svg class="fb-waves" viewBox="0 0 1440 200" preserveAspectRatio="none" aria-hidden="true">' +
      '<path d="M0 92 C220 36 440 150 720 98 C990 48 1210 140 1440 74 V200 H0 Z" fill="url(#fbGoldWave)" opacity="0.6"/>' +
      '<path d="M0 132 C260 76 520 188 820 128 C1080 78 1260 150 1440 116 V200 H0 Z" fill="url(#fbRedWave)"/>' +
      '<path d="M0 126 C260 70 520 182 820 122 C1080 72 1260 144 1440 110" fill="none" stroke="#f5c542" stroke-width="3" vector-effect="non-scaling-stroke"/>' +
      '<path d="M0 168 C300 136 600 200 900 162 C1150 136 1300 172 1440 156 V200 H0 Z" fill="#8f1418" opacity="0.9"/>' +
      '<path d="M0 164 C300 132 600 196 900 158 C1150 132 1300 168 1440 152" fill="none" stroke="#ffd76a" stroke-width="2" opacity="0.8" vector-effect="non-scaling-stroke"/>' +
    '</svg>';

  function build(host) {
    var html = defs +
      '<div class="fb-rays"></div>' +
      '<div class="fb-frame"></div>' +
      '<div class="fb-corner tl">' + corner + '</div><div class="fb-corner tr">' + corner + '</div>' +
      '<div class="fb-corner bl">' + corner + '</div><div class="fb-corner br">' + corner + '</div>' +
      '<div class="fb-branch tr">' + branchTR + '</div>' +
      '<div class="fb-lantern b">' + lantern(40) + '</div>' +
      '<div class="fb-lantern a">' + lantern(90) + '</div>' +
      '<div class="fb-branch bl">' + branchBL + '</div>' +
      waves;
    // 煙火光點：固定幾個位置，錯開閃爍
    [[8, 30, 0], [30, 9, 1.1], [64, 7, 2.2], [92, 52, 0.6], [5, 70, 1.7]].forEach(function (b) {
      html += '<svg class="fb-burst" style="left:' + b[0] + '%;top:' + b[1] + '%;animation-delay:-' + b[2] + 's"><use href="#fbBurst"/></svg>';
    });
    if (!reduced) {
      for (var i = 0; i < 9; i++) {
        var s = 10 + Math.random() * 26;
        var d = 9 + Math.random() * 8;
        html += '<span class="fb-bokeh" style="width:' + s + 'px;height:' + s + 'px;left:' + (Math.random() * 96) + '%;top:' +
          (45 + Math.random() * 50) + '%;animation-duration:' + d + 's;animation-delay:-' + (Math.random() * d) + 's"></span>';
      }
    }
    host.innerHTML = html;
    // 煙火光點的 viewBox 要設在外層 svg 上，<use> 才會等比縮放
    host.querySelectorAll(".fb-burst").forEach(function (svg) { svg.setAttribute("viewBox", "-50 -50 100 100"); });
  }

  document.querySelectorAll(".festive-bg").forEach(build);
})();
