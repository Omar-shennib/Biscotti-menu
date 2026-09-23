/* ============================================================
   QR Menu — renderer. Vanilla JS only.
   Supports: RTL, tagline, locations panel, social links,
   no-price items, no-image item rows, per-cafe themeColor.
   ============================================================ */

const $ = (sel) => document.querySelector(sel);

function cafeId() {
  const q = new URLSearchParams(location.search).get("cafe");
  if (q) return q;
  const seg = location.pathname.split("/").filter(Boolean)[0];
  if (seg && seg !== "index.html" && seg !== "cafes") return seg;
  return "biscotti"; // default demo
}

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const imgSrc = (src, id) =>
  /^https?:\/\//i.test(src) ? src : `/cafes/${id}/${src}`;

/* Replace broken images: thumbs become an initial on a tinted tile,
   cover/banner photos drop out and their container switches to a
   plain accent style (the text on top stays visible). */
function hydrateImages(root) {
  root.querySelectorAll("img[data-thumb]").forEach((img) => {
    const swap = () => {
      const box = img.parentElement;
      box.classList.add("thumb--ph");
      box.textContent = (img.alt || "?").trim().charAt(0).toUpperCase();
    };
    if (img.complete && img.naturalWidth === 0) swap();
    else img.addEventListener("error", swap, { once: true });
  });
  root.querySelectorAll("img[data-vanish]").forEach((img) => {
    const drop = () => {
      const host = img.closest("[data-plain]");
      if (host) host.classList.add(host.dataset.plain);
      img.remove();
    };
    if (img.complete && img.naturalWidth === 0) drop();
    else img.addEventListener("error", drop, { once: true });
  });
}

/* ---------- HTML builders ---------- */

/* currency: symbol string; after: true puts it after the amount ("5 د.ل") */
function priceHtml(prices, currency, after) {
  if (!prices || !prices.length) return "";
  // filter rows that have a non-empty price value
  const rows = prices.filter((p) => p.price && String(p.price).trim());
  if (!rows.length) return "";
  const cur = currency ? `<span class="cur">${esc(currency)}</span>` : "";
  return rows.map((p) => `
    <div class="price">
      ${p.label ? `<span class="plabel">${esc(p.label)}</span>` : ""}
      ${after ? "" : cur}<span class="amount">${esc(p.price)}</span>${after ? cur : ""}
    </div>`).join("");
}

function itemHtml(item, id, cur, catName) {
  const prices = item.prices || (item.price ? [{ price: item.price }] : []);
  const hasPriceValues = prices.some((p) => p.price && String(p.price).trim());
  const hasImage = !!item.image;

  let thumbHtml = "";
  if (hasImage) {
    thumbHtml = `<div class="thumb">
      <img data-thumb loading="lazy" decoding="async"
        src="${esc(imgSrc(item.image, id))}" alt="${esc(item.name)}">
      </div>`;
  }
  // no-thumb class: text-only card when the item has no photo
  const noThumbClass = hasImage ? "" : " no-thumb";

  return `
    <li class="item${noThumbClass}">
      ${thumbHtml}
      <div class="ibody">
        ${catName ? `<span class="cat-tag">${esc(catName)}</span>` : ""}
        <h3>${esc(item.name)}</h3>
        ${item.description ? `<p class="desc">${esc(item.description)}</p>` : ""}
        ${item.allergens ? `<p class="allerg">${esc(item.allergens)}</p>` : ""}
        ${hasPriceValues ? `<div class="prices">${priceHtml(prices, cur.symbol, cur.after)}</div>` : ""}
      </div>
    </li>`;
}

function showItems(html) {
  const menu = $("#menu");
  menu.innerHTML = html;
  hydrateImages(menu);
  // stagger the entrance animation of the cards (capped so long lists stay snappy)
  menu.querySelectorAll(".item").forEach((el, i) => el.style.setProperty("--i", Math.min(i, 8)));
}

function renderCategory(cat, id, cur) {
  const img = cat.bannerImage
    ? `<img data-vanish src="${esc(imgSrc(cat.bannerImage, id))}" alt=""
         ${cat.bannerPosition ? `style="object-position:${esc(cat.bannerPosition)}"` : ""}>`
    : "";
  const hero = `
    <div class="cat-hero${img ? "" : " cat-hero--plain"}" data-plain="cat-hero--plain">
      ${img}
      <div class="cat-hero-text">
        <h2>${esc(cat.name)}</h2>
        ${cat.description ? `<p>${esc(cat.description)}</p>` : ""}
      </div>
    </div>`;
  const body = (cat.items && cat.items.length)
    ? `<ul class="items">${cat.items.map((it) => itemHtml(it, id, cur)).join("")}</ul>`
    : `<p class="empty">قريباً — ترقبوا المزيد</p>`;
  showItems(hero + body);
}

