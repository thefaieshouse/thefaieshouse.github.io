/**
 * Builds the promotional carousels from the processed photos.
 *
 * Three formats, because they get posted in different places and cropping a
 * square to fit a Status slot wastes half the screen:
 *
 *   feed    1080x1350  Instagram and Facebook feed
 *   square  1080x1080  WhatsApp Status images, Facebook, profile grids
 *   status  1080x1920  WhatsApp and Instagram Status, full screen
 *
 * Output lands in promo/<format>/, which is gitignored. These are marketing
 * files the client downloads and posts; GitHub Pages publishes this repo's
 * root, so committing 1080x1920 PNGs would push them onto the live site for
 * no reason. Re-run the script whenever the photos or copy change.
 *
 * Text is drawn as SVG and rasterised by sharp, so it uses fonts installed on
 * this machine rather than the site's webfonts. Georgia stands in for Fraunces
 * and Segoe UI for Plus Jakarta Sans, the same substitution generate-og.js
 * makes.
 *
 *   NODE_PATH=<elevven-web>/scripts/node_modules node tools/make-carousels.js
 */
const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const PHOTOS = path.join(ROOT, 'assets', 'gallery');
const OUT = path.join(ROOT, 'promo');

const BRAND = {
	name: "The Faie's House",
	kicker: 'CAKES · SNACKS · DECOR',
	city: 'Abuja, Nigeria',
	phone: '0911 518 4343',
	site: 'thefaieshouse.github.io',
	purple: '#800080',
	deep: '#4d004d',
	bright: '#b03cb0',
	mint: '#d6e9dc',
	cream: '#fffdd0',
	serif: 'Georgia, serif',
	sans: 'Segoe UI, sans-serif',
};

// Inlined from the favicon so the mark on every slide is the same artwork as
// the site header and the browser tab.
const ICON = fs.readFileSync(path.resolve(__dirname, '..', 'assets', 'favicon.svg'), 'utf8')
	.replace(/^[\s\S]*?<svg[^>]*>/, '')
	.replace(/<\/svg>\s*$/, '');

const FORMATS = {
	feed: { w: 1080, h: 1350, safeTop: 0.06, safeBottom: 0.07 },
	square: { w: 1080, h: 1080, safeTop: 0.06, safeBottom: 0.07 },
	// Status overlays the very top and bottom with UI chrome, so the usable
	// band is a lot narrower than the canvas.
	status: { w: 1080, h: 1920, safeTop: 0.14, safeBottom: 0.16 },
};

/**
 * The carousel. `photo` refers to a slug in assets/gallery (without the
 * -1200.webp suffix). Slides with no photo are drawn from brand colour only.
 */
const SLIDES = [
	{ type: 'cover', title: 'Cakes, snacks and celebrations', sub: 'Baked to order in Abuja' },
	{ type: 'photo', photo: 'red-velvet-cake', caption: 'Customised cakes', sub: 'Your colours, your design' },
	{ type: 'photo', photo: 'cupcakes-buttercream', caption: 'Buttercream cupcakes', sub: 'Boxed and ready to gift' },
	{ type: 'photo', photo: 'meat-pies', caption: 'Meat, chicken and fish pies', sub: 'Buttery pastry, fresh from the oven' },
	{ type: 'photo', photo: 'chin-chin-packs', caption: 'Chin-chin and small chops', sub: 'Made in any quantity' },
	{ type: 'cta', title: 'Order on WhatsApp', sub: 'Tell us the occasion, the date and your budget' },
];

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/'/g, '&#39;');

/**
 * Greedy wrap. `factor` is the average glyph width as a fraction of the font
 * size: bold Georgia runs wide at display sizes, regular Segoe UI runs narrow.
 * Getting this wrong strands single words on their own line.
 */
const DISPLAY = 0.56;   // Georgia, bold, large
const BODY = 0.48;      // Segoe UI, regular

function greedy(text, max) {
	const out = [];
	let line = '';
	for (const word of String(text).split(/\s+/)) {
		if (!line.length) line = word;
		else if ((line + ' ' + word).length <= max) line += ' ' + word;
		else { out.push(line); line = word; }
	}
	if (line.length) out.push(line);
	return out;
}

/**
 * Wraps, then balances: squeeze the measure until one more character would
 * cost an extra line. Plain greedy wrapping strands short words on a line of
 * their own, which looks like a mistake at display size. Same idea as CSS
 * text-wrap: balance.
 */
