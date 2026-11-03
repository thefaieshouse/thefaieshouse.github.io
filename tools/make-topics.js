/**
 * Builds the topic carousels from tools/topics.js into promo/carousels/.
 *
 * Every carousel is 10 slides at 1080x1350 (4:5, the Instagram and Facebook
 * carousel size):
 *
 *   01      cover: the hook, on a photo when the topic names one
 *   02-09   one numbered point each, rotating purple, cream and mint
 *   10      the WhatsApp order slide
 *
 * Slides with a photo are written as JPEG, the rest as PNG, the same split
 * make-promos.js uses. Captions for every carousel go in
 * promo/carousels/CAPTIONS.md. Output is gitignored.
 *
 * Text is wrapped from estimated glyph widths, so the script measures every
 * block against the space it has and refuses to write a slide that would
 * overflow. Shorten that copy in topics.js and run it again.
 *
 *   NODE_PATH=<elevven-web>/scripts/node_modules node tools/make-topics.js
 *   node tools/make-topics.js how-to-keep-your-cake-fresh   (just one)
 */
const sharp = require('sharp');
const fs = require('fs');
const path = require('path');
const { B, backdrop, icon, text, lines, photo, tile, flat, svgLayer, W, H, PAD } = require('./make-facebook');
const TOPICS = require('./topics');

const OUT = path.resolve(__dirname, '..', 'promo', 'carousels');
const INNER = W - PAD * 2;
const SLIDES = 10;

// Average glyph width as a share of font size. Too low and lines overflow;
// too high and short words get stranded. Tuned against Georgia Bold and
// Segoe UI, the fonts librsvg finds for these family names on Windows.
const SERIF = 0.57;
const SANS = 0.51;

const THEMES = {
	purple: { bg: backdrop(W, H), ink: '#ffffff', body: B.cream, bodyOp: 0.92, accent: B.mint, light: false },
	cream: { bg: `<rect width="${W}" height="${H}" fill="${B.cream}"/><circle cx="${W}" cy="${H}" r="560" fill="${B.mint}" fill-opacity="0.55"/>`, ink: B.deep, body: '#5a465a', bodyOp: 1, accent: B.purple, light: true },
	mint: { bg: `<rect width="${W}" height="${H}" fill="${B.mint}"/><circle cx="0" cy="${H}" r="600" fill="${B.cream}" fill-opacity="0.6"/>`, ink: B.deep, body: '#4a3a4a', bodyOp: 1, accent: B.purple, light: true },
};
const ROTATION = ['cream', 'purple', 'mint'];

/* ---------- text fitting ---------- */

function greedy(t, max) {
	const out = [];
	let line = '';
	for (const word of String(t).split(' ')) {
		if (!line) line = word;
		else if ((line + ' ' + word).length <= max) line += ' ' + word;
		else { out.push(line); line = word; }
	}
	if (line) out.push(line);
	return out;
}

/** Greedy wrap, then narrow the measure until it would cost a line, so the
 *  last line is never a lone word. Same idea as CSS text-wrap: balance. */
function wrap(t, size, factor, width = INNER) {
	const hard = Math.max(4, Math.floor(width / (size * factor)));
	let best = greedy(t, hard);
	for (let m = hard - 1; m >= 4; m--) {
		const tryIt = greedy(t, m);
		if (tryIt.length > best.length) break;
		best = tryIt;
	}
	return best;
}

/** Largest size from `max` down to `min` that fits in `maxLines`. */
function fit(t, { max, min, factor, maxLines, width }) {
	for (let s = max; s >= min; s -= 2) {
		const arr = wrap(t, s, factor, width);
		if (arr.length <= maxLines) return { arr, size: s };
	}
	return { arr: wrap(t, min, factor, width), size: min, over: true };
}

const blockH = (n, size, lead) => (n - 1) * size * lead + size;

/* ---------- decoration ---------- */

