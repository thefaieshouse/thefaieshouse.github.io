/**
 * Regenerates assets/og.png — the 1200x630 image WhatsApp, Facebook and
 * Instagram show when someone shares the site link.
 *
 * Needs `sharp`. There is no package.json here on purpose: the studio's
 * generator folder already has it installed, so run this with NODE_PATH
 * pointed at it.
 *
 *   NODE_PATH=<elevven-web>/tools/node_modules node tools/generate-og.js
 *
 * Re-run it after changing the business name, tagline or phone number.
 */
const sharp = require('sharp');
const path = require('path');

const OUT = path.resolve(__dirname, '..', 'assets', 'og.png');

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <linearGradient id="ink" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0f766e"/>
      <stop offset="100%" stop-color="#7c3aed"/>
    </linearGradient>
    <radialGradient id="tealGlow" cx="12%" cy="8%" r="62%">
      <stop offset="0%" stop-color="#14b8a6" stop-opacity="0.28"/>
      <stop offset="100%" stop-color="#14b8a6" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="purpleGlow" cx="94%" cy="14%" r="58%">
      <stop offset="0%" stop-color="#7c3aed" stop-opacity="0.22"/>
      <stop offset="100%" stop-color="#7c3aed" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="mark" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#14b8a6"/>
      <stop offset="55%" stop-color="#0f766e"/>
      <stop offset="100%" stop-color="#7c3aed"/>
    </linearGradient>
  </defs>

  <rect width="1200" height="630" fill="#ffffff"/>
  <rect width="1200" height="630" fill="url(#tealGlow)"/>
  <rect width="1200" height="630" fill="url(#purpleGlow)"/>
  <rect x="0" y="606" width="1200" height="24" fill="url(#ink)"/>

  <rect x="80" y="72" width="76" height="76" rx="22" fill="url(#mark)"/>
  <text x="118" y="126" text-anchor="middle" font-family="Georgia, serif" font-size="46" font-weight="700" fill="#ffffff">F</text>
  <text x="176" y="106" font-family="Segoe UI, sans-serif" font-size="26" font-weight="600" fill="#0a4f4a" letter-spacing="3">CAKES &#183; SNACKS &#183; DECOR</text>
  <text x="176" y="140" font-family="Segoe UI, sans-serif" font-size="24" fill="#5b7370">Abuja, Nigeria</text>

  <text x="80" y="286" font-family="Georgia, serif" font-size="74" font-weight="700" fill="#10221f" letter-spacing="-1">The Faie&#8217;s House</text>
  <text x="80" y="372" font-family="Segoe UI, sans-serif" font-size="36" fill="#5b7370">Cakes, snacks and celebrations made beautiful.</text>

  <g font-family="Segoe UI, sans-serif" font-size="24" font-weight="600">
    <rect x="80" y="426" width="268" height="60" rx="30" fill="#e6f6f4" stroke="#d9ece9"/>
    <text x="214" y="464" text-anchor="middle" fill="#0a4f4a">Custom cakes</text>
    <rect x="368" y="426" width="300" height="60" rx="30" fill="#f1eaff" stroke="#e0d3ff"/>
    <text x="518" y="464" text-anchor="middle" fill="#5b21b6">Snacks &amp; small chops</text>
    <rect x="688" y="426" width="300" height="60" rx="30" fill="#e6f6f4" stroke="#d9ece9"/>
    <text x="838" y="464" text-anchor="middle" fill="#0a4f4a">Event decoration</text>
  </g>

  <text x="80" y="556" font-family="Segoe UI, sans-serif" font-size="28" font-weight="600" fill="#0f766e">WhatsApp 0911 518 4343</text>
  <text x="1120" y="556" text-anchor="end" font-family="Segoe UI, sans-serif" font-size="26" fill="#5b7370">thefaieshouse.github.io</text>
</svg>`;

sharp(Buffer.from(svg))
  .png({ compressionLevel: 9 })
  .toFile(OUT)
  .then(info => console.log(`wrote ${OUT} (${info.width}x${info.height}, ${Math.round(info.size / 1024)} KB)`))
  .catch(err => {
    console.error(err.message);
    process.exit(1);
  });
