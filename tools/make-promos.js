/**
 * Twenty ready-to-post promo graphics (1080x1350) plus a caption file, in
 * promo/facebook/posts/. Four layouts rotate so a page grid does not look
 * like one template repeated:
 *
 *   full   photo edge to edge, headline on a scrim
 *   split  photo on top, brand panel with headline below
 *   frame  cream card with a rounded photo
 *   text   headline only, dark or light
 *
 * No prices or offers appear anywhere: the business quotes per order.
 *
 *   NODE_PATH=<elevven-web>/scripts/node_modules node tools/make-promos.js
 */
const sharp = require('sharp');
const fs = require('fs');
const path = require('path');
const { B, backdrop, icon, text, lines, photo, tile, flat, svgLayer, W, H, PAD, OUT: FB, postPhoto } = require('./make-facebook');

const OUT = path.join(FB, 'posts');
const CTA = `Order on WhatsApp  ${B.phone}`;
const tag = '#TheFaiesHouse';

const POSTS = [
	{ l: 'split', photo: 'red-velvet-cake', h: ['Birthday cake,', 'sorted'], s: 'Tell us the colours and the date', c: 'Birthday coming up? Tell us the colours, the theme and the date. We design and bake it to order in Abuja.', t: '#BirthdayCake #AbujaCakes' },
	{ l: 'split', photo: 'graduation-cake', h: ['Graduation', 'season'], s: 'Cakes in your school colours', c: 'Graduating soon? We make cakes in your school colours, with your name and your year.', t: '#GraduationCake #AbujaCakes' },
	{ l: 'text', h: ['Planning', 'a party?'], s: 'Cake, snacks and decor from one team', c: 'One message gets you the cake, the small chops and the decoration. Send us your date and guest count.', t: '#AbujaEvents #PartyPlanning' },
	{ l: 'full', photo: 'chin-chin-packs', h: ['Crunchy,', 'golden chin-chin'], s: 'Packed and ready to gift', c: 'Chin-chin, packed and ready to gift or share. Made in any quantity.', t: '#ChinChin #NigerianSnacks' },
	{ l: 'frame', photo: 'meat-pies', h: ['Fresh from', 'the oven'], s: 'Buttery pastry, well-seasoned filling', c: 'Meat pies, packed hot and fresh from the oven. Order for your party or just for the week.', t: '#MeatPie #AbujaFood' },
	{ l: 'text', theme: 'light', h: ['Book early'], s: 'Custom cakes need baking time. Message us with your date.', c: 'Custom cakes need shopping and baking time. Message us as soon as you have your date.', t: '#BookEarly #AbujaCakes' },
	{ l: 'split', photo: 'cupcakes-buttercream', h: ['Cupcakes for', 'every occasion'], s: 'Boxed and ready to gift', c: 'Buttercream cupcakes, boxed and ready to gift. Send us your colours.', t: '#Cupcakes #GiftIdeas' },
	{ l: 'list', h: ['What we make'], items: ['Custom cakes', 'Cupcakes', 'Meat, chicken and fish pies', 'Chin-chin', 'Small chops', 'Balloons and event decor'], c: 'Custom cakes, cupcakes, pies, chin-chin, small chops and event decor. Anything you do not see here, just ask.', t: '#AbujaBakery #EventDecor' },
	{ l: 'frame', photo: 'chocolate-cake', h: ['Chocolate,', 'but make it', 'a party'], s: 'Baked fresh, finished by hand', c: 'Chocolate buttercream, rainbow sprinkles and a gold board. Order yours for the next celebration.', t: '#ChocolateCake #AbujaCakes' },
	{ l: 'frame', photo: 'red-velvet-cake', h: ['Red velvet,', 'your way'], s: 'Rich, moist, freshly baked layers', c: 'Red velvet with dark buttercream roses. Tell us how you want yours.', t: '#RedVelvet #AbujaCakes' },
	{ l: 'text', h: ['Small chops', 'for your guests'], s: 'Samosa, spring rolls, puff-puff and peppered meat', c: 'Samosa, spring rolls, puff-puff and peppered meat, made for your guest count.', t: '#SmallChops #AbujaEvents' },
	{ l: 'split', photo: 'meat-pies', h: ['Meat, chicken', 'and fish pies'], s: 'Fresh from the oven, packed hot', c: 'Meat, chicken and fish pies, packed hot. Send us your quantity.', t: '#MeatPie #Pies' },
	{ l: 'text', theme: 'light', h: ['Bridal shower?'], s: 'Cake, snacks, backdrop and cake-table styling', c: 'The Classic Celebration covers cake, small chops, balloons, a backdrop and cake-table styling. Message us to adjust it to your guest count.', t: '#BridalShower #AbujaEvents' },
	{ l: 'frame', photo: 'chin-chin-packs', h: ['Gift it,', 'share it'], s: 'Chin-chin in any quantity', c: 'Chin-chin for gifts, parties and giveaways. Tell us how many.', t: '#ChinChin #GiftIdeas' },
	{ l: 'text', h: ['Balloons, backdrops', 'and styling'], s: 'We set up your venue before guests arrive', c: 'Our team arrives early and sets up your venue, so you can enjoy your own event.', t: '#EventDecor #BalloonDecor' },
	{ l: 'full', photo: 'graduation-cake', h: ['Congratulations,', 'graduate'], s: 'Celebrate with a cake made for you', c: 'Congratulations to every graduate. Celebrate with a cake made for you.', t: '#Graduation #AbujaCakes' },
	{ l: 'text', theme: 'light', h: ['Pick up', 'or delivery'], s: 'You collect, or we bring it to you', c: 'Collect your order, or we deliver it to you in Abuja. Tell us which when you message.', t: '#AbujaDelivery' },
	{ l: 'split', photo: 'chocolate-cake', h: ['Rich, moist,', 'fresh layers'], s: 'Baked to order in Abuja', c: 'Rich, moist, freshly baked layers, made for your day.', t: '#CakeLovers #AbujaCakes' },
	{ l: 'text', h: ['Say it', 'with a cake'], s: 'Birthdays, anniversaries and thank-yous', c: 'Birthdays, anniversaries, thank-yous. A cake says it well.', t: '#CakeForEveryOccasion' },
	{ l: 'text', cta: true, h: ['Order on', 'WhatsApp'], s: 'Abuja, Nigeria', c: 'Message us on WhatsApp with the occasion, the date and your budget. 0911 518 4343', t: '#OrderNow' },
];

