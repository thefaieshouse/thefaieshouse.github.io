# The Faie's House

One-page website for **The Faie's House** — cakes, confectionery, snacks and
event decoration in Abuja, Nigeria.

Built by [Elevven11 Studio](https://elevven11studio.github.io/) on the Starter
package. Published at
[thefaieshouse.github.io](https://thefaieshouse.github.io/).

## Tech

Plain HTML and CSS in a single file, with about 30 lines of vanilla JavaScript
at the bottom of the page (mobile menu, footer year, scroll reveal). No build
step, no framework, no dependencies. Fonts come from Google Fonts; everything
else is local.

## Structure

```
index.html            The entire site
assets/favicon.svg    Logo and browser-tab icon (cupcake and croissant)
assets/og.png         Link preview image for WhatsApp / Facebook / Instagram
assets/gallery/       Web-sized photos used by the "Our work" carousel
photos-src/           Original camera photos (gitignored, input only)
promo/                Generated social carousels (gitignored, output only)
tools/generate-og.js     Regenerates assets/og.png
tools/process-photos.js  photos-src/ -> assets/gallery/
tools/make-carousels.js  assets/gallery/ -> promo/
tools/make-facebook.js   Facebook page kit -> promo/facebook/
robots.txt            Lets search engines index the site
sitemap.xml           Single-URL sitemap
.nojekyll             Tells GitHub Pages to serve files as-is
```

Nothing under `tools/` is part of the published site; the scripts are run by
hand when the photos or the branding change.

Asset paths are root-relative (`/assets/favicon.svg`), which is correct for a
`username.github.io` repo served from the domain root.

## Editing the common things

| To change | Look for |
|---|---|
| Phone / WhatsApp number | `2349115184343` (WhatsApp links) and `+2349115184343` (`tel:` links) |
| Email address | `thefaieshouse@gmail.com` |
| Colours | The `:root` block at the top of the `<style>`. Brand: purple `#800080`, mint frost `#D6E9DC`, cream `#FFFDD0` |
| Logo | `assets/favicon.svg`. The site header, social card and carousels all load this one file |
| Menu items | The `#menu` section |
| Packages | The `#packages` section |
| FAQ | The `<details class="faq-item">` blocks |

The WhatsApp links carry a pre-filled message in the `?text=` parameter, so a
visitor's chat opens with their enquiry already typed. If you change the
business name, update that text too — it is URL-encoded (`%20` is a space,
`%27` an apostrophe).

## Two things still waiting on the business

Both are marked with an HTML comment where they belong:

1. **Real photos.** The "Our work" gallery currently uses coloured tiles. Drop
   photos into `assets/gallery/` and replace each `<div class="shot">` with an
   `<img src="/assets/gallery/…" alt="…" loading="lazy" />`.
2. **Social links.** The footer and contact section link only to WhatsApp and
   email so far. Instagram, Facebook and TikTok URLs slot into the `.socials`
   block once those pages are live.

## Social preview image

`assets/og.png` is generated, not hand-drawn. It needs `sharp`, which is
already installed in the studio's generator folder:

```bash
NODE_PATH=../../MINE/elevven-web/scripts/node_modules node tools/generate-og.js
```

Re-run it if the business name, tagline or phone number changes.

## Photos

Drop the originals straight off the phone into `photos-src/`, then:

```bash
NODE_PATH=../../MINE/elevven-web/scripts/node_modules node tools/process-photos.js
```

Each photo is auto-rotated, cropped 4:3 on its most detailed region, colour
corrected, sharpened and written to `assets/gallery/` at 1200w and 600w WebP.
EXIF is dropped on the way out, which matters here: phone photos carry GPS
coordinates and this is a business run from someone's home.

Per-photo exposure and white balance live in the `MANIFEST` at the top of the
script. A photo with no entry still processes with sensible defaults. Set
`skip: true` on anything too soft to publish; no amount of sharpening fixes
missed focus.

The script prints the `<figure>` markup for the carousel when it finishes.

## Promotional carousels

```bash
NODE_PATH=../../MINE/elevven-web/scripts/node_modules node tools/make-carousels.js
```

Writes a six-slide carousel to `promo/` in three sizes: `feed` (1080x1350,
Instagram and Facebook), `square` (1080x1080) and `status` (1080x1920, full
screen WhatsApp and Instagram Status). Status keeps wider top and bottom
margins because the app chrome covers those bands.

Photo slides crop from the originals in `photos-src/`, with the same colour
correction as the gallery, and are saved as JPEG; the cover and closing slides
are PNG. Run `tools/process-photos.js` first, since the photo slides look
their source up in its manifest.

Slide copy is the `SLIDES` array in the script. Pass a format name to build
just one, e.g. `node tools/make-carousels.js status`.

## Facebook kit

```bash
NODE_PATH=../../MINE/elevven-web/scripts/node_modules node tools/make-facebook.js
```

Writes the page picture, cover photo and four feed posts to `promo/facebook/`. Page text, captions and boost settings are in `promo/facebook/FACEBOOK-COPY.md`, which is hand-written and gitignored with the rest of `promo/`.

## Topic carousels

```bash
NODE_PATH=../../MINE/elevven-web/scripts/node_modules node tools/make-topics.js
```

Thirty 10-slide carousels at 1080x1350 in `promo/carousels/`, one folder each,
plus `CAPTIONS.md` with a caption and hashtags per carousel. Carousels 01 to 06
sell the business (packages, cakes, small chops, decor, why us, how to order);
the rest are shareable topics such as cake care, party planning and quizzes,
each ending on the WhatsApp slide.

All the words are in `tools/topics.js`; the layout is in `tools/make-topics.js`.
Each topic needs exactly eight content slides. Text is sized to fit, and the
script refuses to write any carousel whose copy still overflows, naming the
slide to shorten. Pass slugs to rebuild only those, e.g.
`node tools/make-topics.js our-cakes`. A photo that is missing or marked
`skip` in the photo manifest falls back to a plain brand slide.

## Printable cut-out cards

```bash
NODE_PATH=../../MINE/elevven-web/scripts/node_modules node tools/make-flyer.js
```

Writes `promo/print/the-faies-house-cutouts-a4.pdf`: one A4 page of 18
cards (three per row, six per column, about 63 x 45mm each, near business-card
size). Each has an ad line, a QR code to the website and the WhatsApp number;
the nine ad lines each appear twice. Print at 100% / "Actual size",
not "Fit to page", or the cards shrink and the cut lines move.

Chrome or Edge lays the page out from HTML and prints it, so text and QR
codes stay vector. The script then decodes every QR code from a 300 dpi
render and fails if any does not read back as the site address. Ad lines are
the `CARDS` array at the top of the script.

## Local preview

No server is strictly needed — opening `index.html` in a browser works. But the
root-relative asset paths only resolve properly when served from the root, so
prefer:

```bash
npx serve .
```

## Deployment

This repo is `thefaieshouse/thefaieshouse.github.io`. Pushing to `main`
publishes the site. The site itself needs no build step; the page is plain HTML
and every asset path is root-relative.

`.github/workflows/jekyll-gh-pages.yml` currently runs a Jekyll build on every
push to `main`. The page has no front matter, so Jekyll copies it through
unchanged and the live site is the same either way. It only adds a build that
can fail. Deleting that workflow and setting Pages back to "Deploy from a
branch" would make `.nojekyll` meaningful again and publish the root as-is.
