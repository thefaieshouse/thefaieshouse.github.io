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
index.html          The entire site
assets/favicon.svg  Browser-tab icon
assets/og.png       Link preview image for WhatsApp / Facebook / Instagram
tools/generate-og.js  Regenerates assets/og.png — not part of the site
robots.txt          Lets search engines index the site
sitemap.xml         Single-URL sitemap
.nojekyll           Tells GitHub Pages to serve files as-is
```

Asset paths are root-relative (`/assets/favicon.svg`), which is correct for a
`username.github.io` repo served from the domain root.

## Editing the common things

| To change | Look for |
|---|---|
| Phone / WhatsApp number | `2349115184343` (WhatsApp links) and `+2349115184343` (`tel:` links) |
| Email address | `thefaieshouse@gmail.com` |
| Colours | The `:root` block at the top of the `<style>` — teal, purple and the washes are all variables |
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
NODE_PATH=../../MINE/elevven-web/tools/node_modules node tools/generate-og.js
```

Re-run it if the business name, tagline or phone number changes.

## Local preview

No server is strictly needed — opening `index.html` in a browser works. But the
root-relative asset paths only resolve properly when served from the root, so
prefer:

```bash
npx serve .
```

## Deployment

This repo is `thefaieshouse/thefaieshouse.github.io`. Pushing to `main`
publishes the site directly; GitHub Pages serves the repo root, so no workflow
or build is involved.