const ink = theme => (theme === 'light' ? B.deep : '#fff');

function mark(x, y, s, light) {
	const c = light ? B.deep : '#fff';
	return icon(x, y, s)
		+ text(B.name, { x: x + s * 1.32, y: y + s * 0.42, size: s * 0.36, w: 700, f: B.serif, fill: c })
		+ text(B.kicker, { x: x + s * 1.32, y: y + s * 0.78, size: s * 0.21, w: 600, fill: light ? '#6b6280' : '#fff', op: light ? 1 : 0.78, ls: s * 0.05 });
}

const bgLight = `<rect width="${W}" height="${H}" fill="${B.cream}"/><rect width="${W}" height="${H}" fill="${B.mint}" fill-opacity="0.45"/><circle cx="${W}" cy="0" r="520" fill="${B.purple}" fill-opacity="0.08"/>`;

function button(y) {
	return `<rect x="${PAD}" y="${y}" width="${W - PAD * 2}" height="104" rx="52" fill="#25d366"/>`
		+ text(CTA, { x: W / 2, y: y + 66, size: 40, w: 700, fill: '#062b16', a: 'middle' });
}

const headSize = arr => Math.min(112, Math.floor((W - PAD * 2) / (Math.max(...arr.map(l => l.length)) * 0.56)));

