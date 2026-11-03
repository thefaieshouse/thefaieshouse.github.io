/**
 * Turns the raw phone photos in photos-src/ into web-ready images in
 * assets/gallery/, and prints the <figure> markup to paste into index.html.
 *
 * These are home-kitchen phone photos: mostly dim, mostly warm-cast, a few
 * badly backlit. What this script can genuinely fix is exposure, white
 * balance, contrast, saturation and framing. What it cannot fix is missed
 * focus or motion blur, so a photo that is soft in the original stays soft.
 * Those are marked `skip: true` in the manifest below rather than shipped.
 *
 * EXIF is dropped on the way out. Phone photos carry GPS coordinates and
 * these are going on a public site for a business run from someone's home.
 *
 * Needs `sharp`. There is no package.json here on purpose; run it with
 * NODE_PATH pointed at the studio's generator folder:
 *
 *   NODE_PATH=<elevven-web>/scripts/node_modules node tools/process-photos.js
 *
 * Add --contact to also write a labelled contact sheet for reviewing crops.
 */
const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

const SRC = path.resolve(__dirname, '..', 'photos-src');
const OUT = path.resolve(__dirname, '..', 'assets', 'gallery');

// Output geometry. The gallery slides are 4:3; 1200w covers a full-width
// slide on a 2x phone screen, 600w covers the 3-up desktop layout.
const RATIO = 4 / 3;
const WIDTHS = [1200, 600];
const QUALITY = 82;

/**
 * Treatment presets. `lift` is the workhorse for a dim kitchen photo;
 * `rescue` is for the badly underexposed ones and is deliberately heavy.
 * `light` is for photos that were already well exposed and only need a
 * little contrast and saturation so they sit alongside the rest.
 */
const TREATMENTS = {
	light: { brightness: 1.02, saturation: 1.08, contrast: 1.04, gamma: 1.0, normalise: false },
	lift: { brightness: 1.12, saturation: 1.14, contrast: 1.08, gamma: 1.08, normalise: false },
	rescue: { brightness: 1.24, saturation: 1.2, contrast: 1.12, gamma: 1.18, normalise: true },
};

/**
 * Per-photo settings. Anything in photos-src/ without an entry still gets
 * processed with the defaults, so dropping in a new photo just works.
 *
 *   treatment  which preset above
 *   warmth     <1 cools the orange tungsten cast, >1 warms it
 *   slug       output filename and ordering
 *   caption    the line under the photo in the carousel
 *   alt        alt text; describes the food, not the business
 *   skip       true = do not publish (too soft, or not the client's own work)
 */
const MANIFEST = {
	'cupcakes-buttercream.jpg': {
		order: 1, treatment: 'light', slug: 'cupcakes-buttercream',
		caption: 'Buttercream cupcakes',
		alt: 'Six cupcakes in a white box, piped with yellow and pink buttercream roses',
	},
	'meat-pies.jpg': {
		order: 3, treatment: 'lift', warmth: 0.98, slug: 'meat-pies',
		caption: 'Meat pies',
		alt: 'Golden baked meat pies with crimped edges on a baking tray',
	},
	'red-velvet-cake.jpg': {
		order: 5, treatment: 'lift', slug: 'red-velvet-cake',
		caption: 'Red velvet cake',
		alt: 'Round cake topped with red velvet crumbs and sprinkles, ringed with dark buttercream roses',
	},
	'graduation-cake.jpg': {
		// Soft at 100%, but shown at about a third of its width in the
		// gallery, where it holds up. The second pink cake was softer still.
		order: 7, treatment: 'lift', warmth: 0.97, slug: 'graduation-cake',
		caption: 'Graduation cake',
		alt: 'White cake with pink piped borders, satin ribbon bows and pink lettering',
	},
	'chin-chin-packs.jpg': {
		order: 10, treatment: 'light', slug: 'chin-chin-packs',
		caption: 'Chin-chin, packed',
		alt: 'Chin-chin in clear and gold resealable pouches',
	},
	'chocolate-cake.jpg': {
		order: 9, treatment: 'light', slug: 'chocolate-cake',
		caption: 'Chocolate cake',
		alt: 'Chocolate buttercream cake with rainbow sprinkles on a gold cake board',
	},
	// The four below arrived together on 3 Nov as 720 to 736px webp files,
	// the width Pinterest serves pins at. Confirm they are the client's own
	// work before publishing; set skip: true on any that are not.
	'butterfly-birthday-cake.webp': {
		order: 2, treatment: 'light', slug: 'butterfly-birthday-cake',
		caption: 'Birthday cake',
		alt: 'Pale yellow buttercream cake with a blue Happy Birthday topper and a pink butterfly',
	},
	'cupcakes-sprinkles.webp': {
		order: 4, treatment: 'light', slug: 'cupcakes-sprinkles',
		caption: 'Sprinkle cupcakes',
		alt: 'Box of chocolate cupcakes swirled with lilac and pink frosting and rainbow sprinkles',
	},
	'chin-chin-bowl.webp': {
		order: 6, treatment: 'light', slug: 'chin-chin-bowl',
		caption: 'Chin-chin',
		alt: 'A bowl filled with golden chin-chin',
	},
	'coated-peanuts.webp': {
		order: 8, treatment: 'light', slug: 'coated-peanuts',
		caption: 'Coated peanuts',
		alt: 'Crunchy coated peanuts spread across a white surface',
	},
};

const DEFAULT = { treatment: 'lift', warmth: 1.0, caption: '', alt: '' };

