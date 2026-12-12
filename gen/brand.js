// Dựng ảnh thương hiệu từ logo hướng A (Compa-G) của người dùng.
// node gen/brand.js <scratchpad>
// favicon.svg = file gốc của người dùng, chép nguyên văn. PNG dựng từ app-navy.svg (cùng hình học, cùng màu).
const { chromium } = require('playwright');
const fs = require('fs');
const S = process.argv[2];
const LOGO = S + '/user_icons/geometry-studio-icons/logo/a-compa-g/';
const O = S + '/build/src/overlay/assets/';
const read = f => fs.readFileSync(LOGO + f, 'utf8');
const lockup = fs.readFileSync(S + '/scripts/p2/lockup.inline.svg', 'utf8');

fs.copyFileSync(LOGO + 'favicon.svg', O + 'favicon.svg');

// iOS và Android tự bo góc/cắt hình: ảnh cho hai nơi này phải tràn nền xanh, không tự bo.
const fullBleed = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="100%" height="100%"><rect width="64" height="64" fill="#16275E"/><g transform="translate(32 32) scale(.78) translate(-32 -32)"><path d="M46.86 18.62A20 20 0 1 0 52 32L32 32" fill="none" stroke="#FFFFFF" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><circle cx="32" cy="32" r="4.8" fill="#FFFFFF"/><circle cx="46.86" cy="18.62" r="5.2" fill="#FF6152"/></g></svg>`;
const rounded = read('app-navy.svg').replace('width="64" height="64"', 'width="100%" height="100%"');

(async () => {
  const b = await chromium.launch();
  async function shot(size, svg, out, transparent) {
    const p = await b.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 });
    await p.setContent(`<style>html,body{margin:0;background:transparent}svg{display:block}</style>${svg}`);
    await p.screenshot({ path: out, omitBackground: !!transparent });
    await p.close();
  }
  await shot(192, rounded, O + 'icon-192.png', true);
  await shot(512, rounded, O + 'icon-512.png', true);
  await shot(180, fullBleed, O + 'apple-touch-icon.png', false);
  await shot(512, fullBleed, O + 'icon-maskable-512.png', false);

  // Ảnh chia sẻ 1200x630: lockup của người dùng + một bài toán đang dở (đường cao chưa kẻ xong)
  const crimson = 'file://' + S + '/build/geometry-studio-dist/assets/fonts/CrimsonPro-Italic.woff';
  const p = await b.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  await p.setContent(`<style>
    @font-face{font-family:"Crimson Pro";font-style:italic;src:url(${crimson}) format("woff")}
    html,body{margin:0}
    body{width:1200px;height:630px;background:#F3F5F9;position:relative;overflow:hidden;font-family:"FreeSans","Roboto",Arial,sans-serif;color:#101B36}
    .sheet{position:absolute;left:56px;top:56px;right:56px;bottom:56px;background:#fff;border:2px solid #D9DFE9;border-radius:8px;box-shadow:0 18px 36px -18px rgba(16,27,54,.4);
      background-image:linear-gradient(#E2E8F1 2px,transparent 2px),linear-gradient(90deg,#E2E8F1 2px,transparent 2px);background-size:40px 40px;background-position:-1px -1px}
    .panel{position:absolute;left:0;top:0;bottom:0;width:520px;background:#fff;border-right:2px solid #D9DFE9;border-radius:8px 0 0 8px;padding:56px 48px}
    .lk{display:block;height:64px;width:auto;color:#16275E}
    .lk-dot{fill:#D8372B}
    h1{margin:64px 0 0;font-size:56px;line-height:1.12;font-weight:700;letter-spacing:-.5px}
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
      ${lockup}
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
  await p.waitForTimeout(500);
  await p.screenshot({ path: O + 'og-image.png' });
  await b.close();
  console.log('ok');
})();