/** Deterministic sprinkles, so a rerun produces identical files. */
function sprinkles(seed, light, box = { x: 640, y: 170, w: 360, h: 210 }, count = 16) {
	let s = seed >>> 0;
	const rnd = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
	const colours = light ? [B.purple, B.bright, '#d9a7d9', B.deep] : [B.mint, B.cream, '#e9b6e9', '#ffffff'];
	let out = '';
	for (let i = 0; i < count; i++) {
		const x = box.x + rnd() * box.w, y = box.y + rnd() * box.h;
		const len = 26 + rnd() * 18, rot = Math.round(rnd() * 180);
		out += `<rect x="${(x - len / 2).toFixed(1)}" y="${(y - 5).toFixed(1)}" width="${len.toFixed(1)}" height="10" rx="5" fill="${colours[i % colours.length]}" fill-opacity="${light ? 0.8 : 0.9}" transform="rotate(${rot} ${x.toFixed(1)} ${y.toFixed(1)})"/>`;
	}
	return out;
}

function brand(light, x = PAD, y = 72, s = 72) {
	return icon(x, y, s)
		+ text(B.name, { x: x + s * 1.3, y: y + s * 0.44, size: s * 0.38, w: 700, f: B.serif, fill: light ? B.deep : '#fff' })
		+ text(B.kicker, { x: x + s * 1.3, y: y + s * 0.8, size: s * 0.22, w: 600, fill: light ? '#6f5a6f' : '#fff', op: light ? 1 : 0.78, ls: s * 0.05 });
}

/** Ten small bars along the bottom; the current one is solid. Saves
 *  repeating "3 / 10" or "swipe" on every slide. */
function progress(n, colour) {
	const gap = 10, segW = (INNER - gap * (SLIDES - 1)) / SLIDES, y = H - 66;
	let out = '';
	for (let i = 0; i < SLIDES; i++) {
		out += `<rect x="${(PAD + i * (segW + gap)).toFixed(1)}" y="${y}" width="${segW.toFixed(1)}" height="8" rx="4" fill="${colour}" fill-opacity="${i + 1 === n ? 1 : 0.28}"/>`;
	}
	return out;
}

/* ---------- photos ---------- */

const cache = new Map();
async function tryPhoto(slug, w, h, round) {
	if (!slug) return null;
	const key = `${slug}:${w}x${h}:${round || 0}`;
	if (!cache.has(key)) {
		// A missing or skipped photo is not an error here: the slide falls
		// back to a plain brand layout, so pulling a photo never breaks a
		// carousel.
		cache.set(key, (round ? tile(slug, w, h, round) : photo(slug, w, h)).catch(() => null));
	}
	return cache.get(key);
}

/* ---------- slides ---------- */

async function cover(t, problems) {
	const img = await tryPhoto(t.photo, W, H);
	const k = String(t.kicker).toUpperCase();
	const kSize = 30;

	if (img) {
		const title = fit(t.title, { max: 112, min: 76, factor: SERIF, maxLines: 4 });
		if (title.over) problems.push('cover title');
		const pillY = H - 230;
		const tH = blockH(title.arr.length, title.size, 1.08);
		const tTop = pillY - 70 - tH;
		const body = `<rect y="${H * 0.36}" width="${W}" height="${H * 0.64}" fill="url(#scrim)"/><rect width="${W}" height="${H * 0.24}" fill="url(#topscrim)"/>`
			+ brand(false)
			+ text(k, { x: PAD, y: tTop - 34, size: kSize, w: 700, fill: B.mint, ls: 3 })
			+ lines(title.arr, { x: PAD, y: tTop + title.size * 0.82, size: title.size, w: 700, f: B.serif, lead: 1.08 })
			+ swipe(pillY, false)
			+ progress(1, '#ffffff');
		return { buf: await sharp(img).composite([svgLayer(W, H, body)]).jpeg({ quality: 90, mozjpeg: true }).toBuffer(), ext: 'jpg' };
	}

	const title = fit(t.title, { max: 120, min: 80, factor: SERIF, maxLines: 4 });
	if (title.over) problems.push('cover title');
	const tH = blockH(title.arr.length, title.size, 1.08);
	const top = 430 + (620 - (kSize + 40 + tH)) / 2;
	const body = backdrop(W, H) + sprinkles(t.slug.length * 7919, false)
		+ brand(false)
		+ text(k, { x: PAD, y: top + kSize * 0.82, size: kSize, w: 700, fill: B.mint, ls: 3 })
		+ lines(title.arr, { x: PAD, y: top + kSize + 40 + title.size * 0.82, size: title.size, w: 700, f: B.serif, lead: 1.08 })
		+ swipe(H - 230, false)
		+ progress(1, '#ffffff');
	return { buf: await flat(W, H).composite([svgLayer(W, H, body)]).png({ compressionLevel: 9 }).toBuffer(), ext: 'png' };
}