function wrapped(text, size, maxWidth, factor = BODY) {
	const hard = Math.max(6, Math.floor(maxWidth / (size * factor)));
	const target = greedy(text, hard).length;
	if (target < 2) return greedy(text, hard);

	let best = greedy(text, hard);
	for (let m = hard - 1; m >= 4; m--) {
		const tryIt = greedy(text, m);
		if (tryIt.length > target) break;
		best = tryIt;
	}
	return best;
}

/**
 * Draws pre-wrapped lines from a top edge rather than a baseline, so callers
 * can stack blocks without guessing where the previous one ended. Returns the
 * svg and the height consumed.
 */
function drawLines(arr, { x, top, size, fill, family, weight = '400', anchor = 'start', lead = 1.14, opacity = 1 }) {
	const svg = arr
		.map((l, i) => `<text x="${x}" y="${top + size * 0.82 + i * size * lead}" font-family="${family}" font-size="${size}" font-weight="${weight}" fill="${fill}" fill-opacity="${opacity}" text-anchor="${anchor}">${esc(l)}</text>`)
		.join('');
	return { svg, height: (arr.length - 1) * size * lead + size };
}

/** The little F tile plus wordmark, used on every slide. */
function mark(x, y, s, light) {
	const ink = light ? '#ffffff' : BRAND.deep;
	const sub = light ? 'rgba(255,255,255,0.78)' : '#6b6280';
	return `
		<g transform="translate(${x} ${y}) scale(${s / 64})">${ICON}</g>
		<text x="${x + s * 1.32}" y="${y + s * 0.42}" font-family="${BRAND.serif}" font-size="${s * 0.36}" font-weight="700" fill="${ink}">${esc(BRAND.name)}</text>
		<text x="${x + s * 1.32}" y="${y + s * 0.78}" font-family="${BRAND.sans}" font-size="${s * 0.21}" font-weight="600" fill="${sub}" letter-spacing="${s * 0.05}">${esc(BRAND.kicker)}</text>`;
}

function defs() {
	return `
	<defs>
		<linearGradient id="brandbg" x1="0%" y1="0%" x2="100%" y2="100%">
			<stop offset="0%" stop-color="${BRAND.deep}"/>
			<stop offset="55%" stop-color="${BRAND.purple}"/>
			<stop offset="100%" stop-color="${BRAND.bright}"/>
		</linearGradient>
		<radialGradient id="glow" cx="18%" cy="12%" r="70%">
			<stop offset="0%" stop-color="${BRAND.mint}" stop-opacity="0.34"/>
			<stop offset="100%" stop-color="${BRAND.mint}" stop-opacity="0"/>
		</radialGradient>
		<radialGradient id="glow2" cx="88%" cy="86%" r="60%">
			<stop offset="0%" stop-color="${BRAND.cream}" stop-opacity="0.26"/>
			<stop offset="100%" stop-color="${BRAND.cream}" stop-opacity="0"/>
		</radialGradient>
		<linearGradient id="topscrim" x1="0%" y1="0%" x2="0%" y2="100%">
			<stop offset="0%" stop-color="${BRAND.deep}" stop-opacity="0.78"/>
			<stop offset="100%" stop-color="${BRAND.deep}" stop-opacity="0"/>
		</linearGradient>
		<linearGradient id="scrim" x1="0%" y1="0%" x2="0%" y2="100%">
			<stop offset="0%" stop-color="${BRAND.deep}" stop-opacity="0"/>
			<stop offset="45%" stop-color="${BRAND.deep}" stop-opacity="0.55"/>
			<stop offset="100%" stop-color="${BRAND.deep}" stop-opacity="0.95"/>
		</linearGradient>
	</defs>`;
}

