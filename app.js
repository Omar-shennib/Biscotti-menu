/* ============================================================
   QR Menu — renderer. Vanilla JS only.
   Supports: RTL, tagline, locations panel, social links,
   no-price items, no-image item rows, per-cafe themeColor.
   ============================================================ */

const $ = (sel) => document.querySelector(sel);

/* ---------- Language ----------
   Text fields in menu-data.json may be a plain string or
   { "en": "...", "ar": "..." }. "languages" lists what a cafe offers;
   the first entry is the default. Choice: ?lang=xx, else last pick. */
const UI = {
  en: {
    nav: "Menu sections", search: "Search the menu", placeholder: "Search for an item…",
    close: "Close search", closeDetail: "Close", ingredients: "Ingredients", allergens: "Allergens", soon: "Coming soon — stay tuned", results: "Search results",
    noResults: (q) => `No results for "${q}"`, visit: "Visit us",
    unavailable: "Menu unavailable", switchTo: "العربية",
  },
  ar: {
    nav: "أقسام القائمة", search: "بحث في القائمة", placeholder: "ابحث عن منتج…",
    close: "إغلاق البحث", closeDetail: "إغلاق", ingredients: "المكونات", allergens: "مسببات الحساسية", soon: "قريباً — ترقبوا المزيد", results: "نتائج البحث",
    noResults: (q) => `لا توجد نتائج لـ "${q}"`, visit: "فروعنا",
    unavailable: "القائمة غير متاحة", switchTo: "English",
  },
};
let lang = new URLSearchParams(location.search).get("lang")
  || localStorage.getItem("lang") || "en";
const ui = () => UI[lang] || UI.en;
const t = (v) => (v && typeof v === "object") ? (v[lang] ?? v.en ?? Object.values(v)[0]) : v;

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

/* items currently on screen, indexed by data-k; reset on every render */
let shown = [];