function swipe(y, light) {
	return `<rect x="${PAD}" y="${y}" width="250" height="84" rx="42" fill="${light ? B.purple : '#ffffff'}" fill-opacity="${light ? 1 : 0.16}" stroke="${light ? 'none' : '#ffffff'}" stroke-opacity="0.4"/>`
		+ text('Swipe ›', { x: PAD + 125, y: y + 54, size: 34, w: 700, fill: '#ffffff', a: 'middle' });
}

async function point(t, s, i, problems) {
	const n = i + 2;
	const th = THEMES[ROTATION[i % ROTATION.length]];
	const img = await tryPhoto(s.photo, INNER, 420, 32);

	// Text has to end above the photo when there is one, or above the
	// progress bar when there is not.
	const limit = img ? H - 110 - 420 - 50 : H - 140;
	const bandTop = 240;
	const numSize = 150;
	// Georgia has old-style figures, so 3, 4, 5, 7 and 9 drop below the
	// baseline. Leave room for that before the headline starts.
	const numAbove = numSize * 0.72, numBelow = numSize * 0.26 + 24;

	let head, bodyT, height;
	for (const scale of [1, 0.92, 0.84, 0.76, 0.68]) {
		head = fit(s.h, { max: Math.round(98 * scale), min: Math.round(64 * scale), factor: SERIF, maxLines: 3 });
		bodyT = fit(s.b, { max: Math.round(52 * scale), min: Math.round(38 * scale), factor: SANS, maxLines: img ? 3 : 5 });
		height = numAbove + numBelow + blockH(head.arr.length, head.size, 1.1) + 38 + blockH(bodyT.arr.length, bodyT.size, 1.36);
		if (bandTop + height <= limit && !head.over && !bodyT.over) break;
	}
	if (bandTop + height > limit || head.over || bodyT.over) problems.push(`slide ${n} ("${s.h}")`);

	// Centre the block in the free space so short points do not leave the
	// bottom half of the slide empty. With a photo below, stay at the top.
	const blockTop = img ? bandTop : bandTop + Math.max(0, (limit - bandTop - height) / 2);
	const numBase = blockTop + numAbove;
	const headTop = numBase + numBelow;
	const bodyTop = headTop + blockH(head.arr.length, head.size, 1.1) + 38;
	const body = th.bg + sprinkles((t.slug.length + 1) * 104729 + i * 31, th.light)
		+ brand(th.light)
		+ text(String(i + 1).padStart(2, '0'), { x: PAD - 4, y: numBase, size: numSize, w: 700, f: B.serif, fill: th.accent })
		+ lines(head.arr, { x: PAD, y: headTop + head.size * 0.82, size: head.size, w: 700, f: B.serif, fill: th.ink, lead: 1.1 })
		+ lines(bodyT.arr, { x: PAD, y: bodyTop + bodyT.size * 0.82, size: bodyT.size, fill: th.body, op: th.bodyOp, lead: 1.36 })
		+ progress(n, th.light ? B.purple : '#ffffff');

	const layers = [svgLayer(W, H, body)];
	if (img) layers.push({ input: img, left: PAD, top: H - 110 - 420 });
	const base = flat(W, H).composite(layers);
	return img
		? { buf: await base.jpeg({ quality: 90, mozjpeg: true }).toBuffer(), ext: 'jpg' }
		: { buf: await base.png({ compressionLevel: 9 }).toBuffer(), ext: 'png' };
}