function coverSvg(slide, f, n, total) {
	const { w, h } = f;
	const pad = w * 0.09;
	const top = h * f.safeTop;
	const bot = h - h * f.safeBottom;
	const inner = w - pad * 2;

	const tSize = w * 0.09;
	const sSize = w * 0.042;
	const tArr = wrapped(slide.title, tSize, inner, DISPLAY);
	const sArr = wrapped(slide.sub, sSize, inner, BODY);
	const gap = w * 0.045;

	// Centre the title + subtitle as one block in the space between the
	// wordmark and the swipe pill, so a two-line and a three-line title both
	// sit correctly instead of the subtitle landing on top of the title.
	const bandTop = top + w * 0.22;
	const bandBot = bot - w * 0.2;
	const tH = (tArr.length - 1) * tSize * 1.1 + tSize;
	const sH = (sArr.length - 1) * sSize * 1.2 + sSize;
	const blockTop = bandTop + (bandBot - bandTop - (tH + gap + sH)) / 2;

	const t = drawLines(tArr, { x: pad, top: blockTop, size: tSize, fill: '#ffffff', family: BRAND.serif, weight: '700', lead: 1.1 });
	const s = drawLines(sArr, { x: pad, top: blockTop + tH + gap, size: sSize, fill: '#ffffff', family: BRAND.sans, lead: 1.2, opacity: 0.82 });

	return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${defs()}
		<rect width="${w}" height="${h}" fill="url(#brandbg)"/>
		<rect width="${w}" height="${h}" fill="url(#glow)"/>
		<rect width="${w}" height="${h}" fill="url(#glow2)"/>
		${mark(pad, top, w * 0.13, true)}
		${t.svg}
		${s.svg}
		<rect x="${pad}" y="${bot - w * 0.13}" width="${w * 0.42}" height="${w * 0.1}" rx="${w * 0.05}" fill="rgba(255,255,255,0.16)" stroke="rgba(255,255,255,0.34)"/>
		<text x="${pad + w * 0.21}" y="${bot - w * 0.062}" font-family="${BRAND.sans}" font-size="${w * 0.036}" font-weight="700" fill="#ffffff" text-anchor="middle">Swipe ›</text>
		<text x="${w - pad}" y="${bot - w * 0.062}" font-family="${BRAND.sans}" font-size="${w * 0.032}" fill="rgba(255,255,255,0.72)" text-anchor="end">${n} / ${total}</text>
	</svg>`;
}

function ctaSvg(slide, f, n, total) {
	const { w, h } = f;
	const pad = w * 0.09;
	const top = h * f.safeTop;
	const bot = h - h * f.safeBottom;
	const inner = w - pad * 2;

	const tSize = w * 0.088;
	const sSize = w * 0.038;
	const tArr = wrapped(slide.title, tSize, inner, DISPLAY);
	const sArr = wrapped(slide.sub, sSize, inner * 0.9, BODY);
	const pillH = w * 0.15;
	const gap = w * 0.055;

	const tH = (tArr.length - 1) * tSize * 1.12 + tSize;
	const sH = (sArr.length - 1) * sSize * 1.25 + sSize;
	const stack = tH + gap + pillH + gap * 0.8 + sH;
	const blockTop = top + w * 0.2 + (bot - w * 0.12 - (top + w * 0.2) - stack) / 2;

	const t = drawLines(tArr, { x: w / 2, top: blockTop, size: tSize, fill: '#ffffff', family: BRAND.serif, weight: '700', anchor: 'middle', lead: 1.12 });
	const pillY = blockTop + tH + gap;
	const s = drawLines(sArr, { x: w / 2, top: pillY + pillH + gap * 0.8, size: sSize, fill: '#ffffff', family: BRAND.sans, anchor: 'middle', lead: 1.25, opacity: 0.82 });

	return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${defs()}
		<rect width="${w}" height="${h}" fill="url(#brandbg)"/>
		<rect width="${w}" height="${h}" fill="url(#glow)"/>
		<rect width="${w}" height="${h}" fill="url(#glow2)"/>
		${mark(pad, top, w * 0.13, true)}
		${t.svg}
		<rect x="${pad}" y="${pillY}" width="${inner}" height="${pillH}" rx="${pillH / 2}" fill="#25d366"/>
		<text x="${w / 2}" y="${pillY + pillH * 0.66}" font-family="${BRAND.sans}" font-size="${w * 0.062}" font-weight="700" fill="#062b16" text-anchor="middle">${esc(BRAND.phone)}</text>
		${s.svg}
		<text x="${w / 2}" y="${bot - w * 0.01}" font-family="${BRAND.sans}" font-size="${w * 0.034}" font-weight="600" fill="rgba(255,255,255,0.72)" text-anchor="middle">${esc(BRAND.site)}</text>
		<text x="${w - pad}" y="${top + w * 0.04}" font-family="${BRAND.sans}" font-size="${w * 0.032}" fill="rgba(255,255,255,0.6)" text-anchor="end">${n} / ${total}</text>
	</svg>`;
}

