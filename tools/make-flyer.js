/**
 * Builds a printable A4 sheet of 18 cut-out cards, three per row and six per column, each with an
 * ad line, a QR code to the website and the WhatsApp number.
 *
 *   promo/print/cutouts.html                       the layout (open to preview)
 *   promo/print/the-faies-house-cutouts-a4.pdf     the file to print
 *
 * The page is laid out in HTML and printed to PDF by headless Chrome, so the
 * text and the QR codes stay vector and the Windows fonts (Georgia, Segoe UI)
 * are embedded. Cards sit inside a 10mm margin because most home printers
 * cannot print to the paper edge, and each card's colour panel is inset 3mm
 * from its cut line so a slightly crooked cut still looks deliberate.
 *
 * After printing, the script reads every QR code back off a rendered image
 * with jsQR, so a code that would not scan fails the build instead of the
 * print run.
 *
 *   NODE_PATH=<elevven-web>/scripts/node_modules node tools/make-flyer.js
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { pathToFileURL } = require('url');
const QRCode = require('qrcode');
const sharp = require('sharp');
const jsQR = require('jsqr');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'promo', 'print');
const HTML = path.join(OUT, 'cutouts.html');
const PDF = path.join(OUT, 'the-faies-house-cutouts-a4.pdf');

const URL = 'https://thefaieshouse.github.io/';
const PHONE = '0911 518 4343';

// Nine different lines, each used twice on the sheet, so a stack of cut cards
// is not one ad repeated.
// No prices or offers: the business quotes per order.
const CARDS = [
	{ h: 'Cakes for every celebration', s: 'Birthdays, weddings and graduations, baked to order in Abuja.' },
	{ h: 'Small chops your guests will remember', s: 'Puff-puff, samosa, spring rolls, meat pies and more.' },
	{ h: 'We decorate. You celebrate.', s: 'Balloons, backdrops and full venue styling.' },
	{ h: 'One message. The whole party sorted.', s: 'Cake, small chops and decor from one team.' },
	{ h: 'Your colours. Your design. Your cake.', s: 'Send us a photo and we bring it to life.' },
	{ h: 'Treats worth sharing', s: 'Cupcakes and chin-chin, boxed and ready to gift.' },
	{ h: 'Planning a wedding?', s: 'Cake, dessert table, small chops and decor, styled to your theme.' },
	{ h: 'Life is short. Order the cake.', s: 'Message us on WhatsApp and we will take it from there.' },
	{ h: 'Fresh from our oven to your party', s: 'Cakes and small chops, made for your date.' },
];

// Sheet geometry in mm. 3 across and 6 down: 18 cards of about 63 x 45mm,
// close to business-card size, inside the printable margin.
const PAGE = { w: 210, h: 297 };
const MARGIN = { x: 10, y: 12 };
const COLS = 3, ROWS = 6;
const CARD = { w: (PAGE.w - MARGIN.x * 2) / COLS, h: (PAGE.h - MARGIN.y * 2) / ROWS };
const SLOTS = COLS * ROWS;

// Which ad goes in slot i. The second pass through the nine lines starts four
// along, so no card sits directly above the same ad.
const adFor = i => CARDS[(i < CARDS.length ? i : i + 4) % CARDS.length];

function findChrome() {
	const candidates = [
		'C:/Program Files/Google/Chrome/Application/chrome.exe',
		'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
		'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
		'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
		'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
		'/usr/bin/google-chrome', '/usr/bin/chromium',
	];
	const hit = candidates.find(p => fs.existsSync(p));
	if (!hit) throw new Error('Chrome or Edge not found; it is used to print the PDF');
	return hit;
}

/** Headless Chrome with its own throwaway profile, so it never attaches to
 *  a Chrome window the user already has open. */
function chrome(args) {
	const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'faie-chrome-'));
	try {
		execFileSync(findChrome(), ['--headless=new', '--disable-gpu', '--no-first-run', `--user-data-dir=${profile}`, ...args], { stdio: 'pipe', timeout: 60000 });
	} finally {
		fs.rmSync(profile, { recursive: true, force: true });
	}
}

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

