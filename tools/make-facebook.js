/**
 * Builds the Facebook page kit into promo/facebook/.
 *
 *   profile.png      1080x1080  page picture; Facebook crops it to a circle
 *   cover.png        1640x624   page cover; shown 820x312 on desktop and
 *                               roughly the middle 78% on phones
 *   post-*.jpg/png   1080x1350  feed posts (4:5)
 *
 * Same brand constants and fonts as make-carousels.js. Output is gitignored.
 *
 *   NODE_PATH=<elevven-web>/scripts/node_modules node tools/make-facebook.js
 */
const sharp = require('sharp');
const fs = require('fs');
const path = require('path');
const photos = require('./process-photos');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'promo', 'facebook');

const B = {
	name: "The Faie's House",
	kicker: 'CAKES · SNACKS · DECOR',
	phone: '0911 518 4343',
	site: 'thefaieshouse.github.io',
	purple: '#800080', deep: '#4d004d', bright: '#b03cb0', mint: '#d6e9dc', cream: '#fffdd0',
	serif: 'Georgia, serif', sans: 'Segoe UI, sans-serif',
};

const ICON = fs.readFileSync(path.join(ROOT, 'assets', 'favicon.svg'), 'utf8')
	.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/'/g, '&#39;');
const text = (s, o) => `<text x="${o.x}" y="${o.y}" font-family="${o.f || B.sans}" font-size="${o.size}" font-weight="${o.w || 400}" fill="${o.fill || '#fff'}" fill-opacity="${o.op || 1}" text-anchor="${o.a || 'start'}" ${o.ls ? `letter-spacing="${o.ls}"` : ''}>${esc(s)}</text>`;
const lines = (arr, o) => arr.map((l, i) => text(l, { ...o, y: o.y + i * o.size * (o.lead || 1.14) })).join('');

const defs = `<defs>
	<linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
		<stop offset="0%" stop-color="${B.deep}"/><stop offset="55%" stop-color="${B.purple}"/><stop offset="100%" stop-color="${B.bright}"/>
	</linearGradient>
	<radialGradient id="g1" cx="15%" cy="10%" r="70%"><stop offset="0%" stop-color="${B.mint}" stop-opacity="0.34"/><stop offset="100%" stop-color="${B.mint}" stop-opacity="0"/></radialGradient>
	<radialGradient id="g2" cx="90%" cy="90%" r="60%"><stop offset="0%" stop-color="${B.cream}" stop-opacity="0.26"/><stop offset="100%" stop-color="${B.cream}" stop-opacity="0"/></radialGradient>
	<linearGradient id="scrim" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${B.deep}" stop-opacity="0"/><stop offset="45%" stop-color="${B.deep}" stop-opacity="0.55"/><stop offset="100%" stop-color="${B.deep}" stop-opacity="0.95"/></linearGradient>
	<linearGradient id="topscrim" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${B.deep}" stop-opacity="0.75"/><stop offset="100%" stop-color="${B.deep}" stop-opacity="0"/></linearGradient>
</defs>`;

const backdrop = (w, h) => `<rect width="${w}" height="${h}" fill="url(#bg)"/><rect width="${w}" height="${h}" fill="url(#g1)"/><rect width="${w}" height="${h}" fill="url(#g2)"/>`;
const icon = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s / 64})">${ICON}</g>`;
const wordmark = (x, y, s) => icon(x, y, s)
	+ text(B.name, { x: x + s * 1.32, y: y + s * 0.42, size: s * 0.36, w: 700, f: B.serif })
	+ text(B.kicker, { x: x + s * 1.32, y: y + s * 0.78, size: s * 0.21, w: 600, op: 0.78, ls: s * 0.05 });

function photo(slug, w, h) {
	for (const [file, entry] of Object.entries(photos.MANIFEST)) {
		if (entry.slug !== slug || entry.skip) continue;
		const src = path.join(photos.SRC, file);
		if (!fs.existsSync(src)) continue;
		return photos.applyTreatment(
			sharp(src).rotate().resize(w, h, { fit: 'cover', position: sharp.strategy.attention }),
			Object.assign({}, photos.DEFAULT, entry),
		).sharpen({ sigma: 1.0 }).png().toBuffer();
	}
	throw new Error(`no photo for slug ${slug}`);
}

