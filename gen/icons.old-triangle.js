const { chromium } = require('playwright');
const fs = require('fs');
const S = process.argv[2];
const svg = (rx) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="100%" height="100%"><rect width="64" height="64" rx="${rx}" fill="#1D3A9E"/><path d="M14 48 L50 48 L22 16 Z" fill="none" stroke="#fff" stroke-width="4" stroke-linejoin="round"/><circle cx="14" cy="48" r="5" fill="#fff"/><circle cx="50" cy="48" r="5" fill="#fff"/><circle cx="22" cy="16" r="5.5" fill="#E5483C" stroke="#fff" stroke-width="2.5"/></svg>`;
(async () => {
  const b = await chromium.launch();
  async function shot(size, rx, out) {
    const p = await b.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 });
    await p.setContent(`<style>html,body{margin:0;background:transparent}</style>${svg(rx)}`);
    await p.screenshot({ path: out, omitBackground: true });
    await p.close();
  }
  const o = S + '/build/src/overlay/assets/';
  await shot(192, 10, o + 'icon-192.png');
  await shot(512, 10, o + 'icon-512.png');
  await shot(180, 0, o + 'apple-touch-icon.png');
  // ảnh chia sẻ 1200x630: một bài toán đang dở, thay cho ảnh minh họa chung chung
  const crimson = 'file://' + S + '/build/geometry-studio-dist/assets/fonts/CrimsonPro-Italic.woff';
  const p = await b.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  await p.setContent(`<style>
    @font-face{font-family:"Crimson Pro";font-style:italic;src:url(${crimson}) format("woff")}
    html,body{margin:0}
    body{width:1200px;height:630px;background:#F3F5F9;position:relative;overflow:hidden;font-family:"FreeSans","Roboto",Arial,sans-serif;color:#101B36}
    .sheet{position:absolute;left:56px;top:56px;right:56px;bottom:56px;background:#fff;border:2px solid #D9DFE9;border-radius:8px;box-shadow:0 18px 36px -18px rgba(16,27,54,.4);
      background-image:linear-gradient(#E2E8F1 2px,transparent 2px),linear-gradient(90deg,#E2E8F1 2px,transparent 2px);background-size:40px 40px;background-position:-1px -1px}
    .panel{position:absolute;left:0;top:0;bottom:0;width:520px;background:#fff;border-right:2px solid #D9DFE9;border-radius:8px 0 0 8px;padding:56px 48px}
    .logo{display:flex;align-items:center;gap:20px}
    .logo svg{width:72px;height:72px}
    .wm{font-size:40px;font-weight:700;letter-spacing:-.2px}
    h1{margin:56px 0 0;font-size:56px;line-height:1.12;font-weight:700;letter-spacing:-.5px}
    p{margin:28px 0 0;font-size:28px;line-height:1.45;color:#4F5B75}
    .bar{position:absolute;left:0;bottom:0;height:10px;width:520px;background:#C8281E;border-radius:0 0 0 8px}
    svg.fig{position:absolute;left:520px;top:0;width:600px;height:518px}
    .fig .ink{fill:none;stroke:#16275E;stroke-width:4;stroke-linejoin:round}
    .fig .tint{fill:#16275E;fill-opacity:.1}
    .fig .pen{fill:none;stroke:#C8281E;stroke-width:4;stroke-dasharray:12 9}
    .fig .arc{fill:none;stroke:#16275E;stroke-width:3}
    .fig .sq{fill:none;stroke:#C8281E;stroke-width:3}
    .fig text{font-family:"Crimson Pro",Georgia,serif;font-style:italic;font-size:44px;fill:#16275E}
    .fig text.r{fill:#C8281E}
  </style>
  <div class="sheet">
    <div class="panel">
      <div class="logo">${svg(10)}<div class="wm">Geometry Studio</div></div>
      <h1>Vẽ hình, xuất TikZ</h1>
      <p>Dựng hình phẳng, đồ thị, hình không gian và bảng biến thiên cho phiếu học tập.</p>
      <div class="bar"></div>
    </div>
    <svg class="fig" viewBox="0 0 600 518">
      <path class="tint" d="M70 400 L520 400 L210 110 Z"/>
      <path class="ink" d="M70 400 L520 400 L210 110 Z"/>
      <path class="pen" d="M210 110 L210 400"/>
      <path class="sq" d="M210 372 L238 372 L238 400"/>
      <path class="arc" d="M110 400 A40 40 0 0 0 92 366"/>
      <circle cx="70" cy="400" r="9" fill="#16275E"/><circle cx="520" cy="400" r="9" fill="#16275E"/><circle cx="210" cy="110" r="9" fill="#16275E"/>
      <circle cx="210" cy="400" r="9" fill="#fff" stroke="#C8281E" stroke-width="4"/>
      <text x="34" y="446">A</text><text x="534" y="446">B</text><text x="196" y="88">C</text><text class="r" x="222" y="440">H</text>
    </svg>
  </div>`);
  await p.waitForTimeout(400);
  await p.screenshot({ path: o + 'og-image.png' });
  await b.close();
})();