async function build() {
	fs.mkdirSync(OUT, { recursive: true });

	// Error correction Q survives a scuffed or slightly smudged print. Deep
	// purple on white keeps the brand colour and still scans: it is the
	// contrast between modules and background that matters, not the hue.
	const qr = await QRCode.toString(URL, { type: 'svg', errorCorrectionLevel: 'Q', margin: 0, color: { dark: '#4d004d', light: '#ffffff' } });
	const logo = 'data:image/svg+xml;base64,' + fs.readFileSync(path.join(ROOT, 'assets', 'favicon.svg')).toString('base64');

	const cards = Array.from({ length: SLOTS }, (_, i) => {
		const c = adFor(i);
		const row = Math.floor(i / COLS), col = i % COLS;
		const tone = (row + col) % 2 ? 'mint' : 'cream';
		return `
		<section class="card ${tone}" style="left:${MARGIN.x + col * CARD.w}mm; top:${MARGIN.y + row * CARD.h}mm">
			<div class="panel">
				<div class="copy">
					<header>
						<img class="logo" src="${logo}" alt="">
						<div class="name">The Faie&rsquo;s House</div>
					</header>
					<h2>${esc(c.h)}</h2>
					<p>${esc(c.s)}</p>
					<div class="wa">WhatsApp ${PHONE}</div>
				</div>
				<div class="scan">
					<div class="qr">${qr}</div>
					<div class="cue">Scan for menu</div>
				</div>
			</div>
		</section>`;
	}).join('');

	// Dashed cut lines on every card edge, carried out into the margin as
	// crop ticks so the outer cuts are easy to line up.
	const xs = Array.from({ length: COLS + 1 }, (_, i) => MARGIN.x + i * CARD.w);
	const ys = Array.from({ length: ROWS + 1 }, (_, i) => MARGIN.y + i * CARD.h);
	const cut = 'stroke="#9c8a9c" stroke-width="0.25" stroke-dasharray="1.6 1.2"';
	const tick = 'stroke="#6f5a6f" stroke-width="0.25"';
	const guides = [
		...xs.map(x => `<line x1="${x}" y1="${MARGIN.y}" x2="${x}" y2="${PAGE.h - MARGIN.y}" ${cut}/><line x1="${x}" y1="${MARGIN.y - 7}" x2="${x}" y2="${MARGIN.y - 2}" ${tick}/><line x1="${x}" y1="${PAGE.h - MARGIN.y + 2}" x2="${x}" y2="${PAGE.h - MARGIN.y + 7}" ${tick}/>`),
		...ys.map(y => `<line x1="${MARGIN.x}" y1="${y}" x2="${PAGE.w - MARGIN.x}" y2="${y}" ${cut}/><line x1="${MARGIN.x - 7}" y1="${y}" x2="${MARGIN.x - 2}" y2="${y}" ${tick}/><line x1="${PAGE.w - MARGIN.x + 2}" y1="${y}" x2="${PAGE.w - MARGIN.x + 7}" y2="${y}" ${tick}/>`),
	].join('');

	const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>The Faie's House cut-out cards</title>
<style>
	@page { size: A4; margin: 0; }
	* { box-sizing: border-box; margin: 0; padding: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
	html, body { width: ${PAGE.w}mm; height: ${PAGE.h}mm; background: #fff; }
	body { position: relative; overflow: hidden; font-family: 'Segoe UI', system-ui, sans-serif; color: #4d004d; }
	.guides { position: absolute; inset: 0; width: ${PAGE.w}mm; height: ${PAGE.h}mm; z-index: 2; pointer-events: none; }
	/* Left of centre, so it sits between crop ticks instead of under one. */
	.hint { position: absolute; top: 4.2mm; left: 16mm; font-size: 6.5pt; color: #6f5a6f; letter-spacing: 0.04em; }

	.card { position: absolute; width: ${CARD.w}mm; height: ${CARD.h}mm; padding: 2.5mm; }
	.panel { width: 100%; height: 100%; border-radius: 3.2mm; padding: 2.8mm 3mm; display: grid; grid-template-columns: 1fr 20mm; gap: 2.4mm; overflow: hidden; }
	.cream .panel { background: #fffdd0; }
	.mint .panel { background: #d6e9dc; }

	/* Business-card size: words on the left, the QR on the right. Nothing
	   here goes below 5pt, the smallest that prints cleanly at home. */
	.copy { display: flex; flex-direction: column; min-width: 0; }
	header { display: flex; align-items: center; gap: 1.3mm; flex: none; }
	.logo { width: 5mm; height: 5mm; border-radius: 25%; flex: none; }
	.name { font-family: Georgia, serif; font-weight: 700; font-size: 7pt; color: #4d004d; white-space: nowrap; }

	h2 { font-family: Georgia, serif; font-weight: 700; font-size: 9.8pt; line-height: 1.08; letter-spacing: -0.01em; color: #4d004d; text-wrap: balance; margin-top: 2mm; flex: none; }
	p { font-size: 6pt; line-height: 1.3; color: #5a465a; margin-top: 1mm; text-wrap: pretty; flex: none; }
	.wa { margin-top: auto; align-self: flex-start; background: #25d366; color: #062b16; font-weight: 700; font-size: 5.8pt; border-radius: 99px; padding: 0.9mm 2.2mm; white-space: nowrap; flex: none; }

	.scan { display: flex; flex-direction: column; align-items: center; justify-content: center; }
	.qr { width: 20mm; height: 20mm; background: #fff; border-radius: 1.8mm; padding: 1.5mm; flex: none; }
	.qr svg { width: 100%; height: 100%; display: block; }
	.cue { font-size: 5.4pt; font-weight: 700; color: #800080; margin-top: 1.1mm; white-space: nowrap; }
</style>
</head>
<body>
	<div class="hint">&#9986;&nbsp; Cut along the dashed lines</div>
	${cards}
	<svg class="guides" viewBox="0 0 ${PAGE.w} ${PAGE.h}" aria-hidden="true">${guides}</svg>
</body>
</html>`;
	fs.writeFileSync(HTML, html);

	chrome(['--no-pdf-header-footer', `--print-to-pdf=${PDF}`, pathToFileURL(HTML).href]);
	return verify();
}

/** Reads the PDF's page box, then renders the same layout at print
 *  resolution and decodes every QR code. */
async function verify() {
	const pdf = fs.readFileSync(PDF).toString('latin1');
	const pages = (pdf.match(/\/Type\s*\/Page[^s]/g) || []).length;
	const box = (pdf.match(/\/MediaBox\s*\[\s*([\d.\s]+)\]/) || [])[1];
	const [, , pw, ph] = (box || '').trim().split(/\s+/).map(Number);
	const a4 = Math.abs(pw - 595.28) < 2 && Math.abs(ph - 841.89) < 2;

	// 300 dpi is what a home printer actually lays down, so decoding at that
	// resolution is a fair test of the printed code.
	const DPI = 300, pxPerMm = DPI / 25.4;
	const shot = path.join(os.tmpdir(), `faie-cutouts-${process.pid}.png`);
	chrome(['--hide-scrollbars', `--window-size=${Math.round(PAGE.w / 25.4 * 96)},${Math.round(PAGE.h / 25.4 * 96)}`, `--force-device-scale-factor=${DPI / 96}`, `--screenshot=${shot}`, pathToFileURL(HTML).href]);

	const results = [];
	for (let i = 0; i < SLOTS; i++) {
		const row = Math.floor(i / COLS), col = i % COLS;
		const left = Math.round((MARGIN.x + col * CARD.w) * pxPerMm), top = Math.round((MARGIN.y + row * CARD.h) * pxPerMm);
		const { data, info } = await sharp(shot)
			.extract({ left, top, width: Math.round(CARD.w * pxPerMm), height: Math.round(CARD.h * pxPerMm) })
			.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
		const code = jsQR(new Uint8ClampedArray(data.buffer, data.byteOffset, data.length), info.width, info.height);
		results.push(code ? code.data : null);
	}
	fs.rmSync(shot, { force: true });

	return { pages, size: [pw, ph], a4, results };
}

build().then(({ pages, size, a4, results }) => {
	console.log(`wrote ${path.relative(ROOT, PDF)}  (${Math.round(fs.statSync(PDF).size / 1024)} KB)`);
	console.log(`pages: ${pages}   size: ${size.join(' x ')} pt ${a4 ? '(A4)' : '(NOT A4)'}`);
	results.forEach((r, i) => console.log(`card ${i + 1}  QR ${r === URL ? 'scans -> ' + r : 'FAILED (' + r + ')'}`));
	const ok = pages === 1 && a4 && results.every(r => r === URL);
	if (!ok) { console.error('\ncheck failed'); process.exit(1); }
}).catch(err => { console.error(err.message); process.exit(1); });