const roundMask = (w, h, r) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="${w}" height="${h}" rx="${r}" fill="#fff"/></svg>`);
async function tile(slug, w, h, r) {
	return sharp(await photo(slug, w, h)).composite([{ input: roundMask(w, h, r), blend: 'dest-in' }]).png().toBuffer();
}
const flat = (w, h) => sharp({ create: { width: w, height: h, channels: 4, background: B.deep } });
const svgLayer = (w, h, body) => ({ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${defs}${body}</svg>`) });

async function profile() {
	const s = 1080, c = s / 2;
	// Everything sits inside the circle Facebook crops to (radius 540). The
	// rings frame the name so the crop looks designed rather than cut.
	const dot = (x, y, r, o) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${B.cream}" fill-opacity="${o}"/>`;
	const body = backdrop(s, s)
		+ `<circle cx="${c}" cy="${c}" r="505" fill="none" stroke="${B.cream}" stroke-opacity="0.55" stroke-width="4"/>`
		+ `<circle cx="${c}" cy="${c}" r="480" fill="none" stroke="${B.mint}" stroke-opacity="0.3" stroke-width="2"/>`
		+ dot(c - 230, 250, 9, 0.9) + dot(c, 215, 14, 1) + dot(c + 230, 250, 9, 0.9)
		+ text('THE', { x: c, y: 340, size: 46, w: 600, fill: B.cream, op: 0.95, ls: 18, a: 'middle' })
		+ text("Faie's", { x: c, y: 520, size: 190, w: 700, f: B.serif, a: 'middle' })
		+ text('House', { x: c, y: 695, size: 190, w: 700, f: B.serif, fill: B.cream, a: 'middle' })
		+ `<line x1="${c - 250}" y1="765" x2="${c - 60}" y2="765" stroke="${B.cream}" stroke-opacity="0.6" stroke-width="3"/>`
		+ `<line x1="${c + 60}" y1="765" x2="${c + 250}" y2="765" stroke="${B.cream}" stroke-opacity="0.6" stroke-width="3"/>`
		+ dot(c, 765, 8, 0.9)
		+ text('CAKES · SNACKS · DECOR', { x: c, y: 830, size: 34, w: 600, op: 0.85, ls: 7, a: 'middle' });
	await flat(s, s).composite([svgLayer(s, s, body)])
		.png({ compressionLevel: 9 }).toFile(path.join(OUT, 'profile.png'));
}

async function cover() {
	const w = 1640, h = 624;
	const tw = 200, th = 330, ty = 150, r = 26;
	// Phones show roughly x 180-1460, desktop all of it, and the profile
	// picture covers the lower-left corner on desktop. Everything that must
	// be read sits inside x 240-1400 and above y 480.
	const slugs = ['red-velvet-cake', 'cupcakes-buttercream', 'meat-pies'];
	const x0 = 1440 - tw * 3 - 20 * 2;
	const tiles = await Promise.all(slugs.map(s => tile(s, tw, th, r)));
	const body = backdrop(w, h)
		+ text(B.kicker, { x: 250, y: 190, size: 24, w: 700, op: 0.8, ls: 4 })
		+ lines(['Cakes, snacks and', 'celebrations'], { x: 250, y: 262, size: 56, w: 700, f: B.serif, lead: 1.1 })
		+ text('Baked to order in Abuja', { x: 250, y: 392, size: 28, op: 0.85 })
		+ `<rect x="250" y="436" width="330" height="56" rx="28" fill="#25d366"/>`
		+ text(`WhatsApp ${B.phone}`, { x: 415, y: 473, size: 24, w: 700, fill: '#062b16', a: 'middle' });
	await flat(w, h).composite([
		svgLayer(w, h, body),
		...tiles.map((t, i) => ({ input: t, left: x0 + i * (tw + 20), top: ty + (i === 1 ? 40 : 0) })),
	]).png({ compressionLevel: 9 }).toFile(path.join(OUT, 'cover.png'));
}

const W = 1080, H = 1350, PAD = 80;