function slugify(name) {
	return path.basename(name, path.extname(name)).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

/**
 * The colour correction, on its own so tools/make-carousels.js can apply the
 * exact same treatment when it crops the originals for social formats.
 */
function applyTreatment(img, cfg) {
	const t = TREATMENTS[cfg.treatment] || TREATMENTS.lift;
	if (t.normalise) img = img.normalise();
	if (t.gamma !== 1.0) img = img.gamma(t.gamma);

	img = img.modulate({ brightness: t.brightness, saturation: t.saturation });

	// Contrast around the midpoint: out = in * c + 128 * (1 - c).
	if (t.contrast !== 1.0) img = img.linear(t.contrast, 128 * (1 - t.contrast));

	// Cool down or warm up by scaling the red and blue channels against
	// green. Most of these were shot under tungsten and run orange.
	if (cfg.warmth !== 1.0) {
		const r = cfg.warmth, b = 1 / cfg.warmth;
		img = img.recomb([[r, 0, 0], [0, 1, 0], [0, 0, b]]);
	}

	return img;
}

async function processPhoto(file) {
	const cfg = Object.assign({}, DEFAULT, MANIFEST[file] || {});
	if (cfg.skip) return { file, skipped: cfg.skipReason || 'marked skip' };

	const slug = cfg.slug || slugify(file);
	const src = path.join(SRC, file);
	const written = [];

	// Never upscale. Some sources are only ~736px wide, so the widest 4:3 crop
	// they can give is smaller than 1200. Each size is capped at that, and the
	// file keeps its nominal name (-1200, -600) so other scripts can find it;
	// markup() reads the real widths back for srcset.
	const meta = await sharp(src).rotate().metadata();
	const fullW = meta.autoOrient ? meta.autoOrient.width : meta.width;
	const fullH = meta.autoOrient ? meta.autoOrient.height : meta.height;
	const maxW = Math.floor(Math.min(fullW, fullH * RATIO));

	for (const nominal of WIDTHS) {
		const w = Math.min(nominal, maxW);
		const h = Math.round(w / RATIO);
		let img = sharp(src)
			// Apply the EXIF orientation flag, then let sharp drop the rest of
			// the metadata (it only keeps EXIF if you ask via withMetadata).
			.rotate()
			// `attention` picks the highest-entropy region rather than the
			// centre, which on these photos means the food instead of the
			// tiled wall behind it.
			.resize(w, h, { fit: 'cover', position: sharp.strategy.attention });

		img = applyTreatment(img, cfg);

		const out = path.join(OUT, `${slug}-${nominal}.webp`);
		const info = await img.sharpen({ sigma: 1.0 }).webp({ quality: QUALITY, effort: 5 }).toFile(out);
		written.push({ nominal, path: out, w: info.width, h: info.height, kb: Math.round(info.size / 1024) });
	}

	return { file, slug, cfg, written };
}

function markup(results) {
	return results
		.filter(r => r.written)
		.map(r => {
			const big = `/assets/gallery/${r.slug}-1200.webp`;
			const small = `/assets/gallery/${r.slug}-600.webp`;
			const bigW = r.written.find(x => x.nominal === 1200).w;
			const smallW = r.written.find(x => x.nominal === 600).w;
			// srcset must state the real widths, or the browser picks the
			// capped file believing it is 1200px wide.
			const srcset = bigW === smallW ? `${big} ${bigW}w` : `${small} ${smallW}w, ${big} ${bigW}w`;
			return [
				'\t\t\t\t\t\t<figure class="slide">',
				`\t\t\t\t\t\t\t<img src="${big}"`,
				`\t\t\t\t\t\t\t\tsrcset="${srcset}"`,
				'\t\t\t\t\t\t\t\tsizes="(max-width: 720px) 84vw, (max-width: 900px) 45vw, 32vw"',
				`\t\t\t\t\t\t\t\twidth="1200" height="900" loading="lazy" decoding="async"`,
				`\t\t\t\t\t\t\t\talt="${r.cfg.alt}" />`,
				`\t\t\t\t\t\t\t<figcaption>${r.cfg.caption}</figcaption>`,
				'\t\t\t\t\t\t</figure>',
			].join('\n');
		})
		.join('\n');
}

module.exports = { SRC, MANIFEST, DEFAULT, applyTreatment };

if (require.main === module) (async () => {
	if (!fs.existsSync(SRC)) {
		console.error(`no photos-src/ folder at ${SRC}`);
		process.exit(1);
	}
	fs.mkdirSync(OUT, { recursive: true });

	// Manifest order first (it is the carousel order), then anything new by name.
	const rank = f => (MANIFEST[f] && MANIFEST[f].order) || 999;
	const files = fs.readdirSync(SRC)
		.filter(f => /\.(jpe?g|png|webp)$/i.test(f))
		.sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
	if (!files.length) {
		console.error('photos-src/ is empty');
		process.exit(1);
	}

	const results = [];
	for (const f of files) {
		const r = await processPhoto(f);
		results.push(r);
		if (r.skipped) console.log(`skip  ${f}  (${r.skipped})`);
		else console.log(`ok    ${f}  ->  ${r.slug}  [${r.cfg.treatment}]  ${r.written.map(w => w.kb + 'KB').join(' / ')}`);
	}

	const published = results.filter(r => r.written);
	const totalKb = published.reduce((n, r) => n + r.written.reduce((m, w) => m + w.kb, 0), 0);
	console.log(`\n${published.length} published, ${results.length - published.length} skipped, ${totalKb} KB total\n`);
	console.log('--- paste into the .car-track in index.html ---\n');
	console.log(markup(results));
})();