async function closing(t, problems) {
	const c = Object.assign({ h: 'Ready to order?', b: 'Tell us the occasion, the date and your budget.' }, t.cta);
	const head = fit(c.h, { max: 104, min: 70, factor: SERIF, maxLines: 3 });
	const sub = fit(c.b, { max: 44, min: 34, factor: SANS, maxLines: 3 });
	if (head.over || sub.over) problems.push('closing slide');

	const hH = blockH(head.arr.length, head.size, 1.08);
	const sH = blockH(sub.arr.length, sub.size, 1.34);
	const pill = 112;
	const stack = hH + 40 + sH + 70 + pill + 60 + 34;
	const top = 300 + (H - 160 - 300 - stack) / 2;
	const pillY = top + hH + 40 + sH + 70;

	const body = backdrop(W, H) + sprinkles(t.slug.length * 15485863, false)
		+ brand(false)
		+ lines(head.arr, { x: PAD, y: top + head.size * 0.82, size: head.size, w: 700, f: B.serif, lead: 1.08 })
		+ lines(sub.arr, { x: PAD, y: top + hH + 40 + sub.size * 0.82, size: sub.size, fill: B.cream, op: 0.92, lead: 1.34 })
		+ `<rect x="${PAD}" y="${pillY}" width="${INNER}" height="${pill}" rx="${pill / 2}" fill="#25d366"/>`
		+ text(`WhatsApp  ${B.phone}`, { x: W / 2, y: pillY + 72, size: 46, w: 700, fill: '#062b16', a: 'middle' })
		+ text('Save this post, or share it with a friend.', { x: PAD, y: pillY + pill + 60 + 26, size: 32, op: 0.8 })
		+ text(B.site, { x: W - PAD, y: H - 100, size: 28, w: 600, op: 0.7, a: 'end' })
		+ progress(10, '#ffffff');
	return { buf: await flat(W, H).composite([svgLayer(W, H, body)]).png({ compressionLevel: 9 }).toBuffer(), ext: 'png' };
}

/* ---------- run ---------- */

(async () => {
	const only = process.argv.slice(2);
	const list = TOPICS
		.map((t, i) => ({ t, i }))
		.filter(({ t }) => !only.length || only.includes(t.slug));
	if (!list.length) { console.error('no topic matches ' + only.join(', ')); process.exit(1); }

	const bad = [];
	let written = 0;
	for (const { t, i } of list) {
		if (!Array.isArray(t.slides) || t.slides.length !== 8) { bad.push(`${t.slug}: needs exactly 8 slides`); continue; }
		const problems = [];
		const renders = [await cover(t, problems)];
		for (let j = 0; j < 8; j++) renders.push(await point(t, t.slides[j], j, problems));
		renders.push(await closing(t, problems));

		// Write nothing for a carousel with overflowing text, rather than
		// leaving a half-good set that looks finished.
		if (problems.length) { bad.push(`${t.slug}: ${problems.join(', ')}`); continue; }

		const dir = path.join(OUT, `${String(i + 1).padStart(2, '0')}-${t.slug}`);
		fs.rmSync(dir, { recursive: true, force: true });
		fs.mkdirSync(dir, { recursive: true });
		renders.forEach((r, j) => fs.writeFileSync(path.join(dir, `${String(j + 1).padStart(2, '0')}.${r.ext}`), r.buf));
		written++;
		console.log(`${path.basename(dir).padEnd(42)} ${t.group === 'promo' ? 'promo' : 'fun  '}  ${renders.map(r => r.ext === 'jpg' ? 'J' : 'p').join('')}`);
	}

	if (!only.length) {
		const promo = TOPICS.filter(t => t.group === 'promo').length;
		let md = '# Carousel captions\n\nOne caption per carousel folder. Post the slides in number order.\n'
			+ `Carousels 01 to ${String(promo).padStart(2, '0')} sell the business directly; the rest are shareable topics that end on the order slide.\n`;
		TOPICS.forEach((t, i) => {
			md += `\n## ${String(i + 1).padStart(2, '0')}-${t.slug}\n\n${t.caption}\n\nOrder on WhatsApp: ${B.phone}\n\n${t.tags} #TheFaiesHouse\n`;
		});
		fs.mkdirSync(OUT, { recursive: true });
		fs.writeFileSync(path.join(OUT, 'CAPTIONS.md'), md);
	}

	console.log(`\n${written} carousels written to promo/carousels/ (J = photo slide, p = brand slide)`);
	if (bad.length) {
		console.log(`\n${bad.length} not written, text does not fit:`);
		bad.forEach(b => console.log('  ' + b));
		process.exit(1);
	}
})();