async function postPhoto(name, slug, headline, sub) {
	const cArr = headline, bot = H - 100, size = 84;
	const blockTop = bot - 80 - size * 0.82 - (cArr.length - 1) * size * 1.12;
	const body = `<rect y="${H * 0.42}" width="${W}" height="${H * 0.58}" fill="url(#scrim)"/><rect width="${W}" height="${H * 0.22}" fill="url(#topscrim)"/>`
		+ wordmark(PAD, 80, 108)
		+ lines(cArr, { x: PAD, y: blockTop + size * 0.82, size, w: 700, f: B.serif, lead: 1.12 })
		+ text(sub, { x: PAD, y: bot - 4, size: 38, op: 0.86 });
	await (await photo(slug, W, H).then(b => sharp(b)))
		.composite([svgLayer(W, H, body)]).jpeg({ quality: 90, mozjpeg: true })
		.toFile(path.join(OUT, `${name}.jpg`));
}

async function postSteps() {
	const steps = [
		['Tell us what you need', 'Occasion, date, guest count and design ideas'],
		['Get your quote', 'A clear price for exactly what you need'],
		['Secure the date', 'A deposit books your order or event'],
		['Delivery and setup', 'Pick up, or we deliver and decorate'],
	];
	let body = backdrop(W, H) + wordmark(PAD, 80, 108)
		+ lines(['How to order'], { x: PAD, y: 330, size: 92, w: 700, f: B.serif });
	steps.forEach(([t, s], i) => {
		const y = 440 + i * 168;
		body += `<circle cx="${PAD + 40}" cy="${y + 40}" r="40" fill="${B.cream}"/>`
			+ text(String(i + 1), { x: PAD + 40, y: y + 56, size: 44, w: 700, f: B.serif, fill: B.purple, a: 'middle' })
			+ text(t, { x: PAD + 120, y: y + 36, size: 46, w: 700, f: B.serif })
			+ text(s, { x: PAD + 120, y: y + 84, size: 32, op: 0.82 });
	});
	body += `<rect x="${PAD}" y="${H - 200}" width="${W - PAD * 2}" height="104" rx="52" fill="#25d366"/>`
		+ text(`Message ${B.phone} on WhatsApp`, { x: W / 2, y: H - 200 + 67, size: 42, w: 700, fill: '#062b16', a: 'middle' });
	await flat(W, H).composite([svgLayer(W, H, body)]).png({ compressionLevel: 9 }).toFile(path.join(OUT, 'post-how-to-order.png'));
}

async function postGrid() {
	const gw = (W - PAD * 2 - 24) / 2, gh = 340, r = 28;
	const slugs = ['chin-chin-packs', 'meat-pies', 'cupcakes-buttercream', 'graduation-cake'];
	const tiles = await Promise.all(slugs.map(s => tile(s, Math.round(gw), gh, r)));
	const top = 485;
	const body = backdrop(W, H) + wordmark(PAD, 80, 108)
		+ lines(['Small chops,', 'pies and cakes'], { x: PAD, y: 290, size: 84, w: 700, f: B.serif, lead: 1.1 })
		+ text('Made in any quantity', { x: PAD, y: 475, size: 38, op: 0.86 })
		+ text(`Order on WhatsApp  ${B.phone}`, { x: W / 2, y: H - 80, size: 38, w: 700, a: 'middle' });
	await flat(W, H).composite([
		svgLayer(W, H, body),
		...tiles.map((t, i) => ({ input: t, left: Math.round(PAD + (i % 2) * (gw + 24)), top: top + 24 + Math.floor(i / 2) * (gh + 24) })),
	]).png({ compressionLevel: 9 }).toFile(path.join(OUT, 'post-menu-grid.png'));
}

module.exports = { B, defs, backdrop, icon, text, lines, photo, tile, flat, svgLayer, esc, W, H, PAD, OUT, postPhoto };

if (require.main === module) (async () => {
	fs.mkdirSync(OUT, { recursive: true });
	await profile();
	await cover();
	await postPhoto('post-custom-cakes', 'red-velvet-cake', ['Your cake,', 'your colours'], 'Customised cakes, baked to order in Abuja');
	await postGrid();
	await postSteps();
	await postPhoto('post-cupcakes', 'cupcakes-buttercream', ['Boxed and', 'ready to gift'], 'Buttercream cupcakes, any occasion');
	fs.readdirSync(OUT).forEach(f => console.log(f));
})();