function renderSearch(q, data, id, cur) {
  const needle = q.toLowerCase();
  const hits = data.categories.flatMap((c) =>
    (c.items || [])
      .filter((it) => [it.name, it.description, it.allergens].join(" ").toLowerCase().includes(needle))
      .map((it) => ({ it, cat: c.name })));
  const body = hits.length
    ? `<ul class="items">${hits.map(({ it, cat }) => itemHtml(it, id, cur, cat)).join("")}</ul>`
    : `<p class="empty">لا توجد نتائج لـ "${esc(q)}"</p>`;
  showItems(
    `<div class="results-head"><h2>نتائج البحث</h2><span>${hits.length}</span></div>` + body
  );
}

function showError(detail) {
  ["#cover", "#identity", "#tabsbar", "#menu", "#foot"].forEach((s) => ($(s).hidden = true));
  $("#error-detail").textContent = detail;
  $("#error").hidden = false;
  document.title = "Menu unavailable";
}

/* ---------- Location + Social HTML ---------- */

function locationsSvg() {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
    stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0Z"/>
    <circle cx="12" cy="10" r="3"/></svg>`;
}
function phoneSvg() {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
    stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.69 13a19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 3.61 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L7.91 9.91a16 16 0 0 0 6.09 6.09l.91-.91a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92Z"/>
  </svg>`;
}

function buildLocations(locations, title) {
  if (!locations || !locations.length) return "";
  return `<h2 class="visit-title">${esc(title)}</h2>
    <ul class="locations">` +
    locations.map((loc) => `
      <li class="location">
        <div class="location-body">
          <div class="location-city">${esc(loc.city)}</div>
          ${loc.address ? `<div class="location-addr">${esc(loc.address)}</div>` : ""}
          ${loc.phone ? `<div class="location-num">${esc(loc.phone)}</div>` : ""}
        </div>
        <div class="location-actions">
          ${loc.map ? `<a class="location-map" href="${esc(loc.map)}" target="_blank" rel="noopener"
              aria-label="${esc(loc.city)} — Google Maps" title="Google Maps">${locationsSvg()}</a>` : ""}
          ${loc.phone ? `<a class="location-call" href="tel:${esc(loc.phone)}"
              aria-label="${esc(loc.city)} ${esc(loc.phone)}">${phoneSvg()}</a>` : ""}
        </div>
      </li>`).join("") + `</ul>`;
}

/* Social icons (outline style, 24×24) — shown in this order */
const SOCIAL = {
  instagram: {
    label: "Instagram",
    svg: `<rect x="4" y="4" width="16" height="16" rx="4.5"/><circle cx="12" cy="12" r="3.5"/><path d="M16.5 7.5v.01"/>`,
  },
  tiktok: {
    label: "TikTok",
    svg: `<path d="M21 7.9v4a10 10 0 0 1-5-1.9v4.5a6.5 6.5 0 1 1-8-6.3v4.3a2.5 2.5 0 1 0 4 2V3h4.1A6 6 0 0 0 21 7.9Z"/>`,
  },
  whatsapp: {
    label: "WhatsApp",
    svg: `<path d="m3 21 1.65-3.8a9 9 0 1 1 3.4 2.9L3 21"/><path d="M9 10a.5.5 0 0 0 1 0V9a.5.5 0 0 0-1 0v1a5 5 0 0 0 5 5h1a.5.5 0 0 0 0-1h-1a.5.5 0 0 0 0 1"/>`,
    // JSON may hold a phone number (any format) or a full link
    href: (v) => /^https?:/i.test(v) ? v : `https://wa.me/${String(v).replace(/\D/g, "")}`,
  },
  facebook: {
    label: "Facebook",
    svg: `<path d="M7 10v4h3v7h4v-7h3l1-4h-4V8a1 1 0 0 1 1-1h3V3h-3a5 5 0 0 0-5 5v2H7"/>`,
  },
};

function buildSocial(social) {
  if (!social) return "";
  const links = Object.entries(SOCIAL)
    .filter(([key]) => social[key])
    .map(([key, s]) => `
      <a class="social-link" href="${esc(s.href ? s.href(social[key]) : social[key])}"
        target="_blank" rel="noopener" aria-label="${s.label}" title="${s.label}">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"
          stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${s.svg}</svg>
      </a>`);
  return links.length ? `<div class="social-row">${links.join("")}</div>` : "";
}

/* ---------- Boot ---------- */

