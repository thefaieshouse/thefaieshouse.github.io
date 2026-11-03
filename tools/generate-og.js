/**
 * Regenerates assets/og.png — the 1200x630 image WhatsApp, Facebook and
 * Instagram show when someone shares the site link.
 *
 * Needs `sharp`. There is no package.json here on purpose: the studio's
 * generator folder already has it installed, so run this with NODE_PATH
 * pointed at it.
 *
 *   NODE_PATH=<elevven-web>/scripts/node_modules node tools/generate-og.js
 *
 * Re-run it after changing the business name, tagline or phone number.
 */
const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

const OUT = path.resolve(__dirname, '..', 'assets', 'og.png');

// The brand mark is inlined from the favicon rather than redrawn here, so the
// tab icon, the site header and this card can never drift apart.
const ICON = fs.readFileSync(path.resolve(__dirname, '..', 'assets', 'favicon.svg'), 'utf8')
	.replace(/^[\s\S]*?<svg[^>]*>/, '')
	.replace(/<\/svg>\s*$/, '');

const icon = (x, y, size) => `<g transform="translate(${x} ${y}) scale(${size / 64})">${ICON}</g>`;

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <linearGradient id="ink" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#800080"/>
      <stop offset="100%" stop-color="#d6e9dc"/>
    </linearGradient>
    <radialGradient id="lilacGlow" cx="12%" cy="8%" r="62%">
      <stop offset="0%" stop-color="#d6e9dc" stop-opacity="0.28"/>
      <stop offset="100%" stop-color="#d6e9dc" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="deepGlow" cx="94%" cy="14%" r="58%">
      <stop offset="0%" stop-color="#fffdd0" stop-opacity="0.22"/>
      <stop offset="100%" stop-color="#fffdd0" stop-opacity="0"/>
    </radialGradient>
  </defs>

  <rect width="1200" height="630" fill="#ffffff"/>
  <rect width="1200" height="630" fill="url(#lilacGlow)"/>
  <rect width="1200" height="630" fill="url(#deepGlow)"/>
  <rect x="0" y="606" width="1200" height="24" fill="url(#ink)"/>

  ${icon(80, 72, 76)}
  <text x="176" y="106" font-family="Segoe UI, sans-serif" font-size="26" font-weight="600" fill="#4d004d" letter-spacing="3">CAKES &#183; SNACKS &#183; DECOR</text>
  <text x="176" y="140" font-family="Segoe UI, sans-serif" font-size="24" fill="#6f5a6f">Abuja, Nigeria</text>

  <text x="80" y="286" font-family="Georgia, serif" font-size="74" font-weight="700" fill="#2a0f2a" letter-spacing="-1">The Faie&#8217;s House</text>
  <text x="80" y="372" font-family="Segoe UI, sans-serif" font-size="36" fill="#6f5a6f">Cakes, snacks and celebrations made beautiful.</text>

  <g font-family="Segoe UI, sans-serif" font-size="24" font-weight="600">
    <rect x="80" y="426" width="268" height="60" rx="30" fill="#d6e9dc" stroke="#c9e2d2"/>
    <text x="214" y="464" text-anchor="middle" fill="#4d004d">Custom cakes</text>
    <rect x="368" y="426" width="300" height="60" rx="30" fill="#fffdd0" stroke="#f0e7b8"/>
    <text x="518" y="464" text-anchor="middle" fill="#4d004d">Snacks &amp; small chops</text>
    <rect x="688" y="426" width="300" height="60" rx="30" fill="#d6e9dc" stroke="#c9e2d2"/>
    <text x="838" y="464" text-anchor="middle" fill="#4d004d">Event decoration</text>
  </g>

  <text x="80" y="556" font-family="Segoe UI, sans-serif" font-size="28" font-weight="600" fill="#800080">WhatsApp 0911 518 4343</text>
  <text x="1120" y="556" text-anchor="end" font-family="Segoe UI, sans-serif" font-size="26" fill="#6f5a6f">thefaieshouse.github.io</text>
</svg>`;

sharp(Buffer.from(svg))
  .png({ compressionLevel: 9 })
  .toFile(OUT)
  .then(info => console.log(`wrote ${OUT} (${info.width}x${info.height}, ${Math.round(info.size / 1024)} KB)`))
  .catch(err => {
    console.error(err.message);
    process.exit(1);
  });
