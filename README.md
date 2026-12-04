# QR Menu Template

A single reusable static site that serves a digital menu for any number of
restaurants/cafes — each cafe is just a JSON file plus a folder of images.
No backend, no database, no login, no build step.

One example cafe (`the-yummy-place`) is included, fully filled out, using
**placeholder SVG images** so you can see it working immediately. Replace the
placeholders with real photos when you're ready. A blank skeleton (`cafe-two`)
is provided to duplicate for each new cafe.

## How it works

- `index.html`, `style.css`, and `app.js` at the root are shared by every
  cafe — you never duplicate or edit them per cafe.
- Each cafe lives in `/cafes/{cafe-slug}/menu-data.json` plus
  `/cafes/{cafe-slug}/images/`.
- When someone visits `yoursite.pages.dev/the-yummy-place/`, `app.js` reads
  `the-yummy-place` from the URL, fetches
  `/cafes/the-yummy-place/menu-data.json`, and renders the page.
  (Query-param URLs like `/?cafe=the-yummy-place` also work.)
- `_redirects` tells Cloudflare Pages to serve the shared `index.html` for any
  URL that isn't a real file (i.e. any cafe slug), while still serving real
  files (JSON, images, CSS, JS) directly.

## 1. Deploy to Cloudflare Pages (free tier)

1. Push this folder to a new GitHub repository.
2. In the Cloudflare dashboard, go to **Workers & Pages → Create → Pages →
   Connect to Git**, and select your repo.
3. Build settings:
   - **Framework preset:** None
   - **Build command:** *(leave empty)*
   - **Build output directory:** `/` (repo root — or `/menu-template` if you
     nested this folder inside a larger repo)
4. Click **Save and Deploy**. Cloudflare gives you a live URL like
   `https://your-project.pages.dev`.
5. Visit `https://your-project.pages.dev/the-yummy-place/` — the sample menu
   should load.
6. (Optional) Add a custom domain under **Custom domains** in the Pages
   project settings.

## 2. Add a brand-new cafe

1. Duplicate `/cafes/cafe-two/` (a blank starting skeleton) into a new folder
   named after the cafe, e.g. `/cafes/blue-lagoon/`.
2. Edit `blue-lagoon/menu-data.json`:
   - `cafeName`, `subtitle`, `coverImage`, `themeColor` (a hex color used for
     tab highlights and prices), `currency` (defaults to `€`).
   - Optional: `currencyPosition: "after"` to show `5 د.ل` instead of `€5`;
     `coverPosition` / per-category `bannerPosition` (CSS `object-position`,
     e.g. `"center 40%"`) to choose which part of a photo stays in frame;
     `hideIdentity: true` if the cover photo already shows the cafe name.
   - Optional, multiple languages: set `languages: ["en", "ar"]` (the first
     one is the default) and write any text field as
     `{ "en": "Cookies", "ar": "كوكيز" }` instead of a plain string. A
     language toggle appears in the tabs bar; Arabic switches the page to
     RTL. `?lang=ar` in the URL opens a specific language.
   - Each entry in `categories`: `id` (URL-safe, used internally), `name`,
     `bannerImage`, `description`, and its `items`.
   - Each item: `name`, `description`, `allergens` (optional — omit or leave
     `""` if not needed), `image` (optional — omit for no thumbnail), and
     `prices` — an array so you can support multiple sizes, e.g.
     `[{ "label": "300g", "price": "18.00" }, { "label": "400g", "price": "22.00" }]`.
     For a single price, use one entry with `"label": ""`.
   - Tapping an item opens a detail sheet with a large photo, its prices,
     `description`, and the optional `ingredients` and `allergens` fields.
3. Add the cafe's photos into `blue-lagoon/images/` and match the filenames
   used in `menu-data.json` (any web format works: `.jpg`, `.png`, `.webp`,
   `.svg`).
4. Commit and push — Cloudflare Pages redeploys automatically.
5. Run the QR script (see below) to generate that cafe's printable QR code.

No HTML/CSS/JS editing is required for a new cafe — just JSON and images.

## 3. Update an existing cafe's menu

Edit that cafe's `menu-data.json` and/or replace images in its `images/`
folder, then `git push`. Cloudflare Pages redeploys automatically — no QR
regeneration needed unless the cafe's slug (folder name) changes.

## 4. Generate QR codes

The QR script (`generate-qr.js`) loops through every folder in `/cafes/` and
creates a `qr-code.png` (1000×1000 px, error-correction level H) in each one,
encoding that cafe's live menu URL.

```bash
npm install
node generate-qr.js
```

- Skips any cafe that already has a `qr-code.png`.
- Regenerate everything with `node generate-qr.js --force` — useful the first
  time you point this at your real domain, or if the domain changes.
- Each cafe's `qr-code.png` lands in its own folder, e.g.
  `/cafes/the-yummy-place/qr-code.png`, ready to download and print.

## 5. Regenerate QR codes after the domain changes

1. Update `BASE_URL` at the top of `generate-qr.js`.
2. Run `node generate-qr.js --force`.
3. Re-download the updated `qr-code.png` files from each cafe folder.

## Project structure

```
menu-template/
  index.html            shared page shell
  style.css             shared styles (CSS variables for per-cafe theming)
  app.js                shared render logic (fetches + renders menu-data.json)
  _redirects            Cloudflare Pages routing for /cafe-slug/ URLs
  generate-qr.js        QR code generator (Node.js, run locally/CI)
  package.json
  cafes/
    the-yummy-place/    filled-out example cafe (local SVG placeholders)
      menu-data.json
      images/           cover.svg, banners, dish placeholders
    cafe-two/           blank skeleton to duplicate for new cafes
      menu-data.json
      images/
```

(Deploy this folder directly as the Pages output root — or nest it inside a
larger repo and set the output directory accordingly; everything the site
needs lives here.)

## Notes

- Everything renders client-side from `menu-data.json` — there's nothing to
  compile or build.
- Category tabs use native CSS scroll-snap (no JS carousel library), and
  images use native `loading="lazy"`.
- If an item or category image is missing or fails to load, it's handled
  gracefully — items show an accent-tinted disc with the dish's initial,
  banners are simply omitted; no broken-image icons ever appear.
- Per-cafe theming: set `themeColor` in the JSON for the accent color. For
  deeper changes (fonts, background, radii), edit the CSS variables at the
  top of `style.css` — one change restyles every cafe.
- Local testing without a server: some browsers block `fetch()` on `file://`
  URLs. Easiest fix is a one-line local server, e.g.
  `python3 -m http.server 8000` from this folder, then visit
  `http://localhost:8000/the-yummy-place/`. (`npx serve .` works too —
  it's wired up as `npm run serve`.)