(async function load() {
  const id = cafeId();
  let data;
  try {
    const res = await fetch(`/cafes/${encodeURIComponent(id)}/menu-data.json`);
    if (!res.ok) throw new Error(`No menu found for "${id}" (HTTP ${res.status}).`);
    data = await res.json();
    if (!data || !Array.isArray(data.categories))
      throw new Error("menu-data.json is missing a categories array.");
  } catch (err) {
    showError(err.message);
    return;
  }

  const cur = {
    symbol: data.currency ?? "€",
    after: data.currencyPosition === "after",
  };
  const isRtl = !!data.rtl;

  /* RTL */
  if (isRtl) {
    document.documentElement.setAttribute("dir", "rtl");
    document.documentElement.setAttribute("lang", "ar");
  }

  /* Theme */
  if (data.themeColor) {
    document.documentElement.style.setProperty("--accent", data.themeColor);
    $("#meta-theme").setAttribute("content", data.themeColor);
  }

  /* Override bg/card for cream Biscotti aesthetic if explicitly set */
  if (data.bgColor)   document.documentElement.style.setProperty("--bg",   data.bgColor);
  if (data.cardColor) document.documentElement.style.setProperty("--card", data.cardColor);
  if (data.inkColor)  document.documentElement.style.setProperty("--ink",  data.inkColor);

  document.title = `${data.cafeName} — Menu`;

  /* Identity — name + subtitle. Skipped entirely when the cover photo
     already carries the brand (hideIdentity: true in JSON). */
  const identity = $("#identity");
  if (data.hideIdentity) {
    identity.remove();
  } else {
    $("#cafe-name").textContent = data.cafeName || "Menu";
    if (data.subtitle) {
      $("#cafe-subtitle").textContent = data.subtitle;
    } else {
      $("#cafe-subtitle").remove();
    }
    identity.hidden = false;
  }

  /* Cover — photo with the identity laid over its bottom edge */
  if (data.coverImage) {
    const cover = $("#cover");
    cover.innerHTML = `<img data-vanish src="${esc(imgSrc(data.coverImage, id))}"
      alt="${esc(data.cafeName)}" fetchpriority="high"
      ${data.coverPosition ? `style="object-position:${esc(data.coverPosition)}"` : ""}>`;
    if (!data.hideIdentity) {
      identity.className = "cover-brand";
      cover.append(identity);
    }
    cover.hidden = false;
  }

  /* Tagline — right under the cover (or identity) */
  if (data.tagline) {
    const afterEl = data.coverImage ? $("#cover") : ($("#identity") || $("#cover"));
    afterEl.insertAdjacentHTML("afterend",
      `<div class="extras"><p class="cafe-tagline">${esc(data.tagline)}</p></div>`);
  }

  /* Branches + social — at the bottom, above the footer */
  const visitHtml = buildLocations(data.locations, isRtl ? "فروعنا" : "Visit us")
    + buildSocial(data.social);
  if (visitHtml) {
    $("#foot").insertAdjacentHTML("beforebegin", `<section class="visit">${visitHtml}</section>`);
  }

  /* Footer */
  $("#foot-text").textContent = data.cafeName || "";
  $("#foot").hidden = false;

  /* Tabs */
  const tabsEl = $("#tabs");
  const tabsbar = $("#tabsbar");
  let active = 0;

  const select = (i, scroll = true) => {
    active = i;
    tabsEl.querySelectorAll(".tab").forEach((t, j) =>
      t.setAttribute("aria-selected", String(i === j)));
    closeSearch(true);
    renderCategory(data.categories[i], id, cur);
    tabsEl.children[i].scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
    if (scroll) $("#menu").scrollIntoView({ behavior: "smooth", block: "start" });
  };

  tabsEl.innerHTML = data.categories
    .map((c, i) =>
      `<button class="tab" role="tab" aria-selected="${i === 0}" data-i="${i}">${esc(c.name)}</button>`)
    .join("");
  tabsEl.querySelectorAll(".tab").forEach((t) =>
    t.addEventListener("click", () => select(Number(t.dataset.i))));
  tabsbar.hidden = false;

  /* Search */
  const box = $("#searchbox"), input = $("#search-input"), btn = $("#search-btn");
  const openSearch = () => {
    box.hidden = false;
    btn.setAttribute("aria-expanded", "true");
    input.focus();
  };
  function closeSearch(silent) {
    input.value = "";
    box.hidden = true;
    btn.setAttribute("aria-expanded", "false");
    if (!silent) select(active, false);
  }
  btn.addEventListener("click", openSearch);
  $("#search-close").addEventListener("click", () => closeSearch(false));
  input.addEventListener("input", () => {
    const q = input.value.trim();
    if (q) renderSearch(q, data, id, cur);
    else renderCategory(data.categories[active], id, cur);
  });
  input.addEventListener("keydown", (e) => { if (e.key === "Escape") closeSearch(false); });

  /* First paint */
  hydrateImages(document);
  select(0, false);
})();