async function render(p, file) {
	const light = p.theme === 'light';
	if (p.l === 'full') {
		await postPhoto(path.relative(FB, file).replace(/\.jpg$/, ''), p.photo, p.h, p.s);
		return;
	}
	if (p.l === 'split') {
		const ph = 780, panelTop = ph;
		const size = headSize(p.h) > 84 ? 84 : headSize(p.h);
		const body = backdrop(W, H)
			+ `<rect width="${W}" height="${ph * 0.25}" fill="url(#topscrim)"/>`
			+ mark(PAD, 70, 100, false)
			+ lines(p.h, { x: PAD, y: panelTop + 120, size, w: 700, f: B.serif, lead: 1.12 })
			+ text(p.s, { x: PAD, y: panelTop + 120 + (p.h.length - 1) * size * 1.12 + 62, size: 36, op: 0.86 })
			+ text(CTA, { x: PAD, y: H - 70, size: 38, w: 700 });
		const img = await photo(p.photo, W, ph);
		await flat(W, H).composite([svgLayer(W, H, backdrop(W, H)), { input: img, top: 0, left: 0 }, svgLayer(W, H, body.replace(backdrop(W, H), ''))])
			.jpeg({ quality: 90, mozjpeg: true }).toFile(file);
		return;
	}
	if (p.l === 'frame') {
		const pw = W - PAD * 2, phh = 800;
		const body = bgLight + mark(PAD, 70, 100, true)
			+ lines(p.h, { x: PAD, y: 245 + 810 + 90, size: 80, w: 700, f: B.serif, fill: B.deep, lead: 1.1 })
			+ text(p.s, { x: PAD, y: 245 + 810 + 90 + (p.h.length - 1) * 88 + 56, size: 34, fill: '#6b6280' });
		await flat(W, H).composite([
			svgLayer(W, H, body),
			{ input: await tile(p.photo, pw, phh, 36), left: PAD, top: 215 },
		]).jpeg({ quality: 90, mozjpeg: true }).toFile(file);
		return;
	}
	if (p.l === 'list') {
		let body = backdrop(W, H) + mark(PAD, 80, 108, false)
			+ lines(p.h, { x: PAD, y: 340, size: 96, w: 700, f: B.serif });
		p.items.forEach((it, i) => {
			const y = 470 + i * 112;
			body += `<circle cx="${PAD + 18}" cy="${y - 12}" r="10" fill="${B.cream}"/>`
				+ text(it, { x: PAD + 60, y, size: 44, w: 600 });
		});
		body += button(H - 200);
		await flat(W, H).composite([svgLayer(W, H, body)]).png({ compressionLevel: 9 }).toFile(file);
		return;
	}
	// text
	const size = headSize(p.h);
	const hh = (p.h.length - 1) * size * 1.12;
	const top = 420;
	const subLines = wrap(p.s, 34);
	let body = (light ? bgLight : backdrop(W, H)) + mark(PAD, 80, 108, light)
		+ lines(p.h, { x: PAD, y: top + size * 0.82, size, w: 700, f: B.serif, fill: ink(p.theme), lead: 1.12 })
		+ lines(subLines, { x: PAD, y: top + hh + size + 70, size: 42, fill: ink(p.theme), op: light ? 0.78 : 0.88, lead: 1.3 })
		+ `<rect x="${PAD}" y="${top - 60}" width="110" height="8" rx="4" fill="${light ? B.purple : B.cream}"/>`;
	body += button(H - 200);
	await flat(W, H).composite([svgLayer(W, H, body)]).png({ compressionLevel: 9 }).toFile(file);
}

function wrap(t, max) {
	const out = []; let line = '';
	for (const w of t.split(' ')) {
		if (!line) line = w; else if ((line + ' ' + w).length <= max) line += ' ' + w; else { out.push(line); line = w; }
	}
	if (line) out.push(line);
	return out;
}

(async () => {
	fs.mkdirSync(OUT, { recursive: true });
	const slug = h => h.join(' ').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
	let md = '# Promo post captions\n\nOne caption per image in `posts/`. All end with the WhatsApp number.\n';
	for (let i = 0; i < POSTS.length; i++) {
		const p = POSTS[i];
		const name = `${String(i + 1).padStart(2, '0')}-${slug(p.h)}`;
		const ext = p.l === 'full' || p.l === 'split' || p.l === 'frame' ? 'jpg' : 'png';
		const file = path.join(OUT, `${name}.${ext}`);
		await render(p, file);
		md += `\n## ${name}.${ext}\n\n${p.c}${p.cta ? '' : `\n\nOrder on WhatsApp: ${B.phone}`}\n\n${p.t} ${tag}\n`;
		console.log(path.basename(file));
	}
	fs.writeFileSync(path.join(OUT, 'CAPTIONS.md'), md);
})();