/* currency: symbol string; after: true puts it after the amount ("5 د.ل") */
function priceHtml(prices, currency, after) {
  if (!prices || !prices.length) return "";
  // filter rows that have a non-empty price value
  const rows = prices.filter((p) => p.price && String(p.price).trim());
  if (!rows.length) return "";
  const cur = currency ? `<span class="cur">${esc(currency)}</span>` : "";
  return rows.map((p) => `
    <div class="price">
      ${p.label ? `<span class="plabel">${esc(t(p.label))}</span>` : ""}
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
        src="${esc(imgSrc(item.image, id))}" alt="${esc(t(item.name))}">
      </div>`;
  }
  // no-thumb class: text-only card when the item has no photo
  const noThumbClass = hasImage ? "" : " no-thumb";

  return `
    <li class="item${noThumbClass}" tabindex="0" role="button"
      data-k="${shown.push({ item, id, cur, catName }) - 1}">
      ${thumbHtml}
      <div class="ibody">
        ${catName ? `<span class="cat-tag">${esc(catName)}</span>` : ""}
        <h3>${esc(t(item.name))}</h3>
        ${item.description ? `<p class="desc">${esc(t(item.description))}</p>` : ""}
        ${item.allergens ? `<p class="allerg">${esc(t(item.allergens))}</p>` : ""}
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
  shown = [];
  const img = cat.bannerImage
    ? `<img data-vanish src="${esc(imgSrc(cat.bannerImage, id))}" alt=""
         ${cat.bannerPosition ? `style="object-position:${esc(cat.bannerPosition)}"` : ""}>`
    : "";
  const hero = `
    <div class="cat-hero${img ? "" : " cat-hero--plain"}" data-plain="cat-hero--plain">
      ${img}
      <div class="cat-hero-text">
        <h2>${esc(t(cat.name))}</h2>
        ${cat.description ? `<p>${esc(t(cat.description))}</p>` : ""}
      </div>
    </div>`;
  const body = (cat.items && cat.items.length)
    ? `<ul class="items">${cat.items.map((it) => itemHtml(it, id, cur)).join("")}</ul>`
    : `<p class="empty">${esc(ui().soon)}</p>`;
  showItems(hero + body);
}

function renderSearch(q, data, id, cur) {
  shown = [];
  const needle = q.toLowerCase();
  const hits = data.categories.flatMap((c) =>
    (c.items || [])
      .filter((it) => [it.name, it.description, it.allergens]
        .flatMap((v) => (v && typeof v === "object") ? Object.values(v) : [v])
        .join(" ").toLowerCase().includes(needle))
      .map((it) => ({ it, cat: t(c.name) })));
  const body = hits.length
    ? `<ul class="items">${hits.map(({ it, cat }) => itemHtml(it, id, cur, cat)).join("")}</ul>`
    : `<p class="empty">${esc(ui().noResults(q))}</p>`;
  showItems(
    `<div class="results-head"><h2>${esc(ui().results)}</h2><span>${hits.length}</span></div>` + body
  );
}

/* ---------- Product detail sheet (native <dialog>) ---------- */

function openDetail(k) {
  const { item, id, cur, catName } = shown[k];
  const prices = item.prices || (item.price ? [{ price: item.price }] : []);
  const section = (title, v) => v
    ? `<h4>${esc(title)}</h4><p>${esc(t(v))}</p>` : "";
  const dlg = $("#detail");
  dlg.innerHTML = `
    <button class="detail-close" aria-label="${esc(ui().closeDetail)}">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
        stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
    </button>
    ${item.image ? `<div class="detail-img"><img data-vanish src="${esc(imgSrc(item.image, id))}"
        alt="${esc(t(item.name))}"></div>` : ""}
    <div class="detail-body">
      ${catName ? `<span class="cat-tag">${esc(catName)}</span>` : ""}
      <h3>${esc(t(item.name))}</h3>
      <div class="prices">${priceHtml(prices, cur.symbol, cur.after)}</div>
      ${item.description ? `<p class="detail-desc">${esc(t(item.description))}</p>` : ""}
      ${section(ui().ingredients, item.ingredients)}
      ${section(ui().allergens, item.allergens)}
    </div>`;
  hydrateImages(dlg);
  dlg.querySelector(".detail-close").addEventListener("click", () => dlg.close());
  dlg.showModal();
  dlg.focus(); // focus the sheet, not the close button (avoids a stray focus ring on tap)
}

function showError(detail) {
  ["#cover", "#identity", "#tabsbar", "#menu", "#foot"].forEach((s) => ($(s).hidden = true));
  $("#error-detail").textContent = detail;
  $("#error").hidden = false;
  $("#error h2").textContent = ui().unavailable;
  document.title = ui().unavailable;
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
    locations.map((l) => ({ ...l, city: t(l.city), address: t(l.address) })).map((loc) => `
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

  /* Language — fall back to the cafe's default if the pick isn't offered */
  const langs = data.languages || [data.rtl ? "ar" : "en"];
  if (!langs.includes(lang)) lang = langs[0];
  const isRtl = lang === "ar";
  document.documentElement.setAttribute("lang", lang);
  document.documentElement.setAttribute("dir", isRtl ? "rtl" : "ltr");
  $("#tabsbar").setAttribute("aria-label", ui().nav);
  $("#search-btn").setAttribute("aria-label", ui().search);
  $("#search-input").setAttribute("aria-label", ui().search);
  $("#search-input").placeholder = ui().placeholder;
  $("#search-close").setAttribute("aria-label", ui().close);
  if (langs.length > 1) {
    const next = langs[(langs.indexOf(lang) + 1) % langs.length];
    const b = document.createElement("button");
    b.className = "lang-btn";
    b.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
      stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="10"/><path d="M2 12h20"/>
      <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>`;
    b.setAttribute("aria-label", ui().switchTo);
    b.title = ui().switchTo;
    b.addEventListener("click", () => {
      localStorage.setItem("lang", next);
      const u = new URL(location.href);
      u.searchParams.delete("lang");
      location.href = u; // ponytail: full reload re-renders everything; fine for a static menu
    });
    $("#search-btn").after(b);
  }

  const cur = {
    symbol: t(data.currency) ?? "€",
    after: data.currencyPosition === "after",
  };
  /* Theme */
  if (data.themeColor) {
    document.documentElement.style.setProperty("--accent", data.themeColor);
    $("#meta-theme").setAttribute("content", data.themeColor);
  }

  /* Override bg/card for cream Biscotti aesthetic if explicitly set */
  if (data.bgColor)   document.documentElement.style.setProperty("--bg",   data.bgColor);
  if (data.cardColor) document.documentElement.style.setProperty("--card", data.cardColor);
  if (data.inkColor)  document.documentElement.style.setProperty("--ink",  data.inkColor);

  document.title = `${t(data.cafeName)} — Menu`;

  /* Identity — name + subtitle. Skipped entirely when the cover photo
     already carries the brand (hideIdentity: true in JSON). */
  const identity = $("#identity");
  if (data.hideIdentity) {
    identity.remove();
  } else {
    $("#cafe-name").textContent = t(data.cafeName) || "Menu";
    if (t(data.subtitle)) {
      $("#cafe-subtitle").textContent = t(data.subtitle);
    } else {
      $("#cafe-subtitle").remove();
    }
    identity.hidden = false;
  }

  /* Cover — photo with the identity laid over its bottom edge */
  if (data.coverImage) {
    const cover = $("#cover");
    cover.innerHTML = `<img data-vanish src="${esc(imgSrc(data.coverImage, id))}"
      alt="${esc(t(data.cafeName))}" fetchpriority="high"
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
      `<div class="extras"><p class="cafe-tagline">${esc(t(data.tagline))}</p></div>`);
  }

  /* Branches + social — at the bottom, above the footer */
  const visitHtml = buildLocations(data.locations, ui().visit)
    + buildSocial(data.social);
  if (visitHtml) {
    $("#foot").insertAdjacentHTML("beforebegin", `<section class="visit">${visitHtml}</section>`);
  }

  /* Footer */
  $("#foot-text").textContent = t(data.cafeName) || "";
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
      `<button class="tab" role="tab" aria-selected="${i === 0}" data-i="${i}">${esc(t(c.name))}</button>`)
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

  /* Tap a product for details. Click on the backdrop (the dialog itself,
     outside its content) closes it; Esc is handled by <dialog>. */
  const menu = $("#menu"), dlg = $("#detail");
  menu.addEventListener("click", (e) => {
    const li = e.target.closest(".item");
    if (li) openDetail(Number(li.dataset.k));
  });
  menu.addEventListener("keydown", (e) => {
    const li = e.target.closest(".item");
    if (li && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); openDetail(Number(li.dataset.k)); }
  });
  dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });

  /* First paint */
  hydrateImages(document);
  select(0, false);
})();