function photoOverlaySvg(slide, f, n, total) {
	const { w, h } = f;
	const pad = w * 0.075;
	const bot = h - h * f.safeBottom;
	const inner = w - pad * 2;

	const cSize = w * 0.068;
	const sSize = w * 0.036;
	const cArr = wrapped(slide.caption, cSize, inner, DISPLAY);
	const sArr = wrapped(slide.sub, sSize, inner, BODY);
	const gap = w * 0.028;

	const cH = (cArr.length - 1) * cSize * 1.12 + cSize;
	const sH = (sArr.length - 1) * sSize * 1.2 + sSize;
	// Anchor the caption block to the bottom safe line and grow upwards, so a
	// two-line caption pushes into the scrim rather than off the slide.
	const blockTop = bot - (cH + gap + sH);
	const scrimTop = Math.min(h * 0.45, blockTop - h * 0.16);

	const c = drawLines(cArr, { x: pad, top: blockTop, size: cSize, fill: '#ffffff', family: BRAND.serif, weight: '700', lead: 1.12 });
	const s = drawLines(sArr, { x: pad, top: blockTop + cH + gap, size: sSize, fill: '#ffffff', family: BRAND.sans, lead: 1.2, opacity: 0.84 });

	return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${defs()}
		<rect y="${scrimTop}" width="${w}" height="${h - scrimTop}" fill="url(#scrim)"/>
		<rect y="0" width="${w}" height="${h * 0.3}" fill="url(#topscrim)"/>
		${mark(pad, h * f.safeTop, w * 0.1, true)}
		${c.svg}
		${s.svg}
		<text x="${w - pad}" y="${h * f.safeTop + w * 0.05}" font-family="${BRAND.sans}" font-size="${w * 0.032}" fill="rgba(255,255,255,0.75)" text-anchor="end">${n} / ${total}</text>
	</svg>`;
}

// Slides crop from the originals, not assets/gallery: a 9:16 Status slide
// cut from a 1200x900 gallery file would be a 506px strip blown up 2x.
const photos = require('./process-photos');

function findPhoto(slug) {
	for (const [file, entry] of Object.entries(photos.MANIFEST)) {
		if (entry.slug !== slug || entry.skip) continue;
		const src = path.join(photos.SRC, file);
		if (fs.existsSync(src)) return { src, cfg: Object.assign({}, photos.DEFAULT, entry) };
	}
	return null;
}

async function buildSlide(slide, f, n, total, outPath) {
	const { w, h } = f;
	let base;

	if (slide.type === 'photo') {
		const found = findPhoto(slide.photo);
		if (!found) return { outPath, missing: slide.photo };
		base = photos.applyTreatment(
			sharp(found.src).rotate().resize(w, h, { fit: 'cover', position: sharp.strategy.attention }),
			found.cfg,
		).sharpen({ sigma: 1.0 });
	} else {
		base = sharp({ create: { width: w, height: h, channels: 4, background: BRAND.deep } });
	}

	const svg =
		slide.type === 'cover' ? coverSvg(slide, f, n, total)
			: slide.type === 'cta' ? ctaSvg(slide, f, n, total)
				: photoOverlaySvg(slide, f, n, total);

	const info = await base
		.composite([{ input: Buffer.from(svg), top: 0, left: 0 }])
		// Photo slides as JPEG, brand slides as PNG: flat colour and text stay
		// crisp in PNG, while a PNG of a photo is several MB for nothing.
		[slide.type === 'photo' ? 'jpeg' : 'png'](slide.type === 'photo' ? { quality: 90, mozjpeg: true } : { compressionLevel: 9 })
		.toFile(outPath);

	return { outPath, w: info.width, h: info.height, kb: Math.round(info.size / 1024) };
}

(async () => {
	const only = process.argv.slice(2).filter(a => !a.startsWith('-'));
	const formats = only.length ? only : Object.keys(FORMATS);
	let made = 0, missing = [];

	for (const key of formats) {
		const f = FORMATS[key];
		if (!f) { console.error(`unknown format: ${key}`); continue; }
		const dir = path.join(OUT, key);
		fs.mkdirSync(dir, { recursive: true });

		for (let i = 0; i < SLIDES.length; i++) {
			const slide = SLIDES[i];
			const name = `${String(i + 1).padStart(2, '0')}-${slide.type}.${slide.type === 'photo' ? 'jpg' : 'png'}`;
			const r = await buildSlide(slide, f, i + 1, SLIDES.length, path.join(dir, name));
			if (r.missing) {
				missing.push(`${key}/${name} needs a photos-src/ file with slug "${r.missing}" in the manifest`);
			} else {
				made++;
				console.log(`${key.padEnd(7)} ${name.padEnd(16)} ${r.w}x${r.h}  ${r.kb} KB`);
			}
		}
	}

	console.log(`\n${made} slides written to promo/`);
	if (missing.length) {
		console.log(`\n${missing.length} slides skipped, photo not found:`);
		missing.forEach(m => console.log('  ' + m));
		console.log('\nRun tools/process-photos.js first, and check the slugs in SLIDES.');
	}
})();
