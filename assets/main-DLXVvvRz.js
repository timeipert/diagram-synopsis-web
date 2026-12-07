import{a as e,c as t,d as n,f as r,i,l as a,n as o,o as s,r as c,s as l,t as u,u as d}from"./startError-jI6k5Pi5.js";var f=`"use strict";
/* Front end of Medieval Figures, the frame: plain JavaScript, no build step, shared by the program on a computer (figures serve)
   and the browser version (web/). It holds what every page needs:
     1 the request to the server or the host (api) and messages (toast, notify, guard);
     2 pictures named in data-api-src / data-api-bg;
     3 routing by the URL hash, with the navigation of index.html (areas and their pages), page titles, the scroll position on
       "back", and the last address of a page (remember);
     4 the quick jump (Ctrl+K or "/"), the help (?), the menu "Daten" with the date of the last backup;
     5 plug-in hooks.
   The pages are in other scripts, loaded after this one in the order of index.html: workbench.js (the figure workbench),
   synopsis-*.js (the diagram synopsis), plugins.js (plug-ins). Each page script adds its routes to \`routes\` and may add entries
   to the quick jump (\`jumpSources\`). See docs/architecture.md. */

const $ = (sel, el = document) => el.querySelector(sel);
const view = $("#view");
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const APP_NAME = "Diagramm-Synopse";

/* ------------------------------------------------------------------ 1 requests and messages */
/* The server. The Python program (figures serve) answers /api/... over HTTP. The browser version (web/src/main.ts) sets
   window.figuresHost before this file runs and answers the same requests itself: api(path, options), imageUrl(path) for the pictures,
   download(path) for files, gate(route name) to send the page to the data page while the browser holds no data. */
const figuresHost = window.figuresHost || null;

/* The names of the built-in tag categories come from the server in English; the pages show them in German. A category the
   researcher renamed keeps her name. */
const TAG_CATEGORIES_EN = { chapter: "Chapter content", diagram: "Diagram content", graphic: "Graphical elements" };
const TAG_CATEGORIES_DE = { chapter: "Kapitelinhalt", diagram: "Diagramminhalt", graphic: "Grafische Elemente" };
function germanCategories(answer) {
  for (const key of ["tag_categories", "categories"]) if (answer && answer[key]) {
    const names = { ...answer[key] };
    for (const [k, en] of Object.entries(TAG_CATEGORIES_EN)) if (names[k] === en) names[k] = TAG_CATEGORIES_DE[k];
    answer[key] = names;
  }
  return answer;
}

async function api(path, { method = "GET", body, form } = {}) {
  if (figuresHost) return germanCategories(await figuresHost.api(path, { method, body, form }));
  const opts = { method };
  if (body !== undefined) { opts.headers = { "Content-Type": "application/json" }; opts.body = JSON.stringify(body); }
  if (form) opts.body = form;
  const res = await fetch("/api" + path, opts);
  if (!res.ok) {
    let detail = res.statusText;
    try { const j = await res.json(); detail = typeof j.detail === "string" ? j.detail : JSON.stringify(j.detail); } catch (_) {}
    throw new Error(detail || \`Fehler \${res.status}\`);
  }
  return germanCategories(await res.json());
}

/* A short message at the bottom of the page, optionally with "Rückgängig" (undo). notify() is the same for an error: it stays longer
   and does not block the page as alert() would. */
let toastTimer;
function toast(message, undo, { error = false } = {}) {
  let el = document.getElementById("toast");
  if (!el) { el = document.createElement("div"); el.id = "toast"; el.setAttribute("role", "status"); document.body.appendChild(el); }
  el.className = error ? "error-toast" : "";
  el.innerHTML = \`<span>\${esc(message)}</span>\${undo ? ' <button class="link" id="toast-undo">Rückgängig</button>' : ""}<button class="link toast-x" title="Schließen">×</button>\`;
  el.hidden = false; clearTimeout(toastTimer);
  if (undo) document.getElementById("toast-undo").onclick = async () => { el.hidden = true; await undo(); };
  el.querySelector(".toast-x").onclick = () => { el.hidden = true; };
  toastTimer = setTimeout(() => { el.hidden = true; }, error ? 15000 : 9000);
}
const notify = message => toast(message, null, { error: true });
/* Wraps an event handler: an error becomes a message instead of an uncaught rejection. */
const guard = fn => async (...a) => { try { return await fn(...a); } catch (e) { notify(e.message); } };

const chip = (t, extra = "") =>
  \`<span class="chip \${t.source === "auto" ? "auto" : ""}" title="\${esc(t.category)}\${t.method ? " · vorgeschlagen von " + esc(t.method) : ""}\${t.confidence != null ? " · Sicherheit " + t.confidence : ""}\${t.evidence ? " · " + esc(t.evidence) : ""}">\${esc(t.name)}\${extra}</span>\`;

async function refreshTagList() {
  const tags = await api("/tags");
  $("#taglist").innerHTML = tags.map(t => \`<option value="\${esc(t.name)}">\${esc(t.category)}</option>\`).join("");
  return tags;
}

/* ------------------------------------------------------------------ 2 pictures */
/* Pictures named in data-api-src (an <img>) or data-api-bg (a box with a background picture) get their address when they appear. */
function loadApiPictures(node) {
  if (node.nodeType !== 1) return;
  const set = (el, attr, apply) => {
    const path = el.getAttribute(attr);
    if (!path || el.dataset.apiShown === path) return;
    el.dataset.apiShown = path;
    Promise.resolve(figuresHost ? figuresHost.imageUrl(path) : path).then(url => { if (el.getAttribute(attr) === path) apply(url); }, () => {});
  };
  for (const el of [node, ...node.querySelectorAll("[data-api-src], [data-api-bg]")]) {
    if (el.hasAttribute("data-api-src")) set(el, "data-api-src", url => { el.src = url; });
    if (el.hasAttribute("data-api-bg")) set(el, "data-api-bg", url => { el.style.backgroundImage = \`url('\${url}')\`; });
  }
}
new MutationObserver(list => list.forEach(m => {
  m.addedNodes.forEach(loadApiPictures);
  if (m.type === "attributes") loadApiPictures(m.target);
})).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-api-src", "data-api-bg"] });
document.addEventListener("click", e => {   // files of the browser version (the export of snippets)
  const link = figuresHost && e.target.closest && e.target.closest("a[href^='/api/']:not([data-download])");
  if (link) { e.preventDefault(); figuresHost.download(link.getAttribute("href")); }
});

/* ------------------------------------------------------------------ 3 routing and navigation */
const routes = {};   // name -> function(arg, params); filled by the page scripts (workbench.js, synopsis-*.js, plugins.js)

/* The address "#/name/arg?params". The key of a page is its name, and for the synopsis "synopsis/arg", because all synopsis pages
   share one route. A link in the header says in data-route which keys mark it as the current page (several, separated by
   spaces); plug-ins may use data-nav with a route name. The link's nearest [data-area] is the area: its sub-menu is shown. */
function parseHash() {
  const [path, query = ""] = location.hash.replace(/^#\\/?/, "").split("?");
  const [name = "", arg] = path.split("/");
  return { name, arg, params: new URLSearchParams(query) };
}
const pageKey = ({ name, arg }) => name === "synopsis" ? \`synopsis/\${arg || ""}\` : name;
const navLinks = () => document.querySelectorAll("header [data-route], header [data-nav]");
const linkKeys = a => (a.dataset.route || a.dataset.nav).split(/\\s+/);

function markNavigation(key) {
  let current = null;
  navLinks().forEach(a => { const on = linkKeys(a).includes(key); a.classList.toggle("active", on); if (on && !current) current = a; });
  const area = current && current.closest("[data-area]") ? current.closest("[data-area]").dataset.area : "";
  document.querySelectorAll("header .areas [data-area]").forEach(el => el.classList.toggle("active", el.dataset.area === area));
  document.querySelectorAll("header .subnav").forEach(el => { el.hidden = el.dataset.area !== area; });
  document.body.dataset.currentArea = area;   // not data-area, which marks the elements of an area
  return current;
}

/* The title of the browser tab: a page may set view.dataset.title; otherwise the first heading or the name of the menu entry. */
function setTitle(current) {
  const heading = view.querySelector("h1");
  const label = view.dataset.title || (heading && heading.textContent.trim().length <= 60 ? heading.textContent.trim() : "") || (current ? current.textContent.trim() : "");
  document.title = label ? \`\${label} · \${APP_NAME}\` : APP_NAME;
}

/* A page that knows a better title than its heading (the synopsis with its loci) sets it, also after a filter changed. */
function pageTitle(label) { view.dataset.title = label; document.title = \`\${label} · \${APP_NAME}\`; }

/* The last address of some pages is kept, so that the menu entry leads back to the same filters (the synopsis, the snippets).
   setUrl() changes the address of the shown page without a new entry in the history; pages use it when a filter changes. */
const REMEMBERED = ["synopsis/view", "snippets"];
const store = { get: k => { try { return localStorage.getItem(k); } catch (_) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (_) {} } };
function remember() {
  const key = pageKey(parseHash());
  if (!REMEMBERED.includes(key)) return;
  store.set("figures.last." + key, location.hash);
  restoreRemembered();
}
function restoreRemembered() {
  for (const key of REMEMBERED) {
    const hash = store.get("figures.last." + key);
    if (hash) document.querySelectorAll(\`header a[data-route~="\${key}"]\`).forEach(a => { a.href = hash; });
  }
}
function setUrl(hash) { history.replaceState(history.state, "", hash); remember(); }

/* The scroll position. "Back" and "forward" return to where the page was left; a new page starts at the top; drawing the same
   page again (after a change) keeps the position. An entry of the history that was seen carries a number in history.state. */
const scrollOf = new Map();   // URL -> scroll position when it was left
let shownUrl = "", entryCount = 0;
window.addEventListener("hashchange", e => { if (e.oldURL) scrollOf.set(e.oldURL, scrollY); });

async function route() {
  const { name, arg, params } = parseHash();
  if (figuresHost && figuresHost.gate) { const to = await figuresHost.gate(name); if (to) { location.hash = to; return; } }
  if (!name) { history.replaceState(history.state, "", "#/synopsis"); return route(); }   // the synopsis is the start page
  const again = location.href === shownUrl, seen = history.state && history.state.entry, y = scrollY;
  if (!seen) history.replaceState({ ...(history.state || {}), entry: ++entryCount }, "");
  shownUrl = location.href;
  const current = markNavigation(pageKey({ name, arg }));
  closeMenus();
  view.dataset.title = "";
  document.body.classList.add("is-loading");
  const page = routes[name];
  try {
    if (page) await page(arg, params);
    else view.innerHTML = \`<h1>Seite nicht gefunden</h1><p>Die Adresse <code>\${esc(location.hash)}</code> gehört zu keiner Seite. <a href="#/synopsis">Zur Startseite</a> · <button class="link" data-open="jump">Springen zu …</button></p>\`;
  } catch (e) {
    view.innerHTML = \`<p class="error">\${esc(e.message)}</p><p><button class="link" onclick="figures.route()">Noch einmal versuchen</button> · <a href="#/synopsis">Zur Startseite</a></p>\`;
  }
  document.body.classList.remove("is-loading");
  setTitle(current);
  remember();
  checkFeatures();
  scrollTo(0, again ? y : seen ? (scrollOf.get(location.href) || 0) : 0);
}
window.addEventListener("hashchange", route);

/* ------------------------------------------------------------------ 4 menus, quick jump, help, backup */
function closeMenus(except) {
  document.querySelectorAll("details.menu[open], details.pick[open]").forEach(d => { if (d !== except && !d.contains(except)) d.open = false; });
}
document.addEventListener("click", e => {   // a menu or drop-down closes on a click outside it, and after a link in it was chosen
  closeMenus(e.target.closest("details.menu, details.pick"));
  if (e.target.closest("details.menu a")) closeMenus();
});

/* Which parts this server provides (/api/features): the coding editor needs its library, the menu "Experimente" needs a plug-in.
   An element with data-tool="x" is shown only when features.x is true. The browser version has no plug-ins.
   The browser version answers only once it holds data, so the question is asked again after each page until it was answered. */
const provided = v => Array.isArray(v) ? v.length > 0 : !!v;   // "plugins" is the list of loaded plug-ins
let featuresKnown = false;
function checkFeatures() {
  if (featuresKnown) return;
  api("/features").then(f => { featuresKnown = true; document.querySelectorAll("[data-tool]").forEach(el => { el.hidden = !provided(f[el.dataset.tool]); }); }, () => {});
}

/* The quick jump: a field that finds pages, loci, manuscripts and saved views by a part of their name. Page scripts add sources:
   jumpSources.push(async query => [{ label, hint, href, always? }]); an entry with \`always\` is offered for every query (e.g. a
   keyword search for the typed text). */
const jumpSources = [];
const fold = s => String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
function menuEntries() {
  const seen = new Set(), out = [];
  document.querySelectorAll("header a[href]").forEach(a => {
    const label = a.textContent.replace(/[▾↗]/g, "").trim(), href = a.getAttribute("href");
    if (!label || a.matches(".brand") || a.closest("[hidden]") || seen.has(label + href)) return;
    seen.add(label + href);
    const area = a.closest("[data-area]"), areaLink = area && $(\`header .areas [data-area="\${area.dataset.area}"]\`);
    out.push({ label, hint: "Seite" + (areaLink && areaLink !== a ? " · " + areaLink.textContent.replace(/[▾↗]/g, "").trim() : ""), href, download: a.hasAttribute("download") ? a.dataset.download || "" : null });
  });
  return out;
}
function openJump() {
  let dlg = document.getElementById("quick-jump");
  if (!dlg) {
    dlg = document.createElement("dialog");
    dlg.id = "quick-jump"; dlg.className = "jump-dialog";
    dlg.innerHTML = \`<input type="search" id="jump-q" placeholder="Seite, Diagrammstelle (z. B. C.2), Handschrift, gespeicherte Ansicht …" autocomplete="off" aria-label="Springen zu">
      <div id="jump-list" role="listbox"></div><p class="muted small jump-keys">↑ ↓ wählen · Enter öffnen · Esc schließen</p>\`;
    document.body.appendChild(dlg);
    dlg.addEventListener("click", e => { if (e.target === dlg) dlg.close(); });
  }
  const input = $("#jump-q", dlg), list = $("#jump-list", dlg);
  let entries = menuEntries(), shown = [], at = 0;
  const loaded = Promise.all(jumpSources.map(source => source().catch(() => []))).then(lists => { entries = [...menuEntries(), ...lists.flat()]; draw(); });
  const always = q => jumpSources.flatMap(source => source.always ? source.always(q) : []);
  function draw() {
    const q = fold(input.value.trim()), words = q.split(/\\s+/).filter(Boolean);
    const score = e => { const l = fold(e.label), all = l + " " + fold(e.hint || ""); if (!words.every(w => all.includes(w))) return -1; return l.startsWith(q) ? 0 : l.includes(q) ? 1 : 2; };
    shown = words.length ? entries.map(e => [score(e), e]).filter(([s]) => s >= 0).sort((a, b) => a[0] - b[0]).map(([, e]) => e).slice(0, 40) : entries.slice(0, 40);
    if (words.length) shown.push(...always(input.value.trim()));
    at = Math.min(at, Math.max(0, shown.length - 1));
    list.innerHTML = shown.map((e, i) => \`<a class="jump-item \${i === at ? "on" : ""}" href="\${esc(e.href)}" data-i="\${i}" role="option"><span>\${esc(e.label)}</span><small class="muted">\${esc(e.hint || "")}</small></a>\`).join("")
      || '<p class="muted small">Nichts gefunden.</p>';
    const on = list.querySelector(".on"); if (on) on.scrollIntoView({ block: "nearest" });
  }
  const go = e => {
    dlg.close();
    if (!e) return;
    if (e.download !== null && e.download !== undefined) { const a = $(\`header a[href="\${CSS.escape(e.href)}"]\`); if (a) a.click(); }
    else location.href = e.href;
  };
  input.oninput = () => { at = 0; draw(); };
  input.onkeydown = e => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); at = (at + (e.key === "ArrowDown" ? 1 : -1) + shown.length) % Math.max(1, shown.length); draw(); }
    else if (e.key === "Enter") { e.preventDefault(); go(shown[at]); }
  };
  list.onclick = e => { const a = e.target.closest(".jump-item"); if (a) { e.preventDefault(); go(shown[+a.dataset.i]); } };
  input.value = ""; draw();
  if (!dlg.open) dlg.showModal();
  input.focus();
  return loaded;
}

/* The help: what the areas are for, where the data are, the keys. */
function openHelp() {
  let dlg = document.getElementById("help-dialog");
  if (!dlg) { dlg = document.createElement("dialog"); dlg.id = "help-dialog"; dlg.className = "help-dialog"; document.body.appendChild(dlg); dlg.addEventListener("click", e => { if (e.target === dlg) dlg.close(); }); }
  const browser = !!figuresHost;
  dlg.innerHTML = \`<button class="link dialog-x" title="Schließen (Esc)">×</button><h1>Hilfe</h1>
    <div class="help-grid">
      <section><h2>Bereiche</h2>
        <p><strong>Synopse</strong>: die vorgeschnittenen Diagramme vieler Handschriften. Einordnen nach Diagrammstelle, Schema und Differenzierungsebene, nebeneinander vergleichen; jede Änderung steht im Verlauf und lässt sich zurücknehmen.</p>
        <p><strong>Werkbank</strong>: ganze Handschriftenseiten (Hochladen, PDF, IIIF), Figuren von Hand ausschneiden, Tags, Figurengruppen, Edition nach Kapiteln.</p>
        <p><strong>Codierung</strong>: ein Diagramm als Zeichen, Beziehungen und Bedeutungen auf dem Bild zeichnen (eigene Seite).</p></section>
      <section><h2>Typischer Weg</h2>
        <ol><li><a href="#/synopsis/select">Stellen wählen</a> oder <a href="#/synopsis/manuscripts">Handschriften ankreuzen</a>,</li>
          <li>in der <a href="#/synopsis/view">Synopse</a> Schema und Ebene eintragen oder Karten in eine andere Schema-Gruppe ziehen,</li>
          <li>im <a href="#/synopsis/overview">Überblick</a> prüfen, wo noch etwas fehlt,</li>
          <li>ein <a href="#/synopsis/history">Verlauf</a> zeigt jede Änderung.</li></ol></section>
      <section><h2>Tastenkürzel</h2>
        <table class="keys"><tr><td><kbd>Strg</kbd> <kbd>K</kbd> oder <kbd>/</kbd></td><td>Springen zu einer Seite, Stelle, Handschrift</td></tr>
          <tr><td><kbd>?</kbd></td><td>diese Hilfe</td></tr><tr><td><kbd>Esc</kbd></td><td>Fenster und Menüs schließen</td></tr>
          <tr><td><kbd>Alt</kbd> <kbd>←</kbd></td><td>zurück; die Seite steht wieder an derselben Stelle</td></tr>
          <tr><td><kbd>←</kbd> <kbd>↑</kbd> <kbd>→</kbd> <kbd>↓</kbd></td><td>Werkbank: den gewählten Rahmen verschieben (<kbd>Shift</kbd>: 10 px)</td></tr></table></section>
      <section><h2>Daten</h2>
        <p>\${browser ? "Die Daten liegen <strong>nur in diesem Browser</strong>. Ein Backup (Zip) ist die einzige Sicherung: regelmäßig herunterladen und sicher ablegen. Auf der Seite <a href=\\"#/data\\">Daten</a> lässt sich ein Backup laden." : "Die Daten liegen im Datenordner des Programms (<code>FIGURES_DATA</code>). Ein Backup (Zip) enthält alle Daten und Bilder."}
          Jede Änderung wird sofort gespeichert.</p>
        <p class="small muted">\${esc(backupText())}</p></section>
    </div>\`;
  dlg.querySelector(".dialog-x").onclick = () => dlg.close();
  dlg.onclick = e => { if (e.target.closest("a[href^='#']")) dlg.close(); else if (e.target === dlg) dlg.close(); };
  if (!dlg.open) dlg.showModal();
}

/* The date of the last backup downloaded from this browser (kept in the browser's local storage). In the browser version the data
   exist only in the browser, so the menu "Daten" shows a mark when there is no backup of the last seven days. */
const BACKUP_KEY = "figures.lastBackup";
function noteBackup() { store.set(BACKUP_KEY, new Date().toISOString()); showBackupState(); }
function backupDays() { const t = Date.parse(store.get(BACKUP_KEY) || ""); return Number.isNaN(t) ? null : Math.floor((Date.now() - t) / 86400000); }
function backupText() {
  const days = backupDays();
  if (days === null) return "Aus diesem Browser wurde noch kein Backup heruntergeladen.";
  const when = new Date(Date.parse(store.get(BACKUP_KEY))).toLocaleDateString("de-DE");
  return \`Letztes Backup aus diesem Browser: \${when}\${days ? \` (vor \${days} Tag\${days > 1 ? "en" : ""})\` : " (heute)"}.\`;
}
const backupDue = () => { const days = backupDays(); return days === null || days >= 7; };
function showBackupState() {
  const note = $("#backup-note"); if (note) note.textContent = backupText();
  const mark = $("#backup-due"); if (mark) mark.hidden = !(figuresHost && backupDue());
}
// figures serve: the backup is a plain link; the browser version notes the date itself once the file was made (web/src/dataPage.ts)
document.addEventListener("click", e => { if (!figuresHost && e.target.closest && e.target.closest("a[data-download='backup']")) noteBackup(); });

/* Keys and buttons that open the quick jump and the help. A key typed into a field is left to the field. */
document.addEventListener("keydown", e => {
  const typing = e.target.closest && e.target.closest("input, textarea, select, [contenteditable]");
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); openJump(); }
  else if (typing || e.ctrlKey || e.metaKey || e.altKey) return;
  else if (e.key === "/") { e.preventDefault(); openJump(); }
  else if (e.key === "?") { e.preventDefault(); openHelp(); }
  else if (e.key === "Escape") closeMenus();
});
document.addEventListener("click", e => {
  const b = e.target.closest && e.target.closest("[data-open]"); if (!b) return;
  e.preventDefault();
  if (b.dataset.open === "jump") openJump(); else if (b.dataset.open === "help") openHelp();
});

/* ------------------------------------------------------------------ 5 plug-ins */
/* The experiments repository (medieval-figures-lab) adds pages and buttons for its automatic methods through /plugins.js, loaded
   after the page scripts (index.html). It adds routes to \`routes\`, entries to the menu "Experimente" (the element
   [data-hook="tools-menu"]), and functions to \`hooks\`; each hook function is called as fn(element, context) when the element is
   drawn: pageToolbar (page view toolbar; {page}), snippetPanel and snippetActions (snippet editor; {snip, page}),
   snippetBoxChanged (the box of the selected snippet moved; {snip}), galleryCard (actions of a gallery card; {id}). */
const hooks = { pageToolbar: [], snippetPanel: [], snippetActions: [], snippetBoxChanged: [], galleryCard: [] };
function runHooks(name, el, ctx) { if (!el) return; for (const fn of hooks[name]) { try { fn(el, ctx); } catch (e) { console.error("plug-in hook", name, e); } } }
window.figures = { api, routes, hooks, esc, chip, guard, toast, notify, route: () => route(), view, jumpSources, noteBackup, backupText, backupDue, setUrl, pageTitle, openJump, openHelp };

// after every script (workbench.js, synopsis-*.js, plugins.js) has registered its routes; the browser version adds these scripts after the page loaded
function start() { restoreRemembered(); showBackupState(); route(); }
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else setTimeout(start);
`,p=`"use strict";
/* Diagram synopsis front end, part 1 of 5: the pages' routes, helpers, the filter drop-downs and the diagram card.
   The synopsis is split into five classic scripts that share their globals and are loaded in this order (index.html):
   synopsis-cards.js, synopsis-detail.js, synopsis-dialogs.js, synopsis-pages.js, synopsis-settings.js. They use the helpers of app.js
   ($, view, api, esc, guard, toast, notify, setUrl, route, routes, jumpSources). Plan and decisions: docs/diagram-synopsis-plan.md.

   Pages (the address after "#/synopsis"):
     (nothing)                start page
     /manuscripts[?edit=ID]   manuscript table: tick, edit, add
     /manuscript?id=ID        the diagrams of one manuscript in the order of the work: hide, edit, add, delete
     /view?locus=C.2&...      synopsis: the diagrams of chosen loci or manuscripts side by side (the locus strip chooses the loci)
     /overview                manuscripts (rows) by loci (columns): which schema, absent, or not checked
     /stats, /history, /tags  statistics of the schemas, the change history, the tags
     /settings                the fields of manuscripts and diagrams (names, order, visibility, fields of her own)
     /item?id=ID              one diagram on a page of its own (for a second window)
   A filter with several values repeats its parameter (locus=C.2&locus=C.5). */

const SYN_NONE = "_none";   // value of the schema and level filters for "no value"
const SYN_FILTERS = ["locus", "siglum", "century", "origin", "schema", "level", "hand", "tag", "source"];
const PICKS = SYN_FILTERS.filter(k => k !== "locus");   // drop-downs of the synopsis
const MAIN_PICKS = ["locus", "siglum", "century", "origin", "schema"];   // the five filters of the researcher's mock-up
const MORE_PICKS = PICKS.filter(k => !MAIN_PICKS.includes(k));
const OV_FILTERS = ["locus", "siglum", "century", "origin"];
const MS_FILTERS = ["book", "chapter", "locus"];   // the filters of the one-manuscript view

/* The pages of the synopsis by the part of the address after "#/synopsis/"; an unknown part shows the start page. */
const SYN_PAGES = {   // the functions are in synopsis-pages.js and synopsis-settings.js, loaded after this script
  "": () => synopsisStart(), view: p => synopsisView(p), manuscripts: p => synopsisManuscripts(p), manuscript: p => synopsisManuscript(p),
  overview: p => synopsisOverview(p), select: () => synopsisSelect(), search: () => synopsisSearch(), history: () => synopsisHistory(),
  stats: () => synopsisStats(), tags: () => synopsisTags(), item: p => synopsisItemPage(p), settings: () => synopsisSettings(),
};
routes.synopsis = (arg, params) => { clearSelection(); return (SYN_PAGES[arg || ""] || SYN_PAGES[""])(params); };

/* The header of the page and the bar of filters stay in view while the diagrams scroll: their heights are CSS variables, so that
   the bar sticks below the header and the headings of the loci stick below the bar. */
let stickyObserver = null;
function trackStickyHeights() {
  const root = document.documentElement, header = document.querySelector("header"), head = document.querySelector(".syn-head");
  const set = () => { root.style.setProperty("--header-h", (header ? header.offsetHeight : 0) + "px"); root.style.setProperty("--head-h", (head ? head.offsetHeight : 0) + "px"); };
  if (stickyObserver) stickyObserver.disconnect();
  stickyObserver = new ResizeObserver(set);
  if (header) stickyObserver.observe(header);
  if (head) stickyObserver.observe(head);
  set();
}

/* ------------------------------------------------------------------ 1 helpers */
const friedlein = l => l && l.friedlein_page ? \`Friedlein S. \${l.friedlein_page}\${l.friedlein_line ? ", Z. " + l.friedlein_line : ""}\` : "";
const locusLine = l => [l.book ? \`Buch \${l.book}\` : "", l.chapter ? \`Kapitel \${l.chapter}\` : "", friedlein(l)].filter(Boolean).join(" · ");
const flash = el => { const s = el && el.querySelector(".saved"); if (!s) return; s.hidden = false; clearTimeout(s.t); s.t = setTimeout(() => s.hidden = true, 1200); };

function synHash(page, f, extra = {}, keys = SYN_FILTERS) {
  const p = new URLSearchParams();
  for (const k of keys) (f[k] || []).forEach(v => p.append(k, v));
  if (f.q) p.set("q", f.q);
  for (const [k, v] of Object.entries(extra)) if (v) p.set(k, v);
  return \`#/synopsis/\${page}\${p.toString() ? "?" + p.toString() : ""}\`;
}
const readFilters = (params, keys) => Object.fromEntries(keys.map(k => [k, params.getAll(k)]));

/* ------------------------------------------------------------------ 2 filter drop-downs */
/* A drop-down with check boxes; several values can be ticked. \`options\`: [{value, label, count?}]. */
function pickHtml(key, label, options, selected) {
  return \`<details class="pick" data-key="\${key}"><summary>\${esc(label)}\${selected.length ? \` <span class="pick-n">\${selected.length}</span>\` : ""}</summary>
    <div class="pick-list">\${options.map(o => \`<label><input type="checkbox" value="\${esc(o.value)}" \${selected.includes(String(o.value)) ? "checked" : ""}> \${esc(o.label)}\${o.count != null ? \` <small class="muted">\${o.count}</small>\` : ""}</label>\`).join("") || '<span class="muted small">nichts zur Auswahl</span>'}
    \${selected.length ? '<button class="link pick-clear">keine</button>' : ""}</div></details>\`;
}
/* Reads the ticked values into \`f[key]\` and calls \`changed(key)\`, which redraws the bar; the drop-down stays open while ticking. */
function bindPicks(bar, f, changed) {
  bar.onchange = e => {
    const pick = e.target.closest("details.pick"); if (!pick) return;
    const key = pick.dataset.key;
    f[key] = [...pick.querySelectorAll("input:checked")].map(i => i.value);
    changed(key);
    const again = bar.querySelector(\`details.pick[data-key="\${key}"]\`); if (again) again.open = true;
  };
  bar.onclick = e => {
    if (!e.target.classList.contains("pick-clear")) return;
    const key = e.target.closest("details.pick").dataset.key; f[key] = []; changed(key);
  };
}

/* The loci in the order of the work, grouped by chapter. The chapter label stands for all loci of the chapter.
   o.link: chips are links to the synopsis (start page); otherwise buttons that toggle \`selected\` (see bindStrip).
   o.counts: code -> number on the chip (default: the number of diagrams at the locus). */
function locusStrip(loci, selected, o = {}) {
  const groups = [];
  for (const l of loci) {
    const key = \`\${l.book}|\${l.chapter ?? 0}\`;
    let g = groups.find(x => x.key === key);
    if (!g) groups.push(g = { key, book: l.book, chapter: l.chapter, loci: [] });
    g.loci.push(l);
  }
  const multiBook = new Set(loci.map(l => l.book)).size > 1;
  const count = l => o.counts ? o.counts[l.code] : l.item_count;
  const chip = l => {
    const on = selected.includes(l.code) ? "on" : "", title = esc(locusLine(l));
    return o.link ? \`<a class="chip filter \${on}" href="\${synHash("view", { locus: [l.code] })}" title="\${title}">\${esc(l.code)} <small>\${count(l)}</small></a>\`
      : \`<button class="chip filter \${on}" data-locus="\${esc(l.code)}" title="\${title}">\${esc(l.code)} <small>\${count(l)}</small></button>\`;
  };
  return \`<div class="locus-strip">\${groups.map(g => {
    const label = g.chapter ? \`\${multiBook ? g.book + " " : ""}Kapitel \${g.chapter}\` : \`Buch \${g.book}\`;
    const codes = g.loci.map(l => l.code);
    const head = o.link ? \`<a class="strip-label" href="\${synHash("view", { locus: codes })}" title="Alle Stellen dieses Kapitels">\${label}</a>\`
      : \`<button class="strip-label" data-chapter="\${esc(codes.join(","))}" title="Alle Stellen dieses Kapitels">\${label}</button>\`;
    return \`<div class="strip-group">\${head}\${g.loci.map(chip).join("")}</div>\`;
  }).join("")}</div>\`;
}
/* Entries of the quick jump (app.js): the loci, the manuscripts with diagrams, the saved views; and for any typed text the keyword
   search in the synopsis. */
const synopsisJump = async () => {
  const [opt, views] = await Promise.all([api("/synopsis/options"), api("/synopsis/views")]);
  return [
    ...opt.loci.map(l => ({ label: l.code, hint: \`Diagrammstelle · \${locusLine(l)} · \${l.item_count} Diagramme\`, href: synHash("view", { locus: [l.code] }) })),
    ...opt.manuscripts.filter(m => m.item_count).map(m => ({ label: m.siglum, hint: \`Handschrift · \${m.item_count} Diagramme\${m.origin ? " · " + m.origin : ""}\`, href: \`#/synopsis/manuscript?id=\${m.id}\` })),
    ...views.map(v => ({ label: v.name, hint: "Gespeicherte Ansicht der Synopse", href: \`#/synopsis/view\${v.query ? "?" + v.query : ""}\` })),
  ];
};
synopsisJump.always = q => [{ label: \`Suche „\${q}“\`, hint: "in Kommentaren, Händen, Siglen und Tags der Synopse", href: synHash("view", { q }) }];
jumpSources.push(synopsisJump);

const toggled = (list, values) => values.every(v => list.includes(v)) ? list.filter(v => !values.includes(v)) : [...new Set([...list, ...values])];
/* Clicks on the chips, the chapter labels and the "all" chip of a toggling strip; \`changed(selection)\` gets the new selection. */
function bindStrip(el, getSelected, changed) {
  el.onclick = e => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.hasAttribute("data-all")) changed([]);
    else if (b.dataset.locus) changed(toggled(getSelected(), [b.dataset.locus]));
    else if (b.dataset.chapter) changed(toggled(getSelected(), b.dataset.chapter.split(",")));
  };
}

/* How the diagrams are laid out: "same height" (every image as high as the slider says) or "equal boxes" (a grid with the number
   of columns the slider says, every image fitted into a box of the same size, which makes versions easy to compare). */
const layoutHtml = () => \`<label title="Wie die Diagramme angeordnet werden">Anordnung <select id="layout"><option value="hover">nur Bilder, Angaben beim Darüberfahren</option><option value="compact">kompakt (Text unter dem Bild)</option><option value="height">Bild und Text nebeneinander</option><option value="grid">gleich große Felder</option></select></label>
  <label><span id="size-label"></span> <input type="range" id="h"></label>\`;
/* The default arrangement depends on the window: "compact" (text under the image) fits several diagrams side by side on a small screen,
   "height" (text beside the image, as in the mock-up) needs a wide window. */
const defaultMode = () => window.innerWidth < 1500 ? "compact" : "height";   // "hover" is only used when it is chosen
const smallImages = mode => mode === "compact" || mode === "hover";
const readLayout = (params, h) => {
  const mode = ["grid", "height", "compact", "hover"].includes(params.get("mode")) ? params.get("mode") : defaultMode();
  return { mode, cols: +(params.get("cols") || 4), h: +(params.get("h") || (smallImages(mode) ? Math.round(h * 0.75) : h)) };
};
const layoutParams = (ui, h) => ({ mode: ui.mode !== defaultMode() ? ui.mode : "", cols: ui.mode === "grid" && ui.cols !== 4 ? ui.cols : "", h: ui.h !== (smallImages(ui.mode) ? Math.round(h * 0.75) : h) ? ui.h : "" });
function bindLayout(ui, target, changed) {
  const select = $("#layout"), slider = $("#h"), label = $("#size-label");
  const show = () => {
    const grid = ui.mode === "grid";
    select.value = ui.mode; label.textContent = grid ? "Spalten" : "Bildhöhe";
    Object.assign(slider, { min: grid ? 2 : 80, max: grid ? 12 : 500, step: grid ? 1 : 10, value: grid ? ui.cols : ui.h });
    target.classList.toggle("grid-mode", grid); target.classList.toggle("compact-mode", ui.mode === "compact"); target.classList.toggle("hover-mode", ui.mode === "hover"); target.style.setProperty("--h", ui.h + "px"); target.style.setProperty("--cols", ui.cols);
  };
  select.onchange = () => { ui.mode = select.value; show(); changed(); };
  slider.oninput = () => { if (ui.mode === "grid") ui.cols = +slider.value; else ui.h = +slider.value; show(); };
  slider.onchange = changed;
  show();
}

/* ------------------------------------------------------------------ 3 diagram card */
/* Pictures. An <img> says what it shows (\`data-pic\` = image id, \`data-max\`, \`data-rot\`, \`data-tilt\`, or \`data-edition\` = id of an edited
   schema) and the host gives its address: the program that runs on a computer serves them from its web address; the browser version makes
   them in the browser and gives object URLs (web/src/host.ts sets \`window.synopsisHost\`). The same goes for the downloads. */
const host = window.synopsisHost || {
  pictureUrl: (id, o) => Promise.resolve(\`/api/synopsis/images/\${id}?\${o.max ? "max=" + o.max + "&" : ""}rot=\${o.rot || 0}\${o.tilt ? "&tilt=" + o.tilt : ""}\`),
  editionImageUrl: id => Promise.resolve(\`/api/synopsis/editions/\${id}/image?v=\${Date.now()}\`),
  download: null,   // links with data-download work as plain links
};
const picAttrs = (it, imageId, max) => \`data-pic="\${imageId}"\${max ? \` data-max="\${max}"\` : ""} data-rot="\${it.rotation}"\${it.tilt ? \` data-tilt="\${it.tilt}"\` : ""}\`;
/* Loads the picture of an <img> (again after it was turned or straightened); the promise is settled once the address is set. */
function setPicture(img, o) {
  for (const [k, v] of Object.entries({ pic: o.id, max: o.max, rot: o.rot, tilt: o.tilt })) { if (v) img.dataset[k] = v; else delete img.dataset[k]; }
  const key = \`\${o.id}|\${o.max || ""}|\${o.rot || 0}|\${o.tilt || 0}\`;
  img.dataset.picKey = key;
  return host.pictureUrl(o.id, { max: o.max, rot: o.rot || 0, tilt: o.tilt || 0 }).then(url => { if (img.dataset.picKey === key) img.src = url; }, () => { img.alt = "Bild nicht verfügbar"; });
}
/* A picture is requested when its <img> comes near the visible part of the page (the browser version makes pictures one after the other,
   so only those that are needed should be asked for). */
const picturesInView = "IntersectionObserver" in window ? new IntersectionObserver(entries => entries.forEach(entry => {
  if (!entry.isIntersecting) return;
  const img = entry.target;
  picturesInView.unobserve(img);
  if (img.dataset.pic && !img.dataset.picKey) setPicture(img, { id: +img.dataset.pic, max: +img.dataset.max || 0, rot: +img.dataset.rot || 0, tilt: +img.dataset.tilt || 0 });
}), { rootMargin: "400px" }) : null;
const loadPictures = node => {
  if (node.nodeType !== 1) return;
  const imgs = node.matches("img") ? [node] : node.querySelectorAll("img");
  for (const img of imgs) {
    if (img.dataset.pic && !img.dataset.picKey) {
      if (picturesInView) picturesInView.observe(img);
      else setPicture(img, { id: +img.dataset.pic, max: +img.dataset.max || 0, rot: +img.dataset.rot || 0, tilt: +img.dataset.tilt || 0 });
    }
    else if (img.dataset.edition && !img.dataset.picKey) { img.dataset.picKey = "e"; host.editionImageUrl(+img.dataset.edition).then(url => { img.src = url; }, () => {}); }
  }
};
new MutationObserver(list => list.forEach(m => m.addedNodes.forEach(loadPictures))).observe(document.body, { childList: true, subtree: true });
/* Printing a synopsis or a manuscript view (from 2026-12-04), for example as a figure for a paper or a talk: the pictures that were not
   yet near the visible part of the page are loaded first, then the browser's print dialog opens (the print styles in style.css leave out
   the menus, buttons and filters). Ctrl+P or Cmd+P without the button prints what is loaded at that moment. */
async function printPage() {
  document.querySelectorAll("#view img[loading='lazy']").forEach(img => { img.loading = "eager"; });   // a lazy picture far down would never load
  const waiting = [...document.querySelectorAll("#view img[data-pic]")].filter(img => !img.dataset.picKey);
  if (waiting.length) toast(\`\${waiting.length} Bilder werden für den Druck geladen …\`);
  const addresses = waiting.map(img => {
    if (picturesInView) picturesInView.unobserve(img);
    return setPicture(img, { id: +img.dataset.pic, max: +img.dataset.max || 0, rot: +img.dataset.rot || 0, tilt: +img.dataset.tilt || 0 });
  });
  const loaded = Promise.allSettled(addresses).then(() => Promise.all([...document.querySelectorAll("#view img[data-pic]")]
    .filter(img => img.getAttribute("src") && !img.complete)
    .map(img => new Promise(done => { img.addEventListener("load", done, { once: true }); img.addEventListener("error", done, { once: true }); }))));
  await Promise.race([loaded, new Promise(done => setTimeout(done, 60000))]);   // a picture that never answers does not hold the print forever
  window.print();
}
document.addEventListener("click", e => { if (e.target.closest && e.target.closest("[data-print]")) printPage(); });

document.addEventListener("click", e => {   // downloads of the browser version (backup, workbook)
  const link = e.target.closest && e.target.closest("a[data-download]");
  if (link && host.download) { e.preventDefault(); host.download(link.dataset.download); }
});
const SOURCE_LABELS = { "": "nicht angegeben", library: "Bibliotheksbild", "private-photo": "privates Foto" };
const STATUS_LABELS = { present: "Diagramm vorhanden", absent: "kein Diagramm in dieser Handschrift (geprüft)", "erased-layer": "getilgte frühere Schicht" };

/* One diagram as the researcher's mock-up shows it: the image on the left, a text block on the right (siglum and folio, link,
   book and chapter, Friedlein page and line, locus, schema, level of differentiation, comment).
   \`o\`: { siglum: show the siglum in the title, hide: offer the "x" that hides the diagram, del: offer "delete",
   group: code of the locus group the card stands in, locus: that locus (book, chapter, Friedlein page) }. */
function synCard(it, o = {}) {
  const absent = it.status === "absent", l = o.locus;
  const imgs = it.images.map(im => \`<img loading="lazy" data-image="\${im.id}" \${picAttrs(it, im.id, 900)} alt="\${esc(it.siglum)} \${esc(it.folio)}" title="\${esc(im.folio)}\${it.images.length > 1 ? " (Teil " + im.part + ")" : ""}">\`).join("");
  const chipList = [
    it.role === "component" ? \`<span class="chip" title="Dieses Diagramm umfasst mehrere Diagrammstellen">Teil von \${esc(it.primary_locus)}</span>\` : "",
    it.status === "erased-layer" ? '<span class="chip auto">Rasur</span>' : "",
    absent && imgs ? '<span class="chip auto">fehlt</span>' : "",
    it.image_source === "private-photo" ? '<span class="chip" title="Privates Foto: Rechte vor einer Veröffentlichung klären">privates Foto</span>' : "",
    it.hand && isShown("item", "hand") ? \`<span class="chip" title="\${esc(lab("item", "hand", "Hand"))} (in den Details änderbar)">\${esc(it.hand)}</span>\` : "",
    (it.links || []).length ? \`<span class="chip" title="Verweise: \${esc(it.links.map(l => l.siglum + " " + l.folio).join(", "))}">↔ \${it.links.length}</span>\` : "",
  ].join("");
  const link = it.iiif_link ? \`<a href="\${esc(it.iiif_link)}" target="_blank" rel="noopener" title="Seite im Viewer der Bibliothek öffnen">↗ Seite</a>\`
    : it.ms_url ? \`<a class="muted" href="\${esc(it.ms_url)}" target="_blank" rel="noopener" title="Kein Link zur Seite hinterlegt; öffnet die ganze Handschrift">↗ Handschrift</a>\` : '<span class="muted">–</span>';
  const fried = l && l.friedlein_page ? \`S. \${l.friedlein_page}\${l.friedlein_line ? ", Z. " + l.friedlein_line : ""} (Friedlein)\` : "";
  return \`<div class="syn-card \${absent ? "is-absent" : ""} \${it.hidden ? "is-hidden" : ""} \${SEL.has(it.id) ? "is-selected" : ""}" data-id="\${it.id}" data-group="\${esc(o.group ?? "")}"\${o.drag ? ' draggable="true" title="In eine andere Schema-Gruppe ziehen, um zu klassifizieren"' : ""}>
    \${o.hide ? \`<button class="syn-x" data-act="hide" title="\${it.hidden ? "Wieder anzeigen" : "Dieses Diagramm ausblenden; die anderen rücken nach"}">\${it.hidden ? "↺" : "×"}</button>\` : ""}
    <div class="syn-img">\${imgs || (absent ? '<span class="muted small">In dieser Handschrift kein Diagramm (geprüft)</span>' : '<span class="muted small">kein Bild</span>')}</div>
    <div class="syn-text">
      <div class="syn-title"><input type="checkbox" class="syn-sel" data-sel title="Für Mehrfachbearbeitung oder Vergleich auswählen" \${SEL.has(it.id) ? "checked" : ""}> <strong>\${o.siglum === false ? "" : esc(it.siglum) + ", "}\${/^\\d/.test(it.folio) ? "f. " : ""}\${esc(it.folio) || "–"}</strong> <span class="syn-chips">\${chipList}</span></div>
      <div class="syn-rest"><div class="syn-chips-pop">\${chipList}</div>
      <div>Link: \${link}</div>
      \${l ? \`<div class="syn-ref"><div>\${l.book ? \`Buch: \${esc(l.book)}\` : ""} \${l.chapter ? \`Kapitel: \${esc(l.chapter)}\` : ""}</div>\${fried ? \`<div>\${esc(fried)}</div>\` : ""}<div><strong>\${esc(l.code)}</strong></div></div>\` : ""}
      <div class="syn-fields">
        \${isShown("item", "schema_value") ? \`<div class="syn-f"><label>\${esc(lab("item", "schema_value", "Schema"))}: <input data-f="schema_value" list="syn-schema" size="4" value="\${esc(it.schema_value)}" placeholder="\${esc(it.schema_raw)}"></label><label class="q" title="unsicher"><input type="checkbox" data-f="schema_uncertain" \${it.schema_uncertain ? "checked" : ""}>?</label></div>\` : ""}
        \${isShown("item", "level_value") ? \`<div class="syn-f"><label>\${esc(lab("item", "level_value", "Differenzierungsebene"))}: <input data-f="level_value" list="syn-level" size="3" value="\${esc(it.level_value)}" placeholder="\${esc(it.level_raw)}"></label><label class="q" title="unsicher"><input type="checkbox" data-f="level_uncertain" \${it.level_uncertain ? "checked" : ""}>?</label></div>\` : ""}
      </div>
      \${ownLines("item", it)}
      \${it.tags.length ? \`<div class="syn-tags" title="\${esc(it.tags.map(t => t.name).join(", "))}">\${it.tags.slice(0, 3).map(t => esc(t.name)).join(" · ")}\${it.tags.length > 3 ? " +" + (it.tags.length - 3) : ""}</div>\` : ""}
      \${isShown("item", "comment") ? \`<label class="syn-clabel">\${esc(lab("item", "comment", "Kommentar"))}<textarea class="syn-comment" data-f="comment" rows="1" placeholder="\${esc(lab("item", "comment", "Kommentar"))}">\${esc(it.comment)}</textarea></label>\` : ""}
      <div class="syn-actions">
        <button class="link" data-act="rotate" title="Anzeige um 90° drehen (die Datei bleibt unverändert)">⟳ drehen</button>
        <button class="link" data-act="details" title="Großes Bild und alle Angaben zu diesem Diagramm">Details</button>
        \${o.del ? '<button class="link danger" data-act="delete" title="Diagramm samt Bilddateien löschen">löschen</button>' : ""}
        <span class="saved small" hidden>gespeichert</span></div>
      </div>
    </div>
  </div>\`;
}

/* Items of a response that is grouped by locus: all copies of the item with this id (an item can appear in several groups).
   \`ctl.all\` (every group of a page that filters on the client) takes precedence over \`ctl.data\` (the groups shown). */
const dataOf = ctl => ctl.all ?? ctl.data;
const locusOf = (ctl, group) => dataOf(ctl).groups.find(g => (g.locus?.code ?? "") === group)?.locus;
const itemCopies = (ctl, id) => dataOf(ctl).groups.flatMap(g => g.items).filter(i => i.id === id);
const copyFor = (ctl, id, group) => dataOf(ctl).groups.find(g => (g.locus?.code ?? "") === group && g.items.some(i => i.id === id))?.items.find(i => i.id === id) ?? itemCopies(ctl, id)[0];

/* Saves one change of an item and merges the saved item into every copy held by the page. A new schema, level or hand
   is offered in the filters and suggestions at once: the page's \`ctl.afterSave\` reloads those lists. */
async function patchItem(ctl, id, patch) {
  const saved = await api(\`/synopsis/items/\${id}\`, { method: "PATCH", body: patch });
  itemCopies(ctl, id).forEach(it => Object.assign(it, saved));
  if (ctl.afterSave && ["schema_value", "level_value", "hand"].some(k => k in patch)) ctl.afterSave();
  return saved;
}

/* Draws the cards of one item again, each in its place (the order of the cards does not change). */
function refreshCards(root, ctl, id, except = null) {
  root.querySelectorAll(\`.syn-card[data-id="\${id}"]\`).forEach(card => {
    if (card === except) return;
    const holder = document.createElement("div");
    holder.innerHTML = synCard(copyFor(ctl, id, card.dataset.group), { ...ctl.cardOptions, group: card.dataset.group, locus: locusOf(ctl, card.dataset.group) });
    const fresh = holder.firstElementChild;   // taken before it moves out of \`holder\`
    card.replaceWith(fresh);
    flash(fresh);
  });
}

/* Makes the cards inside \`root\` work: edits are saved at once, plus rotate, details, hide and delete.
   \`ctl\`: { data (or all): the grouped response, cardOptions, loci, redraw(): draw again, reload(): fetch and draw again }. */
function bindCards(root, ctl) {
  async function save(card, patch) {
    const id = +card.dataset.id;
    let saved;
    try { saved = await patchItem(ctl, id, patch); } catch (e) { notify(e.message); return null; }
    refreshCards(root, ctl, id, card);   // the same diagram shown under another locus
    flash(card);
    return saved;
  }
  bulk = { ctl, root }; drawBulk(); bindPopover(root);
  root.onchange = e => {
    if (e.target.dataset.sel !== undefined) {
      const card = e.target.closest(".syn-card"), id = +card.dataset.id;
      e.target.checked ? SEL.add(id) : SEL.delete(id);
      root.querySelectorAll(\`.syn-card[data-id="\${id}"]\`).forEach(c => { c.classList.toggle("is-selected", SEL.has(id)); c.querySelector("[data-sel]").checked = SEL.has(id); });
      drawBulk(); return;
    }
    const field = e.target.dataset.f, card = e.target.closest(".syn-card");
    if (field && card) save(card, { [field]: e.target.type === "checkbox" ? e.target.checked : e.target.value });
  };
  root.onclick = async e => {
    const card = e.target.closest(".syn-card"); if (!card) return;
    const id = +card.dataset.id, it = copyFor(ctl, id, card.dataset.group), act = e.target.dataset.act;
    if (act === "rotate") {
      const saved = await save(card, { rotation: (it.rotation + 90) % 360 }); if (!saved) return;
      card.querySelectorAll("img").forEach(img => setPicture(img, { id: +img.dataset.image, max: 900, rot: saved.rotation, tilt: saved.tilt }));
    } else if (act === "hide") {
      if (await save(card, { hidden: !it.hidden })) ctl.redraw();
    } else if (act === "delete") {
      if (!confirm(\`\${[it.siglum, it.folio].filter(Boolean).join(" ")} (\${it.loci.map(l => l.code).join(", ") || "ohne Diagrammstelle"}) samt Bilddateien löschen? Das kann nicht rückgängig gemacht werden.\`)) return;
      try { await api(\`/synopsis/items/\${id}\`, { method: "DELETE" }); } catch (err) { notify(err.message); return; }
      ctl.reload();
    } else if (act === "details" || e.target.closest(".syn-img img")) detailDialog(it, ctl, root, card);
  };
}

/* Layout "hover": only the images and a caption are shown; the details of a card (\`.syn-rest\`) appear beside the image while the
   pointer is on the card or a field of it has focus, and may cover other images. The side and height are chosen so that the
   panel stays inside the window. */
function bindPopover(root) {
  if (root.popoverBound) return;
  root.popoverBound = true;
  let open = null, timer = null;
  const place = card => {
    const panel = card.querySelector(".syn-rest"), r = card.getBoundingClientRect(), w = panel.offsetWidth, h = panel.offsetHeight;
    const right = innerWidth - r.right >= w + 10, left = r.left >= w + 10;
    panel.style.left = right ? \`\${r.width + 6}px\` : left ? \`\${-(w + 6)}px\` : \`\${Math.max(-r.left + 6, Math.min(0, innerWidth - r.left - w - 6))}px\`;
    const below = !right && !left;   // no room at the sides: the panel covers the lower part of the card
    const wanted = below ? r.height * 0.55 : 0;
    panel.style.top = \`\${Math.max(-r.top + 6, Math.min(wanted, innerHeight - 76 - r.top - h))}px\`;
  };
  const show = card => {
    clearTimeout(timer);
    if (open === card) return;
    if (open) open.classList.remove("is-pop");
    open = card; card.classList.add("is-pop"); place(card);
  };
  const hide = card => {
    clearTimeout(timer);
    timer = setTimeout(() => { if (open === card && !card.matches(":hover") && !card.contains(document.activeElement)) { card.classList.remove("is-pop"); open = null; } }, 160);
  };
  root.addEventListener("mouseover", e => { const card = root.classList.contains("hover-mode") && e.target.closest(".syn-card"); if (card) show(card); });
  root.addEventListener("mouseout", e => { const card = e.target.closest(".syn-card"); if (card && !card.contains(e.relatedTarget)) hide(card); });
  root.addEventListener("focusout", e => { const card = e.target.closest(".syn-card"); if (card) hide(card); });
}

/* Classify by sorting: a card can be dragged into another schema group of the same locus (or into "New schema group"),
   which sets its schema and level to those of the group. \`rerender()\` draws the page again; "Undo" puts the old values back. */
function bindDnd(root, ctl, rerender) {
  let drag = null;
  const targetOf = e => { const b = e.target.closest && e.target.closest(".syn-block[data-drop], .syn-block[data-newschema]"); return drag && b && b.dataset.group === drag.group ? b : null; };
  root.addEventListener("dragstart", e => {
    const card = e.target.closest && e.target.closest(".syn-card[draggable]"); if (!card) return;
    drag = { id: +card.dataset.id, group: card.dataset.group };
    e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", String(drag.id)); card.classList.add("dragging");
  });
  root.addEventListener("dragend", () => { drag = null; root.querySelectorAll(".dragging, .drop-ok").forEach(el => el.classList.remove("dragging", "drop-ok")); });
  root.addEventListener("dragover", e => {
    const block = targetOf(e); if (!block) return;
    e.preventDefault(); e.dataTransfer.dropEffect = "move";
    root.querySelectorAll(".drop-ok").forEach(el => { if (el !== block) el.classList.remove("drop-ok"); });
    block.classList.add("drop-ok");
  });
  root.addEventListener("drop", async e => {
    const block = targetOf(e); if (!block) return;
    e.preventDefault();
    const it = copyFor(ctl, drag.id, drag.group);
    let patch, label;
    if (block.hasAttribute("data-newschema")) {
      const answer = prompt("Schema (und Differenzierungsebene) der neuen Gruppe, zum Beispiel IV oder II b:");
      if (!answer || !answer.trim()) return;
      const [schema, level = ""] = answer.trim().split(/\\s+/);
      patch = { schema_value: schema, schema_uncertain: false, level_value: level, level_uncertain: false };
      label = \`Schema \${schema}\${level ? " · Ebene " + level : ""}\`;
    } else {
      patch = { schema_value: block.dataset.schema, schema_uncertain: block.dataset.schemaU === "1", level_value: block.dataset.level, level_uncertain: block.dataset.levelU === "1" };
      label = block.querySelector(".syn-sub").textContent.trim();
    }
    const before = { schema_value: it.schema_value, schema_uncertain: !!it.schema_uncertain, level_value: it.level_value, level_uncertain: !!it.level_uncertain };
    if (Object.keys(patch).every(k => patch[k] === before[k])) return;
    const id = drag.id;
    try { await patchItem(ctl, id, patch); } catch (err) { notify(err.message); return; }
    rerender();
    toast(\`\${it.siglum} \${it.folio} → \${label}\`, async () => { await patchItem(ctl, id, before); rerender(); });
  });
}

/* ---- selection, editing many diagrams at once, comparing two diagrams */
const SEL = new Set();   // ids of the diagrams ticked on the page
let bulk = null;         // { ctl, root } of the page that owns the bar at the bottom
function clearSelection() { SEL.clear(); bulk = null; const bar = document.getElementById("bulkbar"); if (bar) bar.hidden = true; }
`,m=`"use strict";
/* Diagram synopsis front end, part 2 of 5: the fields as the settings name them (attributes), the bar for editing many diagrams,
   the comparison of two, the detail window of one diagram, and the suggestion lists of the inputs. */

/* ------------------------------------------------------------------ attributes (settings, from 2026-12-03)
   The fields of manuscripts and diagrams as the researcher named, ordered and hid them, and her own fields (synopsis/attributes.py).
   ATTRIBUTES comes with the options of every page (and from /synopsis/attributes where a page has no options). */
let ATTRIBUTES = [];
const useAttributes = list => { if (Array.isArray(list)) ATTRIBUTES = list; };
const attrsFor = entity => ATTRIBUTES.filter(a => a.entity === entity).sort((a, b) => a.position - b.position || a.id - b.id);
const attrOf = (entity, key) => ATTRIBUTES.find(a => a.entity === entity && a.key === key);
const lab = (entity, key, fallback) => attrOf(entity, key)?.label ?? fallback;
const isShown = (entity, key) => !attrOf(entity, key)?.hidden;
const ownAttrs = entity => attrsFor(entity).filter(a => !a.builtin && !a.hidden);
const KIND_LABELS = { text: "Text", longtext: "langer Text", number: "Zahl", yesno: "ja/nein", choice: "Auswahl", link: "Link (Webadresse)" };
/* An input for a field of her own; \`attr\` names the data attribute that carries its key (data-attr on a page, name="attr:key" in a form). */
function attrInput(a, value, how = "data") {
  const at = how === "data" ? \`data-attr="\${esc(a.key)}"\` : \`name="attr:\${esc(a.key)}"\`, v = value ?? "";
  if (a.kind === "longtext") return \`<textarea \${at} rows="2">\${esc(v)}</textarea>\`;
  if (a.kind === "yesno") return \`<select \${at}><option value="" \${v === "" ? "selected" : ""}>–</option><option value="1" \${v === "1" ? "selected" : ""}>ja</option><option value="0" \${v === "0" ? "selected" : ""}>nein</option></select>\`;
  if (a.kind === "choice") return \`<select \${at}><option value="">–</option>\${a.choices.map(c => \`<option \${c === v ? "selected" : ""}>\${esc(c)}</option>\`).join("")}\${v && !a.choices.includes(v) ? \`<option selected>\${esc(v)}</option>\` : ""}</select>\`;
  return \`<input \${at} \${a.kind === "number" ? 'inputmode="decimal" size="8"' : a.kind === "link" ? 'type="url" placeholder="https://…"' : ""} value="\${esc(v)}">\`;
}
const attrText = (a, v) => a.kind === "yesno" ? (v === "1" ? "ja" : v === "0" ? "nein" : "") : a.kind === "link" && v ? \`<a href="\${esc(v)}" target="_blank" rel="noopener">↗ \${esc(v.replace(/^https?:\\/\\//, "").slice(0, 40))}</a>\` : esc(v);
/* The values of her own fields of a record, as short lines "Name: value" (only those that are set). */
const ownLines = (entity, rec, cls = "syn-attrs") => { const list = ownAttrs(entity).filter(a => (rec.attrs || {})[a.key]);
  return list.length ? \`<div class="\${cls}">\${list.map(a => \`<span><span class="muted">\${esc(a.label)}:</span> \${attrText(a, rec.attrs[a.key])}</span>\`).join("")}</div>\` : ""; };
const historyValue = (f, v) => { const a = f.startsWith("attr:") && attrOf("item", f.slice(5)); return (a && a.kind === "yesno" ? attrText(a, v) : esc(v)) || "–"; };
const fieldLabel = f => f.startsWith("attr:") ? (attrOf("item", f.slice(5))?.label ?? f.slice(5)) : lab("item", f, FIELD_DE[f] || f);

const FIELD_DE = { schema_value: "Schema", schema_uncertain: "Schema unsicher", level_value: "Differenzierungsebene", level_uncertain: "Ebene unsicher", hand: "Hand",
  comment: "Kommentar", apparatus: "Apparat", status: "Status", layout_place: "Platz auf der Seite", image_source: "Bildquelle", iiif_link: "Link", tag: "Tag" };

/* The bar at the bottom of the page while diagrams are ticked: set schema, level, hand or a tag for all of them (one undo step), or compare two. */
function drawBulk() {
  let bar = document.getElementById("bulkbar");
  if (!bar) { bar = document.createElement("div"); bar.id = "bulkbar"; bar.hidden = true; document.body.appendChild(bar); }
  if (!bulk || !SEL.size) { bar.hidden = true; return; }
  if (bar.hidden) {
    const cats = Object.entries(bulk.ctl.opt.tag_categories);
    bar.innerHTML = \`<strong id="b-n"></strong>
      <label>Schema <input id="b-schema" list="syn-schema" size="4"></label><label class="q"><input type="checkbox" id="b-schema-u">?</label>
      <label>Differenzierungsebene <input id="b-level" list="syn-level" size="3"></label><label class="q"><input type="checkbox" id="b-level-u">?</label>
      <label>Hand <input id="b-hand" list="syn-hand" size="8"></label>
      <label>Tag <select id="b-cat">\${cats.map(([c, n]) => \`<option value="\${c}">\${esc(n)}</option>\`).join("")}</select><input id="b-tag" size="12"></label>
      <button class="primary" id="b-apply" title="Leere Felder bleiben unverändert">Auf alle anwenden</button>
      <button id="b-compare" hidden>Die zwei vergleichen</button>
      <button class="link" id="b-visible">alle angezeigten wählen</button><button class="link" id="b-clear">Auswahl aufheben</button>\`;
    bar.querySelector("#b-clear").onclick = () => { SEL.clear(); bulk.root.querySelectorAll(".syn-card.is-selected").forEach(c => { c.classList.remove("is-selected"); c.querySelector("[data-sel]").checked = false; }); drawBulk(); };
    bar.querySelector("#b-visible").onclick = () => {
      bulk.root.querySelectorAll(".syn-card:not(.is-hidden)").forEach(c => { SEL.add(+c.dataset.id); c.classList.add("is-selected"); c.querySelector("[data-sel]").checked = true; });
      drawBulk();
    };
    bar.querySelector("#b-compare").onclick = () => {
      const [a, b] = [...SEL].map(id => itemCopies(bulk.ctl, id)[0]);
      if (a && b) compareDialog(a, b);
    };
    bar.querySelector("#b-apply").onclick = applyBulk;
  }
  bar.hidden = false;
  bar.querySelector("#b-n").textContent = \`\${SEL.size} ausgewählt\`;
  bar.querySelector("#b-compare").hidden = SEL.size !== 2;
}

async function applyBulk() {
  const bar = document.getElementById("bulkbar"), v = id => bar.querySelector(id).value.trim(), { ctl } = bulk;
  const patch = {};
  if (v("#b-schema")) Object.assign(patch, { schema_value: v("#b-schema"), schema_uncertain: bar.querySelector("#b-schema-u").checked });
  if (v("#b-level")) Object.assign(patch, { level_value: v("#b-level"), level_uncertain: bar.querySelector("#b-level-u").checked });
  if (v("#b-hand")) patch.hand = v("#b-hand");
  const add_tags = v("#b-tag") ? [{ category: bar.querySelector("#b-cat").value, name: v("#b-tag") }] : [];
  if (!Object.keys(patch).length && !add_tags.length) { toast("Nichts einzutragen: mindestens ein Feld füllen."); return; }
  const ids = [...SEL];
  let result;
  try { result = await api("/synopsis/items/bulk", { method: "POST", body: { ids, patch, add_tags } }); } catch (e) { notify(e.message); return; }
  const merge = items => items.forEach(saved => itemCopies(ctl, saved.id).forEach(it => Object.assign(it, saved)));
  merge(result.items);
  if (ctl.afterSave) ctl.afterSave();
  ctl.redraw();
  ["#b-schema", "#b-level", "#b-hand", "#b-tag"].forEach(id => { bar.querySelector(id).value = ""; });
  bar.querySelectorAll("#b-schema-u, #b-level-u").forEach(c => { c.checked = false; });
  toast(\`\${ids.length} Diagramme geändert\`, async () => {
    const back = await api("/synopsis/changes/revert", { method: "POST", body: { ids: result.changes } });
    merge(back.items); if (ctl.afterSave) ctl.afterSave(); ctl.redraw();
  });
}

/* Two diagrams side by side. With "couple" on, zooming and moving one image does the same to the other. "übereinanderlegen" (from
   2026-12-04) lays the second image over the first, see-through (a slider sets how much) or as their difference (what is the same turns
   dark, what differs stays bright); without coupling, dragging and zooming then act on the upper image only, to bring the two into line. */
function compareDialog(a, b) {
  const dlg = $("#dialog");
  const pane = it => \`<div class="cmp-pane"><div class="cmp-title"><strong>\${esc(it.siglum)}, \${/^\\d/.test(it.folio) ? "f. " : ""}\${esc(it.folio)}</strong>
    <span class="muted small">Schema \${esc(it.schema_value || "–")}\${it.schema_uncertain ? "?" : ""} · Ebene \${esc(it.level_value || "–")}</span></div>
    <div class="viewer-stage cmp-stage"><div class="viewer-pan">\${it.images.map(im => \`<img \${picAttrs(it, im.id)} alt="" draggable="false">\`).join("") || '<span class="muted viewer-none">kein Bild</span>'}</div></div></div>\`;
  dlg.classList.add("cmp-dialog");   // the whole window: the images get all the room there is (style.css, dialog.cmp-dialog)
  dlg.innerHTML = \`<div class="cmp-bar"><h1>Vergleichen</h1>
    <label title="Zoom und Verschieben des einen Bildes gelten auch für das andere"><input type="checkbox" id="cmp-sync" checked> koppeln</label>
    <label title="Das zweite Bild über das erste legen, um Unterschiede zu sehen"><input type="checkbox" id="cmp-overlay"> übereinanderlegen</label>
    <span id="cmp-mix" hidden><select id="cmp-blend" title="Wie das obere Bild erscheint"><option value="">durchscheinend</option><option value="difference">Differenz</option></select>
      <input type="range" id="cmp-alpha" min="0" max="100" value="50" title="Deckkraft des oberen Bildes" aria-label="Deckkraft des oberen Bildes"></span>
    <select id="cmp-layout" aria-label="Anordnung"><option value="cols">nebeneinander</option><option value="rows">untereinander</option></select>
    <button id="cmp-swap" type="button" title="Die beiden Bilder vertauschen">tauschen</button>
    <button id="cmp-fit" type="button" title="Beide Bilder in ihre Fläche einpassen (Doppelklick)">einpassen</button>
    <button id="cmp-one" type="button" title="Bildgröße 100 %, Mitte">100 %</button>
    <span class="grow"></span><span class="muted small" id="cmp-hint">Mausrad: zoomen · ziehen: verschieben · Doppelklick: einpassen · Esc: schließen</span>
    <button id="close" type="button">Schließen</button></div>
    <div class="cmp">\${pane(a)}\${pane(b)}</div>\`;
  const stages = [...dlg.querySelectorAll(".cmp-stage")], pans = stages.map(st => st.firstElementChild), views = stages.map(() => ({ s: 1, x: 0, y: 0 }));
  const draw = i => { pans[i].style.transform = \`translate(\${views[i].x}px, \${views[i].y}px) scale(\${views[i].s})\`; };
  const synced = () => dlg.querySelector("#cmp-sync").checked;
  const overlaid = () => dlg.querySelector("#cmp-overlay").checked;
  // over each other, the first stage shows both images; an action on it without coupling moves the upper (second) image
  const targets = i => synced() ? views.map((_, j) => j) : [overlaid() ? 1 : i];
  const fit = i => {
    const stage = pans[i].parentElement;
    const w = pans[i].offsetWidth, h = pans[i].offsetHeight, W = stage.clientWidth, H = stage.clientHeight; if (!w || !h || !W || !H) return;
    const s = Math.min(W / w, H / h, 4);   // small images are enlarged to fill the stage
    views[i] = { s, x: (W - w * s) / 2, y: (H - h * s) / 2 }; draw(i);
  };
  const mix = () => {
    const on = overlaid(), blend = dlg.querySelector("#cmp-blend").value;
    pans[1].style.opacity = on && !blend ? String(dlg.querySelector("#cmp-alpha").value / 100) : "";
    pans[1].style.mixBlendMode = on ? blend : "";
    dlg.querySelector("#cmp-alpha").hidden = !!blend;
  };
  const overlay = () => {
    const on = overlaid();
    (on ? stages[0] : stages[1]).append(pans[1]);
    dlg.querySelector(".cmp").classList.toggle("cmp-stacked", on);
    dlg.querySelector("#cmp-mix").hidden = !on;
    dlg.querySelector("#cmp-hint").textContent = on
      ? \`Oben liegt \${a.siglum === b.siglum ? "das zweite Bild" : b.siglum}, darunter \${a.siglum === b.siglum ? "das erste" : a.siglum}. Ohne Kopplung verschieben und zoomen Maus und Rad nur das obere Bild, um beide zur Deckung zu bringen.\`
      : "Mausrad: zoomen · ziehen: verschieben · Doppelklick: einpassen · Esc: schließen";
    mix();
    stages.forEach((_, i) => fit(i));
  };
  dlg.querySelector("#cmp-overlay").onchange = overlay;
  dlg.querySelector("#cmp-blend").onchange = mix;
  dlg.querySelector("#cmp-alpha").oninput = mix;
  const zoom = (i, factor, cx, cy) => targets(i).forEach(j => {
    const v = views[j], s = Math.min(12, Math.max(0.05, v.s * factor));
    v.x = cx - (cx - v.x) * s / v.s; v.y = cy - (cy - v.y) * s / v.s; v.s = s; draw(j);
  });
  const move = (i, dx, dy) => targets(i).forEach(j => { views[j].x += dx; views[j].y += dy; draw(j); });
  stages.forEach((st, i) => {
    st.onwheel = e => { e.preventDefault(); const r = st.getBoundingClientRect(); zoom(i, e.deltaY < 0 ? 1.18 : 1 / 1.18, e.clientX - r.left, e.clientY - r.top); };
    let last = null;
    st.onpointerdown = e => { last = { x: e.clientX, y: e.clientY }; st.setPointerCapture(e.pointerId); st.classList.add("panning"); };
    st.onpointermove = e => { if (last) { move(i, e.clientX - last.x, e.clientY - last.y); last = { x: e.clientX, y: e.clientY }; } };
    st.onpointerup = st.onpointercancel = () => { last = null; st.classList.remove("panning"); };
    st.ondblclick = () => targets(i).forEach(fit);
    pans[i].querySelectorAll("img").forEach(img => { img.onload = () => fit(i); if (img.complete) fit(i); });
  });
  dlg.querySelector("#cmp-fit").onclick = () => stages.forEach((_, i) => fit(i));
  dlg.querySelector("#cmp-one").onclick = () => stages.forEach((st, i) => {
    const w = pans[i].offsetWidth, h = pans[i].offsetHeight; views[i] = { s: 1, x: (st.clientWidth - w) / 2, y: (st.clientHeight - h) / 2 }; draw(i);
  });
  dlg.querySelector("#cmp-layout").onchange = e => { dlg.querySelector(".cmp").classList.toggle("cmp-rows", e.target.value === "rows"); requestAnimationFrame(() => stages.forEach((_, i) => fit(i))); };
  dlg.querySelector("#cmp-swap").onclick = () => compareDialog(b, a);
  dlg.addEventListener("close", () => dlg.classList.remove("cmp-dialog"), { once: true });
  dlg.querySelector("#close").onclick = () => dlg.close();
  dlg.showModal();
  stages.forEach((_, i) => fit(i));
}

/* The details of one diagram, as HTML for the detail window and for the page of its own: a viewer (zoom, move, turn, straighten)
   and every field, the tags, the apparatus notes and the edited version of the schema. See bindItemDetail. */
/* The fields of a diagram in the order and with the names of the settings; hidden ones are left out, her own come where she put them. */
function detailFields(it, option) {
  const L = (key, fallback) => esc(lab("item", key, fallback));
  const builtIn = {
    layout_place: () => \`<label class="field">\${L("layout_place", "Platz auf der Seite")}<input data-f="layout_place" value="\${esc(it.layout_place)}"></label>\`,
    status: () => \`<label class="field">\${L("status", "Status")}<select data-f="status">\${option(STATUS_LABELS, it.status)}</select></label>\`,
    schema_value: () => \`<div class="field">\${L("schema_value", "Schema")} <input data-f="schema_value" list="syn-schema" size="5" value="\${esc(it.schema_value)}"> <label><input type="checkbox" data-f="schema_uncertain" \${it.schema_uncertain ? "checked" : ""}> unsicher</label></div>\`,
    level_value: () => \`<div class="field">\${L("level_value", "Differenzierungsebene")} <input data-f="level_value" list="syn-level" size="5" value="\${esc(it.level_value)}"> <label><input type="checkbox" data-f="level_uncertain" \${it.level_uncertain ? "checked" : ""}> unsicher</label></div>\`,
    hand: () => \`<label class="field">\${L("hand", "Hand")}<input data-f="hand" list="syn-hand" value="\${esc(it.hand)}" placeholder="z. B. A, B, spätere Hand"></label>\`,
    image_source: () => \`<label class="field">\${L("image_source", "Bildquelle")}<select data-f="image_source">\${option(SOURCE_LABELS, it.image_source)}</select></label>\`,
    comment: () => \`<label class="field wide">\${L("comment", "Kommentar")}<textarea data-f="comment" rows="3">\${esc(it.comment)}</textarea></label>\`,
    apparatus: () => \`<label class="field wide">\${L("apparatus", "Apparat")}<textarea data-f="apparatus" rows="4">\${esc(it.apparatus)}</textarea></label>\`,
    iiif_link: () => \`<label class="field wide">\${L("iiif_link", "Link zur Seite")}<input data-f="iiif_link" value="\${esc(it.iiif_link)}" placeholder="https://…"></label>\`,
  };
  const list = attrsFor("item").length ? attrsFor("item") : Object.keys(builtIn).map(key => ({ key, builtin: true }));
  return list.filter(a => !a.hidden).map(a => a.builtin ? (builtIn[a.key] ? builtIn[a.key]() : "")
    : \`<label class="field \${a.kind === "longtext" ? "wide" : ""}">\${esc(a.label)}\${attrInput(a, (it.attrs || {})[a.key])}</label>\`).join("");
}

function itemDetailHtml(it, ctl) {
  const locusInfo = l => { const info = ctl.loci.find(x => x.code === l.code);
    return \`<li><strong>\${esc(l.code)}</strong>\${l.role === "component" ? " (Teil einer zusammengesetzten Stelle)" : ""} <span class="muted">\${info ? esc(locusLine(info)) : ""}</span></li>\`; };
  const raw = [it.schema_raw && \`Schema \${it.schema_raw}\`, it.level_raw && \`Ebene \${it.level_raw}\`].filter(Boolean).join(", ");
  const sizes = it.images.map(im => \`\${it.images.length > 1 ? "Teil " + im.part + ": " : ""}\${im.width} × \${im.height} px\`).join("; ");
  const option = (labels, current) => Object.entries(labels).map(([v, l]) => \`<option value="\${esc(v)}" \${v === current ? "selected" : ""}>\${esc(l)}</option>\`).join("");
  return \`<div class="detail">
      <div class="detail-img">
        <div class="viewer-tools small">
          <button class="link" data-view="in" title="Vergrößern (oder Mausrad)">＋</button><button class="link" data-view="out" title="Verkleinern">－</button>
          <button class="link" data-view="fit">einpassen</button><button class="link" data-view="full">100 %</button>
          <button class="link" id="d-rotate" title="Um 90 Grad drehen">⟳ 90°</button>
          <label title="Ein schiefes Diagramm geraderichten (Feindrehung, wird gespeichert)">geraderichten <input type="range" id="d-tilt" min="-45" max="45" step="0.5" value="\${it.tilt}"> <span id="d-tilt-v">\${it.tilt}°</span></label>
          <button class="link" id="d-tilt-0">zurücksetzen</button>
        </div>
        <div class="viewer-stage" id="stage" title="Mausrad: zoomen · ziehen: verschieben · Doppelklick: vergrößern oder einpassen">
          <div class="viewer-pan" id="pan">\${it.images.map(im => \`<img data-image="\${im.id}" \${picAttrs(it, im.id)} alt="" draggable="false">\`).join("") || '<span class="muted viewer-none">kein Bild</span>'}</div></div>
      </div>
      <div class="detail-meta">
        <dl class="detail-facts">
          <dt>Handschrift</dt><dd><a href="#/synopsis/manuscript?id=\${it.manuscript_id}">\${esc(it.siglum)}</a> <span class="muted">\${esc(it.provenance)}</span></dd>
          <dt>Diagrammstelle</dt><dd><ul>\${it.loci.map(locusInfo).join("") || "keine"}</ul></dd>
          \${sizes ? \`<dt>Bild</dt><dd>\${esc(sizes)}</dd>\` : ""}
          <dt>Herkunft des Datensatzes</dt><dd>\${esc(it.source_row || "–")}\${raw ? \`; so in der Tabelle geschrieben: \${esc(raw)}\` : ""}</dd>
        </dl>
        <form class="form-grid" id="d-form" onsubmit="return false">\${detailFields(it, option)}
        </form>
        <h3 class="detail-h">Tags</h3>
        <div class="tags-edit" id="tags"></div>
        <h3 class="detail-h">Verweise auf andere Diagramme</h3>
        <div id="links"></div>
        <h3 class="detail-h">Edierte Fassung des Schemas</h3>
        <div id="edition"></div>
      </div>
    </div>\`;
}

/* Makes the details of one diagram work inside \`host\` (the dialog or the page): viewer, fields, tags, edition. All changes are
   saved at once; \`ctl.afterSave\` is told when a value that the filters offer (schema, level, hand, tag) changed. */
function bindItemDetail(host, it0, ctl) {
  const id = it0.id, cur = () => itemCopies(ctl, id)[0], q = sel => host.querySelector(sel);
  const apply = async patch => { try { const saved = await patchItem(ctl, id, patch); flash(host); return saved; } catch (e) { notify(e.message); return null; } };

  /* viewer: zoom with the wheel, move by dragging */
  const stage = q("#stage"), pan = q("#pan"), view = { s: 1, x: 0, y: 0 };
  const draw = () => { pan.style.transform = \`translate(\${view.x}px, \${view.y}px) scale(\${view.s})\`; };
  const fit = () => {
    const w = pan.offsetWidth, h = pan.offsetHeight, W = stage.clientWidth, H = stage.clientHeight;
    if (!w || !h) return;
    view.s = Math.min(W / w, H / h, 1); view.x = (W - w * view.s) / 2; view.y = (H - h * view.s) / 2; draw();
  };
  const zoomAt = (factor, cx, cy) => {
    const s = Math.min(12, Math.max(0.05, view.s * factor));
    view.x = cx - (cx - view.x) * s / view.s; view.y = cy - (cy - view.y) * s / view.s; view.s = s; draw();
  };
  const centre = factor => zoomAt(factor, stage.clientWidth / 2, stage.clientHeight / 2);
  stage.onwheel = e => { e.preventDefault(); const r = stage.getBoundingClientRect(); zoomAt(e.deltaY < 0 ? 1.18 : 1 / 1.18, e.clientX - r.left, e.clientY - r.top); };
  let grab = null;
  stage.onpointerdown = e => { grab = { x: e.clientX - view.x, y: e.clientY - view.y }; stage.setPointerCapture(e.pointerId); stage.classList.add("panning"); };
  stage.onpointermove = e => { if (grab) { view.x = e.clientX - grab.x; view.y = e.clientY - grab.y; draw(); } };
  stage.onpointerup = stage.onpointercancel = () => { grab = null; stage.classList.remove("panning"); };
  stage.ondblclick = e => { const r = stage.getBoundingClientRect(); if (view.s < 1.4) zoomAt(2.5, e.clientX - r.left, e.clientY - r.top); else fit(); };
  host.querySelectorAll("[data-view]").forEach(b => b.onclick = () => {
    const how = b.dataset.view;
    if (how === "in") centre(1.4); else if (how === "out") centre(1 / 1.4); else if (how === "fit") fit();
    else { const f = 1 / view.s; zoomAt(f, stage.clientWidth / 2, stage.clientHeight / 2); }
  });
  const reload = () => pan.querySelectorAll("img").forEach(img => { img.onload = fit; setPicture(img, { id: +img.dataset.image, rot: cur().rotation, tilt: cur().tilt }); });
  pan.querySelectorAll("img").forEach(img => { img.onload = fit; if (img.complete) fit(); });

  /* turn by 90 degrees, straighten by a fine angle (the slider shows the change at once; the straightened image is made on release) */
  q("#d-rotate").onclick = async () => { if (await apply({ rotation: (cur().rotation + 90) % 360 })) reload(); };
  const slider = q("#d-tilt"), label = q("#d-tilt-v");
  slider.oninput = () => {
    label.textContent = slider.value + "°";
    pan.querySelectorAll("img").forEach(img => { img.style.transform = \`rotate(\${slider.value - cur().tilt}deg)\`; });
  };
  slider.onchange = async () => { const saved = await apply({ tilt: +slider.value }); pan.querySelectorAll("img").forEach(img => { img.style.transform = ""; }); if (saved) reload(); };
  q("#d-tilt-0").onclick = async () => { slider.value = 0; label.textContent = "0°"; if (await apply({ tilt: 0 })) { pan.querySelectorAll("img").forEach(img => { img.style.transform = ""; }); reload(); } };

  /* fields */
  q("#d-form").onchange = async e => {
    const key = e.target.dataset.attr;
    if (key) { if (!await apply({ attrs: { [key]: e.target.value } })) e.target.value = (cur().attrs || {})[key] ?? ""; return; }   // a field of her own
    const f = e.target.dataset.f; if (!f) return;
    await apply({ [f]: e.target.type === "checkbox" ? e.target.checked : e.target.value });
    if (f === "schema_value") loadEdition();
  };

  /* tags: three categories, each with its tags and an input that adds one (a new tag is created on the way) */
  const cats = () => ctl.opt.tag_categories;
  const drawTags = focusCat => {
    q("#tags").innerHTML = Object.entries(cats()).map(([cat, name]) => \`<div class="tag-row"><span class="tag-cat">\${esc(name)}</span>
      \${cur().tags.filter(t => t.category === cat).map(t => \`<span class="chip">\${esc(t.name)}<button type="button" class="x" data-untag="\${t.id}" title="Diesen Tag vom Diagramm entfernen">×</button></span>\`).join("")}
      <input class="tag-input" data-cat="\${cat}" list="syn-tags-\${cat}" placeholder="Tag hinzufügen …" size="14"></div>\`).join("") +
      '<div><button type="button" class="link" data-newcat title="Eine eigene Kategorie für Tags anlegen, z. B. Tinte oder Ductus">+ eigene Kategorie</button></div>';
    if (focusCat) q(\`.tag-input[data-cat="\${focusCat}"]\`).focus();
  };
  const tagsChanged = async (saved, cat) => { itemCopies(ctl, id).forEach(c => Object.assign(c, saved)); flash(host); drawTags(cat); if (ctl.afterSave) await ctl.afterSave(); };
  q("#tags").onchange = async e => {
    const input = e.target.closest(".tag-input"); if (!input || !input.value.trim()) return;
    try { await tagsChanged(await api(\`/synopsis/items/\${id}/tags\`, { method: "POST", body: { category: input.dataset.cat, name: input.value } }), input.dataset.cat); }
    catch (err) { notify(err.message); }
  };
  q("#tags").onclick = async e => {
    if (e.target.dataset.newcat !== undefined) {
      const name = prompt("Name der neuen Tag-Kategorie, z. B. Tinte oder Ductus:"); if (!name || !name.trim()) return;
      try { await api("/synopsis/tags/categories", { method: "POST", body: { name } }); } catch (err) { notify(err.message); return; }
      Object.assign(ctl.opt, await api("/synopsis/options")); updateDatalists(ctl.opt); drawTags(); return;
    }
    const b = e.target.closest("[data-untag]"); if (!b) return;
    try { await tagsChanged(await api(\`/synopsis/items/\${id}/tags/\${b.dataset.untag}\`, { method: "DELETE" })); } catch (err) { notify(err.message); }
  };
  drawTags();

  /* cross-references to other diagrams ("same as ...") */
  const drawLinks = () => {
    q("#links").innerHTML = \`<div>\${cur().links.map(l => \`<span class="chip"><a href="#/synopsis/item?id=\${l.id}">\${esc(l.siglum)}, \${esc(l.folio)}</a><button type="button" class="x" data-unlink="\${l.id}" title="Verweis entfernen">×</button></span>\`).join("") || '<span class="muted small">keine</span>'}</div>
      <div class="row small"><input id="l-q" placeholder="Sigle oder Folio suchen, z. B. Pa 8663" size="26"><button type="button" id="l-go">suchen</button></div><div id="l-found" class="small"></div>\`;
    q("#l-go").onclick = async () => {
      const text = q("#l-q").value.trim(); if (!text) return;
      const found = await api(\`/synopsis/items?q=\${encodeURIComponent(text)}\`);
      const have = new Set([id, ...cur().links.map(l => l.id)]);
      const items = [...new Map(found.groups.flatMap(g => g.items.map(i => [i.id, { ...i, locus: g.locus?.code }]))).values()].filter(i => !have.has(i.id)).slice(0, 8);
      q("#l-found").innerHTML = items.map(i => \`<button type="button" class="link" data-link="\${i.id}">↔ \${esc(i.siglum)}, \${esc(i.folio)}\${i.locus ? " (" + esc(i.locus) + ")" : ""}</button>\`).join(" ") || '<span class="muted">nichts gefunden</span>';
    };
    q("#l-q").onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); q("#l-go").click(); } };
  };
  q("#links").onclick = async e => {
    const add = e.target.dataset.link, rm = e.target.dataset.unlink;
    if (!add && !rm) return;
    try {
      const saved = add ? await api(\`/synopsis/items/\${id}/links\`, { method: "POST", body: { target: +add } }) : await api(\`/synopsis/items/\${id}/links/\${rm}\`, { method: "DELETE" });
      itemCopies(ctl, id).forEach(c => Object.assign(c, saved)); flash(host); drawLinks();
    } catch (err) { notify(err.message); }
  };
  drawLinks();

  /* the edited version of the schema (text and image) of this diagram's locus and schema */
  async function loadEdition() {
    const box = q("#edition"), c = cur(), locus = (c.loci.find(l => l.role === "primary") || {}).code;
    if (!c.schema_value || !locus) { box.innerHTML = '<span class="muted small">Dem Diagramm ein Schema (und eine Diagrammstelle) geben, um eine edierte Fassung des Schemas anzuhängen.</span>'; return; }
    const ed = await api(\`/synopsis/editions?locus=\${encodeURIComponent(locus)}&schema=\${encodeURIComponent(c.schema_value)}\`);
    box.innerHTML = ed ? \`<div class="edition">\${ed.has_image ? \`<img data-edition="\${ed.id}" alt="edierte Fassung">\` : ""}
        <div>\${ed.text ? esc(ed.text) : '<span class="muted">kein Text</span>'}</div></div><button class="link" id="ed-edit">bearbeiten</button>\`
      : \`<span class="muted small">Noch keine edierte Fassung von Schema \${esc(c.schema_value)} an Stelle \${esc(locus)}.</span> <button class="link" id="ed-edit">hinzufügen</button>\`;
    q("#ed-edit").onclick = () => editEdition(locus, c.schema_value, ed);
  }
  function editEdition(locus, schema, ed) {
    const box = q("#edition"); let staged = null;
    box.innerHTML = \`<form id="ed-form"><textarea name="text" rows="3" placeholder="Das Schema beschreiben: wie es gemeint ist, was dazugehört">\${esc(ed ? ed.text : "")}</textarea>
      <div class="paste-zone small" id="ed-zone" tabindex="0"><div id="ed-staged"></div>Eine saubere Zeichnung hier einfügen (<strong>Strg+V</strong> oder <strong>Cmd+V</strong>), ein Bild hineinziehen oder <button type="button" class="link" id="ed-choose">eine Datei wählen</button>.
        <input type="file" id="ed-picker" accept="image/*" hidden></div>
      \${ed && ed.has_image ? '<label class="small"><input type="checkbox" name="remove_image" value="true"> gespeichertes Bild entfernen</label>' : ""}
      <div class="row"><button class="primary">Speichern</button><button type="button" id="ed-cancel">Abbrechen</button></div></form>\`;
    const show = () => { q("#ed-staged").innerHTML = staged ? \`<img src="\${URL.createObjectURL(staged)}" alt="" style="max-height:100px">\` : ed && ed.has_image ? "Das aktuelle Bild bleibt, solange kein anderes hinzukommt." : ""; };
    const take = files => { if (files.length) { staged = files[0]; show(); } };
    show();
    document.onpaste = e => { const files = imagesIn(e.clipboardData); if (files.length) { e.preventDefault(); take(files); } };
    q("#ed-choose").onclick = () => q("#ed-picker").click();
    q("#ed-picker").onchange = e => take([...e.target.files]);
    q("#ed-zone").ondragover = e => e.preventDefault();
    q("#ed-zone").ondrop = e => { e.preventDefault(); take(imagesIn(e.dataTransfer)); };
    q("#ed-cancel").onclick = () => { document.onpaste = null; loadEdition(); };
    q("#ed-form").onsubmit = guard(async e => {
      e.preventDefault();
      const form = new FormData(e.target); form.set("locus", locus); form.set("schema_value", schema);
      if (staged) form.set("image", staged, staged.name || "edition.png");
      await api("/synopsis/editions", { method: "PUT", form });
      document.onpaste = null; flash(host); loadEdition();
    });
  }
  loadEdition();
}

/* The detail window of one diagram. ‹ and › (or the arrow keys, outside a field) step to the previous and next card of the page in the
   order shown; the card stepped to is scrolled into view behind the window, so that closing it leaves the page there. Leaving a card
   or closing the window draws that card again. */
function detailDialog(it0, ctl, root, card0 = null) {
  const dlg = $("#dialog");
  const cards = [...root.querySelectorAll(".syn-card")].filter(c => c.offsetParent !== null);
  let card = card0 && cards.includes(card0) ? card0 : cards.find(c => +c.dataset.id === it0.id) ?? null;
  let id = it0.id;
  const show = it => {
    const at = card ? cards.indexOf(card) : -1, prev = cards[at - 1], next = cards[at + 1];
    dlg.innerHTML = \`<div class="row detail-head">
        \${at >= 0 ? \`<span class="detail-steps"><button class="link" id="d-prev" \${prev ? "" : "disabled"} title="Voriges Diagramm der Seite (Pfeil nach links)">‹</button>
          <span class="small muted">\${at + 1} von \${cards.length}</span>
          <button class="link" id="d-next" \${next ? "" : "disabled"} title="Nächstes Diagramm der Seite (Pfeil nach rechts)">›</button></span>\` : ""}
        <h1 style="margin:0">\${esc(it.siglum)} · \${esc(it.folio) || "–"}</h1>
        <a class="small" href="#/synopsis/item?id=\${it.id}" target="_blank" rel="noopener" title="Dieses Diagramm auf einer eigenen Seite öffnen, zum Beispiel in einem zweiten Fenster neben dem Viewer der Handschrift">in neuem Fenster öffnen ↗</a>
        <span class="grow"></span><span class="saved small" hidden>gespeichert</span><button id="close">Schließen</button></div>\${itemDetailHtml(it, ctl)}\`;
    bindItemDetail(dlg, it, ctl);
    $("#close").onclick = () => dlg.close();
    if (prev) $("#d-prev").onclick = () => go(prev);
    if (next) $("#d-next").onclick = () => go(next);
  };
  const go = target => {
    refreshCards(root, ctl, id);   // the card left shows what was changed in the window
    card = root.querySelector(\`.syn-card[data-id="\${target.dataset.id}"][data-group="\${CSS.escape(target.dataset.group)}"]\`) ?? target;
    const at = cards.indexOf(target); if (at >= 0) cards[at] = card;   // refreshCards may have drawn the card anew
    id = +card.dataset.id;
    card.scrollIntoView({ block: "nearest" });
    show(copyFor(ctl, id, card.dataset.group));
  };
  const keys = e => {
    if (e.target.closest("input, textarea, select, [contenteditable]") || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === "ArrowLeft") $("#d-prev:not([disabled])")?.click();
    else if (e.key === "ArrowRight") $("#d-next:not([disabled])")?.click();
  };
  show(itemCopies(ctl, id)[0] ?? it0);
  dlg.addEventListener("keydown", keys);
  dlg.addEventListener("close", () => { dlg.removeEventListener("keydown", keys); document.onpaste = null; refreshCards(root, ctl, id); }, { once: true });
  dlg.showModal();
}

/* Draws the suggestions of the schema, level and hand inputs again from \`opt\` (after a new value was saved). */
const suggest = (key, values) => [...new Set([...(attrOf("item", key)?.choices || []), ...values])];
function updateDatalists(opt) {
  useAttributes(opt.attributes);
  const lists = [["syn-schema", suggest("schema_value", opt.schemas)], ["syn-level", suggest("level_value", opt.levels)], ["syn-hand", suggest("hand", opt.hands)],
    ...Object.keys(opt.tag_categories).map(cat => [\`syn-tags-\${cat}\`, opt.tags.filter(t => t.category === cat).map(t => t.name)])];
  for (const [id, values] of lists) {
    let el = document.getElementById(id);
    if (!el && id.startsWith("syn-tags-")) { el = document.createElement("datalist"); el.id = id; document.body.appendChild(el); }   // a category added meanwhile
    if (el) el.innerHTML = values.map(v => \`<option value="\${esc(v)}">\`).join("");
  }
}
/* Suggestions for the schema, level and hand inputs: the values that exist. */
const classDatalists = opt => (useAttributes(opt.attributes), \`<datalist id="syn-schema">\${suggest("schema_value", opt.schemas).map(v => \`<option value="\${esc(v)}">\`).join("")}</datalist>
  <datalist id="syn-level">\${suggest("level_value", opt.levels).map(v => \`<option value="\${esc(v)}">\`).join("")}</datalist>
  <datalist id="syn-hand">\${suggest("hand", opt.hands).map(v => \`<option value="\${esc(v)}">\`).join("")}</datalist>
  \${Object.keys(opt.tag_categories).map(cat => \`<datalist id="syn-tags-\${cat}">\${opt.tags.filter(t => t.category === cat).map(t => \`<option value="\${esc(t.name)}">\`).join("")}</datalist>\`).join("")}\`);
`,h=`"use strict";
/* Diagram synopsis front end, part 3 of 5: the dialogs (a manuscript, a new diagram, the page links). */

/* ------------------------------------------------------------------ 4 dialogs */
const MS_FORM = [   // [field, label, wide]
  ["siglum", "Sigle", false], ["shelfmark", "Signatur", false], ["city", "Ort", false], ["library", "Bibliothek", false],
  ["origin", "Herkunft", true], ["date_text", "Datierung", false], ["century_text", "Jahrhundert (z. B. 9, 9-10)", false],
  ["musica_folios", "Folien der Musica", false], ["completeness", "Vollständigkeit", false],
  ["link_text", "Digitalisat (Webadresse; ark:/12148/... für Gallica)", true], ["iiif_manifest", "IIIF-Manifest-Adresse", true]];

/* The fields of the manuscript form in the order and with the names of the settings (the siglum is always there). */
function msFormFields(v) {
  const hints = Object.fromEntries(MS_FORM.map(([k, label, wide]) => [k, { label, wide }]));
  const list = attrsFor("manuscript").length ? attrsFor("manuscript") : MS_FORM.map(([key]) => ({ key, builtin: true }));
  return list.filter(a => !a.hidden || a.key === "siglum").map(a => {
    if (!a.builtin) return \`<label class="field \${a.kind === "longtext" || a.kind === "link" ? "wide" : ""}">\${esc(a.label)}\${attrInput(a, (v.attrs || {})[a.key], "form")}</label>\`;
    const h = hints[a.key]; if (!h) return "";
    const label = a.label && a.label !== h.label.replace(/ \\(.*\\)$/, "") ? a.label : h.label;
    return \`<label class="field \${h.wide ? "wide" : ""}">\${esc(label)}<input name="\${a.key}" value="\${esc(v[a.key] ?? "")}" \${a.key === "siglum" ? "required" : ""}></label>\`;
  }).join("");
}

/* Form for the details of a manuscript. \`row\` is null for a new manuscript. \`done(saved)\` runs after saving. */
function manuscriptDialog(row, done) {
  const dlg = $("#dialog"), v = row || {};
  dlg.innerHTML = \`<div class="row"><h1 style="margin:0">\${row ? esc(row.siglum) + " bearbeiten" : "Handschrift hinzufügen"}</h1><span class="grow"></span><button id="close" type="button">Abbrechen</button></div>
    <form id="ms-edit" class="form-grid">\${msFormFields(v)}
      <div class="wide row"><button class="primary">\${row ? "Speichern" : "Handschrift hinzufügen"}</button><span class="muted small">Die Jahrhunderte werden aus dem Jahrhundert-Text gelesen; die Webadresse des Digitalisats ist die erste Adresse im Link-Feld.</span></div></form>\`;
  $("#close").onclick = () => dlg.close();
  $("#ms-edit").onsubmit = guard(async e => {
    e.preventDefault();
    const body = {}, attrs = {};
    for (const [k, value] of new FormData(e.target)) k.startsWith("attr:") ? (attrs[k.slice(5)] = value) : (body[k] = value);
    if (Object.keys(attrs).length) body.attrs = attrs;
    const saved = await api(row ? \`/synopsis/manuscripts/\${row.id}\` : "/synopsis/manuscripts", { method: row ? "PATCH" : "POST", body });
    dlg.close(); done(saved);
  });
  dlg.showModal();
}

/* ---- loci: a place of the work where diagrams belong. Made by hand, because the imported workbook may lack one (for example a diagram of another book). */
const BOOKS = ["I", "II", "III", "IV", "V"];

/* The fields of a locus; \`prefix\` keeps the names apart when the fields sit inside another form. */
function locusFieldsHtml(l = {}, prefix = "") {
  const n = k => prefix + k;
  return \`<label class="field">Kurzname der Stelle (z. B. C.2, I-20)<input name="\${n("code")}" value="\${esc(l.code || "")}" maxlength="40" \${prefix ? "" : "required"}></label>
    <label class="field">Buch<select name="\${n("book")}"><option value="">nicht angegeben</option>\${BOOKS.map(b => \`<option \${b === l.book ? "selected" : ""}>\${b}</option>\`).join("")}</select></label>
    <label class="field">Kapitel<input name="\${n("chapter")}" type="number" min="1" value="\${esc(l.chapter ?? "")}"></label>
    <label class="field">Friedlein, Seite<input name="\${n("friedlein_page")}" type="number" min="1" value="\${esc(l.friedlein_page ?? "")}"></label>
    <label class="field">Friedlein, Zeile<input name="\${n("friedlein_line")}" type="number" min="1" value="\${esc(l.friedlein_line ?? "")}"></label>
    <label class="field wide">Anmerkung zur Stelle<input name="\${n("comment")}" value="\${esc(l.comment || "")}"></label>\`;
}

/* The values of those fields as a body for /synopsis/loci. */
function locusBody(form, prefix = "") {
  const body = {};
  for (const k of ["code", "book", "chapter", "friedlein_page", "friedlein_line", "comment"]) body[k] = (form.get(prefix + k) || "").toString().trim();
  return body;
}

/* Form for a locus. \`locus\` is null for a new one. \`done(saved)\` runs after saving; \`done(null)\` after deleting. */
function locusDialog(locus, done) {
  const dlg = $("#dialog");
  dlg.innerHTML = \`<div class="row"><h1 style="margin:0">\${locus ? "Diagrammstelle " + esc(locus.code) + " bearbeiten" : "Neue Diagrammstelle"}</h1><span class="grow"></span><button id="close" type="button">Abbrechen</button></div>
    <p class="small muted">Eine Stelle ist ein Ort im Werk, an dem Diagramme stehen. Nur der Kurzname ist nötig. Buch, Kapitel und die Stelle in Friedleins Ausgabe ordnen sie in die Reihenfolge des Werks ein; ohne sie steht sie am Ende der Liste.</p>
    <form id="locus-form" class="form-grid">\${locusFieldsHtml(locus || {})}
      <div class="wide row"><button class="primary">\${locus ? "Speichern" : "Stelle anlegen"}</button>
        \${locus ? \`<span class="grow"></span><button type="button" class="danger" id="locus-delete" \${locus.item_count ? "disabled" : ""} title="\${locus.item_count ? "An der Stelle stehen Diagramme; sie müssen zuerst verschoben oder gelöscht werden." : "Die Stelle löschen"}">Stelle löschen</button>\` : ""}</div></form>\`;
  $("#close").onclick = () => dlg.close();
  $("#locus-form").onsubmit = guard(async e => {
    e.preventDefault();
    const body = locusBody(new FormData(e.target));
    const saved = await api(locus ? \`/synopsis/loci/\${encodeURIComponent(locus.code)}\` : "/synopsis/loci", { method: locus ? "PATCH" : "POST", body });
    dlg.close(); done(saved);
  });
  const del = $("#locus-delete");
  if (del) del.onclick = guard(async () => {
    if (!confirm(\`Die Diagrammstelle \${locus.code} löschen? Ihre edierten Fassungen von Schemata gehen mit. Das kann nicht rückgängig gemacht werden.\`)) return;
    await api(\`/synopsis/loci/\${encodeURIComponent(locus.code)}\`, { method: "DELETE" });
    dlg.close(); done(null);
  });
  dlg.showModal();
}

/* The image files of a clipboard or a drop (a screenshot of a crop is a PNG file in the clipboard). */
const imagesIn = data => [...((data && data.files) || [])].filter(f => f.type.startsWith("image/"));

/* Form for a new diagram in a manuscript. Images are optional (a diagram known to be absent has none). They can be pasted
   (Ctrl+V or Cmd+V, for example a screenshot of the crop), dropped on the window, or chosen; several images are the parts
   of one diagram, in the order they were added. o.files: images to start with; o.locus: the locus to preselect; o.folio: the folio to fill in. */
function itemDialog(ms, opt, done, o = {}) {
  const dlg = $("#dialog");
  const staged = [...(o.files || [])];
  dlg.innerHTML = \`<div class="row"><h1 style="margin:0">Diagramm zu \${esc(ms.siglum)} hinzufügen</h1><span class="grow"></span><button class="primary" form="item-new">Hinzufügen</button><button id="close" type="button">Abbrechen</button></div>
    <form id="item-new" class="form-grid">
      <div class="field wide"><span class="small">Bild</span>
        <div class="paste-zone" id="zone" tabindex="0">
          <div class="staged" id="staged"></div>
          <div class="muted small" id="zone-hint"></div>
          <input type="file" id="picker" accept="image/*" multiple hidden>
        </div></div>
      <label class="field">Diagrammstelle<select name="locus" required><option value="">wählen …</option>\${opt.loci.map(l => \`<option value="\${esc(l.code)}" \${l.code === o.locus ? "selected" : ""}>\${esc(l.code)}\${l.book ? " · Buch " + l.book : ""}\${l.chapter ? " · Kap. " + l.chapter : ""}\${friedlein(l) ? " · " + esc(friedlein(l)) : ""}</option>\`).join("")}<option value="__new">＋ neue Diagrammstelle anlegen …</option></select></label>
      <fieldset class="wide form-grid" id="new-locus" hidden><legend class="small">Neue Diagrammstelle (nur der Kurzname ist nötig)</legend>\${locusFieldsHtml({}, "new_")}</fieldset>
      <label class="field">Folio oder Seite<input name="folio" placeholder="z. B. 93v" value="\${esc(o.folio || "")}"></label>
      <label class="field">Platz auf der Seite<input name="layout_place" placeholder="1, 2, 3 …"></label>
      <label class="field">Status<select name="status"><option value="present">Diagramm vorhanden</option><option value="absent">kein Diagramm in dieser Handschrift (geprüft)</option><option value="erased-layer">getilgte frühere Schicht</option></select></label>
      <label class="field">Schema<input name="schema_value" list="syn-schema" size="5"></label>
      <label class="field">Differenzierungsebene<input name="level_value" list="syn-level" size="5"></label>
      <label class="field"><span><input type="checkbox" name="schema_uncertain" value="true"> Schema unsicher</span></label>
      <label class="field"><span><input type="checkbox" name="level_uncertain" value="true"> Ebene unsicher</span></label>
      <label class="field">Hand (Schreiber oder Schicht)<input name="hand" list="syn-hand" placeholder="z. B. A, B, spätere Hand"></label>
      <label class="field">Bildquelle<select name="image_source"><option value="">nicht angegeben</option><option value="library">Bibliotheksbild</option><option value="private-photo">privates Foto</option></select></label>
      <label class="field wide">Kommentar<textarea name="comment" rows="2"></textarea></label>
      <div class="wide row"><button class="primary">Hinzufügen</button><span class="muted small">Ohne Bild wird das Diagramm ohne Abbildung erfasst.</span></div></form>\${document.getElementById("syn-schema") ? "" : classDatalists(opt)}\`;
  const renderStaged = () => {
    $("#staged").innerHTML = staged.map((f, i) => {
      f.preview = f.preview || URL.createObjectURL(f);
      return \`<figure class="staged-img"><img src="\${f.preview}" alt=""><button type="button" class="link danger" data-rm="\${i}" title="Dieses Bild entfernen">× entfernen</button>
        <figcaption class="small muted">\${staged.length > 1 ? "Teil " + (i + 1) : "Bild"}</figcaption></figure>\`;
    }).join("");
    $("#zone-hint").innerHTML = staged.length
      ? 'Weitere Bilder einfügen oder hineinziehen, um Teile desselben Diagramms zu ergänzen, oder <button type="button" class="link" id="choose">Dateien wählen</button>.'
      : 'Ein Bild hier einfügen (<strong>Strg+V</strong> oder <strong>Cmd+V</strong>, zum Beispiel ein Screenshot des Ausschnitts), Bilddateien hineinziehen oder <button type="button" class="link" id="choose">Dateien wählen</button>.';
    $("#choose").onclick = () => $("#picker").click();
  };
  const addFiles = files => { if (files.length) { staged.push(...files); renderStaged(); } };
  $("#staged").onclick = e => { const i = e.target.dataset.rm; if (i !== undefined) { staged.splice(+i, 1); renderStaged(); } };
  $("#picker").onchange = e => { addFiles([...e.target.files]); e.target.value = ""; };
  dlg.onpaste = e => { const files = imagesIn(e.clipboardData); if (files.length) { e.preventDefault(); addFiles(files); } };
  dlg.ondragover = e => { if ([...(e.dataTransfer?.types || [])].includes("Files")) e.preventDefault(); };
  dlg.ondrop = e => { const files = imagesIn(e.dataTransfer); if (files.length) { e.preventDefault(); addFiles(files); } };
  dlg.addEventListener("close", () => { dlg.onpaste = dlg.ondragover = dlg.ondrop = null; staged.forEach(f => f.preview && URL.revokeObjectURL(f.preview)); }, { once: true });
  renderStaged();
  $("#close").onclick = () => dlg.close();
  const placeSelect = $("#item-new [name=locus]"), newLocus = $("#new-locus");
  placeSelect.onchange = () => {
    newLocus.hidden = placeSelect.value !== "__new";
    $("[name=new_code]", newLocus).required = !newLocus.hidden;
    if (!newLocus.hidden) $("[name=new_code]", newLocus).focus();
  };
  $("#item-new").onsubmit = guard(async e => {
    e.preventDefault();
    const form = new FormData(e.target);
    if (form.get("locus") === "__new") {   // make the locus first; the diagram then goes to it
      const made = await api("/synopsis/loci", { method: "POST", body: locusBody(form, "new_") });
      Object.assign(opt, await api("/synopsis/options"));
      form.set("locus", made.code);
    }
    for (const k of [...form.keys()]) if (k.startsWith("new_")) form.delete(k);
    ["schema_uncertain", "level_uncertain"].forEach(k => { if (!form.has(k)) form.set(k, "false"); });
    staged.forEach(f => form.append("files", f, f.name || "image.png"));
    const added = await api(\`/synopsis/manuscripts/\${ms.id}/items\`, { method: "POST", form });
    dlg.close(); done(added);
  });
  dlg.showModal();
  (o.files && o.files.length ? $("#item-new [name=locus]") : $("#zone")).focus();
}

/* Links to the pages of a manuscript in the library's viewer, worked out from the folios (see synopsis/page_links.py). */
function pageLinksDialog(ms, done) {
  const dlg = $("#dialog");
  const guess = /gallica\\.bnf\\.fr\\/ark:/.test(ms.source_url || "") ? ms.source_url.replace(/\\/+$/, "") + "/f{n}.item" : "";
  dlg.innerHTML = \`<div class="row"><h1 style="margin:0">Seitenlinks für \${esc(ms.siglum)}</h1><span class="grow"></span><button id="close" type="button">Schließen</button></div>
    <p class="small muted">Ein Viewer spricht eine Seite über die Nummer ihres Bildes im Digitalisat an. Die Adresse einer Seite angeben, mit <code>{n}</code> an der Stelle der Nummer, dazu die Nummer des Bildes, das das erste Folio (recto) zeigt. Das Programm rechnet die Nummer für jedes Folio aus, zeigt die Links und speichert sie mit dem zweiten Knopf. Vorher ein, zwei Links öffnen und prüfen, ob der Viewer das richtige Folio zeigt; sonst die Nummer des ersten Bildes ändern.</p>
    <form id="pl-form" class="form-grid">
      <label class="field wide">Adresse mit {n}<input name="template" value="\${esc(guess)}" placeholder="https://gallica.bnf.fr/ark:/12148/…/f{n}.item"></label>
      <label class="field">Nummer des ersten Bildes (Folio 1 recto oder Seite 1)<input name="first_image" type="number" min="1" value="1"></label>
      <label class="field">Der Viewer zählt<select name="mode"><option value="folio">Folien (recto und verso sind zwei Bilder)</option><option value="page">Seiten (ein Bild je Seite)</option></select></label>
      <label class="field wide"><span><input type="checkbox" name="overwrite" value="true"> auch bereits vorhandene Links ersetzen</span></label>
      <div class="wide row"><button class="primary">Links anzeigen</button><button type="button" id="pl-apply" disabled>Diese Links speichern</button></div></form>
    <div id="pl-result" class="small"></div>\`;
  const body = preview => { const f = new FormData($("#pl-form")); return { template: f.get("template"), first_image: +f.get("first_image"), mode: f.get("mode"), overwrite: f.get("overwrite") === "true", preview }; };
  $("#close").onclick = () => dlg.close();
  $("#pl-form").onsubmit = guard(async e => {
    e.preventDefault();
    const r = await api(\`/synopsis/manuscripts/\${ms.id}/page-links\`, { method: "POST", body: body(true) });
    const rows = r.entries.filter(x => x.action !== "skip");
    $("#pl-apply").disabled = !r.counts.set;
    $("#pl-result").innerHTML = \`<p>\${r.counts.set} Link(s) würden gespeichert, \${r.counts.keep} vorhandene(r) bleiben, \${r.counts.skip} Folio(s) übersprungen.</p>
      <table class="list"><thead><tr><th>Folio</th><th>Bild</th><th>Link (öffnet den Viewer)</th><th></th></tr></thead><tbody>\${rows.slice(0, 12).map(x =>
        \`<tr><td>\${esc(x.folio)}</td><td>\${x.n}</td><td><a href="\${esc(x.link)}" target="_blank" rel="noopener">\${esc(x.link)}</a></td><td class="muted">\${x.action === "keep" ? "bleibt: hat schon einen Link" : ""}</td></tr>\`).join("")}</tbody></table>
      \${rows.length > 12 ? \`<p class="muted">… und \${rows.length - 12} weitere.</p>\` : ""}
      \${r.counts.skip ? \`<p class="muted">Übersprungen (eingeschobene Blätter, Zusatznummern oder keine Nummer): \${esc(r.entries.filter(x => x.action === "skip").map(x => x.folio || "–").join(", "))}</p>\` : ""}\`;
  });
  $("#pl-apply").onclick = guard(async () => {
    const r = await api(\`/synopsis/manuscripts/\${ms.id}/page-links\`, { method: "POST", body: body(false) });
    dlg.close(); done(r);
  });
  dlg.showModal();
}
`,g=`"use strict";
/* Diagram synopsis front end, part 4 of 5: the pages (start, selection, search, manuscripts, one manuscript, synopsis, overview,
   statistics, history, tags, one diagram). */

/* ------------------------------------------------------------------ 5 pages */
/* ---- the Latin text at a locus (Friedlein's edition, OCR). It is a reference frame: the manuscripts differ from the edition in
   readings, chapter division and the place of diagrams, so the pages never call it the text of a manuscript. */
const TEXT_WARNING = "Friedlein-Text (kritische Ausgabe von 1867, maschinell erkannt, ungeprüft). Handschriften können abweichen.";
const excerptHtml = l => l && l.friedlein_page
  ? \`<details class="syn-excerpt" data-page="\${l.friedlein_page}" data-line="\${l.friedlein_line || 1}"><summary class="small muted">Text bei Friedlein ab S. \${l.friedlein_page}\${l.friedlein_line ? ", Z. " + l.friedlein_line : ""}</summary><div class="excerpt-body small"></div></details>\` : "";
const textLines = (lines, anchor) => lines.map((x, i) => \`\${i === 0 || x.page !== lines[i - 1].page ? \`<div class="muted pg">— Friedlein, Seite \${x.page} —</div>\` : ""}<div class="\${i === anchor ? "anchor" : ""}"\${i === anchor ? ' title="Hier steht die Diagrammstelle (Position aus der Tabelle der Stellen)"' : ""}><span class="ln">\${x.line}</span> \${esc(x.text)}</div>\`).join("");
/* Loads the passage when an excerpt is opened for the first time: 8 lines before the diagram's position and 30 after, in a box that
   scrolls; "weiter oben" and "weiter unten" load 20 more lines at that end. The line of the position is marked. */
function bindExcerpts(root) {
  root.addEventListener("toggle", async e => {
    const d = e.target;
    if (!d.classList || !d.classList.contains("syn-excerpt") || !d.open || d.dataset.loaded) return;
    d.dataset.loaded = "1"; d.dataset.before = "8"; d.dataset.after = "30";
    await loadExcerpt(d);
  }, true);
  root.addEventListener("click", async e => {
    const more = e.target.dataset && e.target.dataset.more, d = e.target.closest && e.target.closest(".syn-excerpt");
    if (!more || !d) return;
    e.preventDefault();
    d.dataset[more === "up" ? "before" : "after"] = String(+d.dataset[more === "up" ? "before" : "after"] + 20);
    await loadExcerpt(d, more);
  });
}
async function loadExcerpt(d, keep) {
  const body = d.querySelector(".excerpt-body");
  try {
    const r = await api(\`/synopsis/text/passage?page=\${d.dataset.page}&line=\${d.dataset.line}&lines=\${d.dataset.after}&before=\${d.dataset.before}\`);
    const top = body.scrollTop, height = body.scrollHeight;
    body.innerHTML = \`<p class="muted" style="margin:2px 0">\${esc(TEXT_WARNING)}</p><button class="link" data-more="up">▲ weiter oben</button>
      <div class="excerpt-text">\${textLines(r.lines, r.anchor)}</div><button class="link" data-more="down">▼ weiter unten</button>\`;
    if (keep === "up") body.scrollTop = top + (body.scrollHeight - height);
    else if (keep === "down") body.scrollTop = top;
    else { const mark = body.querySelector(".anchor"); if (mark) body.scrollTop = Math.max(0, mark.offsetTop - 60); }
  } catch (err) { body.textContent = "Text nicht verfügbar."; }
}

/* ---- start page: where the data stand, where to go on, what was changed last */
async function synopsisStart() {
  const [opt, views, changes] = await Promise.all([api("/synopsis/options"), api("/synopsis/views"), api("/synopsis/changes?limit=40").catch(() => [])]);
  useAttributes(opt.attributes);
  const total = opt.manuscripts.reduce((n, m) => n + m.item_count, 0), withItems = opt.manuscripts.filter(m => m.item_count).length;
  const last = (() => { try { return localStorage.getItem("figures.last.synopsis/view"); } catch (_) { return null; } })();
  const recent = [], seenItems = new Set();
  for (const c of changes) { if (!seenItems.has(c.item_id)) { seenItems.add(c.item_id); recent.push(c); } if (recent.length >= 6) break; }
  const entry = (href, title, text) => \`<a class="entry" href="\${href}"><h2>\${title}</h2><p>\${text}</p></a>\`;
  view.dataset.title = "Start";
  view.innerHTML = \`<h1 class="start-title">A. M. S. Boethius: <em>De institutione musica</em><br>Handschriftliche Überlieferung der Diagramme, Buch III</h1>
    <p class="muted">\${total} Diagramme in \${withItems} Handschriften an \${opt.loci.length} Diagrammstellen. Jede Änderung wird sofort gespeichert und steht im <a href="#/synopsis/history">Verlauf</a>.</p>
    \${window.figuresHost && backupDue() ? \`<p class="notice">Die Daten liegen nur in diesem Browser. \${esc(backupText())} <a href="/api/synopsis/backup.zip" download data-download="backup">Jetzt ein Backup herunterladen</a></p>\` : ""}
    \${total ? "" : \`<p class="empty"><strong>Noch keine Diagramme.</strong> \${window.figuresHost ? 'Auf der Seite <a href="#/data">Daten</a> ein Backup laden.' : "Eine Tabelle mit <code>figures synopsis-import</code> einlesen (docs/guide.md)."}</p>\`}
    \${last || views.length ? \`<div class="continue"><strong>Weiterarbeiten:</strong>
      \${last ? \`<a class="chip filter on" href="\${esc(last)}" title="Die zuletzt gezeigte Synopse mit ihren Filtern">zuletzt gezeigte Synopse</a>\` : ""}
      \${views.map(v => \`<a class="chip filter" href="#/synopsis/view\${v.query ? "?" + esc(v.query) : ""}" title="Gespeicherte Ansicht">\${esc(v.name)}</a>\`).join("")}</div>\` : ""}
    <div class="entry-grid">
      \${entry("#/synopsis/manuscripts", "Handschriften", "Tabelle der Handschriften. Mehrere ankreuzen: Synopse. Eine Sigle anklicken: alle Diagramme dieser Handschrift.")}
      \${entry("#/synopsis/select", "Stellen wählen", "Diagrammstellen nach Buch und Kapitel wählen und ihre Diagramme nebeneinander zeigen.")}
      \${entry("#/synopsis/overview", "Überblick", "Handschriften mal Stellen: welches Schema, wo kein Diagramm ist, was noch nicht geprüft ist.")}
      \${entry("#/synopsis/search", "Suche", "Wörter in Kommentaren, Händen und Tags; Suche im lateinischen Text.")}
      \${entry("#/synopsis/stats", "Statistik", "Wie oft jedes Schema vorkommt, nach Jahrhundert, Herkunft oder Handschrift.")}
      \${entry("#/library", "Werkbank", "Ganze Handschriftenseiten: hochladen oder aus IIIF holen, Figuren von Hand ausschneiden.")}
    </div>
    \${recent.length ? \`<h2>Zuletzt geändert</h2><ul class="recent">\${recent.map(c => \`<li><a href="#/synopsis/item?id=\${c.item_id}">\${esc(c.siglum)}, \${esc(c.folio)}</a> <span class="muted small">\${esc(fieldLabel(c.field))}: \${historyValue(c.field, c.new)} · \${esc(c.at)}</span></li>\`).join("")}</ul>\` : ""}
    <p class="muted small">Tipp: <kbd>Strg</kbd> <kbd>K</kbd> springt zu einer Stelle (z. B. „C.2“), einer Handschrift oder einer gespeicherten Ansicht; <kbd>?</kbd> zeigt die Hilfe.</p>\`;
}

/* ---- Item-Auswahl nach Buchstruktur: choose loci by book and chapter, then build the synopsis */
async function synopsisSelect() {
  const opt = await api("/synopsis/options");
  let chosen = [];
  view.innerHTML = \`<h1>Stellen wählen <span class="muted small">(Item-Auswahl nach Buchstruktur)</span></h1>
    <p class="muted small">Diagrammstellen anklicken (ein Kapitel-Etikett wählt alle Stellen des Kapitels). Die Zahl ist die Menge der Diagramme an der Stelle.</p>
    <div id="strip" class="strip-bar"></div>
    <p><button class="primary" id="build" disabled>Synopsen-Ansicht erstellen</button> <span class="muted small" id="n"></span></p>
    <details id="loci-admin" class="card"><summary>Diagrammstellen verwalten (\${opt.loci.length})</summary>
      <p class="muted small">Eine Stelle, die in der Sammlung fehlt (zum Beispiel ein Diagramm aus Buch I), legt man hier an; ein Diagramm lässt sich dann in der Ansicht einer Handschrift dorthin einfügen. Eine Stelle kann umbenannt werden, ihre Diagramme bleiben bei ihr. Löschen geht nur ohne Diagramme.</p>
      <p><button id="locus-new">Neue Diagrammstelle</button></p>
      <div class="ed-wrap"><table class="list" id="loci-table"></table></div></details>\`;
  const draw = () => {
    $("#strip").innerHTML = \`<button class="chip filter \${chosen.length ? "" : "on"}" data-all>alle Stellen</button>\` + locusStrip(opt.loci, chosen);
    $("#build").textContent = chosen.length ? \`Synopsen-Ansicht erstellen (\${chosen.length} Stelle\${chosen.length > 1 ? "n" : ""})\` : "Synopsen-Ansicht aller Stellen erstellen";
    $("#build").disabled = false;
    $("#loci-admin summary").textContent = \`Diagrammstellen verwalten (\${opt.loci.length})\`;
    $("#loci-table").innerHTML = \`<thead><tr><th>Stelle</th><th>Buch</th><th>Kapitel</th><th>Friedlein</th><th>Diagramme</th><th>Anmerkung</th><th></th></tr></thead><tbody>\${opt.loci.map((l, i) =>
      \`<tr><td><a href="\${synHash("view", { locus: [l.code] })}">\${esc(l.code)}</a></td><td>\${esc(l.book)}</td><td>\${l.chapter ?? ""}</td><td>\${esc(friedlein(l))}</td><td>\${l.item_count}</td><td class="muted">\${esc(l.comment)}</td>
        <td><button class="link" data-edit="\${i}">bearbeiten</button></td></tr>\`).join("")}</tbody>\`;
  };
  const reload = async () => { Object.assign(opt, await api("/synopsis/options")); chosen = chosen.filter(c => opt.loci.some(l => l.code === c)); draw(); };
  bindStrip($("#strip"), () => chosen, sel => { chosen = sel; draw(); });
  $("#build").onclick = () => { location.hash = synHash("view", { locus: chosen }); };
  $("#locus-new").onclick = () => locusDialog(null, async () => { await reload(); toast("Diagrammstelle angelegt."); });
  $("#loci-table").onclick = e => { const i = e.target.dataset.edit; if (i !== undefined) locusDialog(opt.loci[+i], reload); };
  draw();
}

/* ---- Stichwortsuche */
async function synopsisSearch() {
  const opt = await api("/synopsis/options");
  const tagGroups = Object.entries(opt.tag_categories).map(([cat, name]) => {
    const tags = opt.tags.filter(t => t.category === cat).sort((a, b) => b.count - a.count).slice(0, 30);
    return tags.length ? \`<div class="tag-row"><span class="tag-cat">\${esc(name)}</span>\${tags.map(t => \`<a class="chip filter" href="\${synHash("view", { tag: [String(t.id)] })}">\${esc(t.name)} <small>\${t.count}</small></a>\`).join("")}</div>\` : "";
  }).join("");
  view.innerHTML = \`<h1>Stichwortsuche</h1>
    <p class="muted small">Gesucht wird in Kommentaren, Händen, Anmerkungen und Tags; die Treffer erscheinen in der Synopsen-Ansicht. Tags (Kapitelinhalt, Diagramminhalt, grafische Elemente) werden in den Details eines Diagramms vergeben.</p>
    <form id="kw-form" class="row"><input id="kw" placeholder="z. B. Monochord, Bögen, spätere Hand" size="36" autofocus><button class="primary">Suchen</button></form>
    \${tagGroups || '<p class="muted small">Noch keine Tags.</p>'}
    <h2>Suche im Text (Boethius, Buch III)</h2>
    <p class="muted small">\${esc(TEXT_WARNING)} Die Schreibweise u/v und i/j ist egal. Ein Treffer gehört zu keiner Handschrift: genannt werden nur die Diagrammstellen davor und danach in Friedleins Anordnung.</p>
    <form id="tx-form" class="row"><input id="tx" placeholder="z. B. diatessaron duobus tonis" size="36"><button class="primary">Im Text suchen</button></form>
    <div id="tx-result"></div>\`;
  $("#kw-form").onsubmit = e => { e.preventDefault(); const q = $("#kw").value.trim(); if (q) location.hash = synHash("view", { q }); };
  const near = (l, word) => l ? \`\${word}: <a href="\${synHash("view", { locus: [l.code] })}">\${esc(l.code)}</a> (S. \${l.page}, Z. \${l.line}; \${l.item_count} Diagramme)\` : "";
  $("#tx-form").onsubmit = guard(async e => {
    e.preventDefault();
    const q = $("#tx").value.trim(); if (q.length < 2) return;
    const r = await api(\`/synopsis/text/search?q=\${encodeURIComponent(q)}\`);
    $("#tx-result").innerHTML = r.hits.length ? \`<p class="small">\${r.hits.length} Stelle(n)\${r.hits.length >= 60 ? " (die ersten 60)" : ""}</p>\` + r.hits.map(h => \`<div class="tx-hit"><strong>S. \${h.page}, Z. \${h.line}</strong> <span class="muted small">\${[near(h.before, "davor"), near(h.after, "danach")].filter(Boolean).join(" · ")}</span><div>\${esc(h.text)}</div></div>\`).join("")
      : '<p class="muted">Nichts gefunden. Die maschinelle Texterkennung liest manche Wörter falsch; mit einem kürzeren Wortteil suchen.</p>';
  });
}

/* ---- manuscript table */
async function synopsisManuscripts(params) {
  let rows;
  [rows, ATTRIBUTES] = await Promise.all([api("/synopsis/manuscripts"), api("/synopsis/attributes")]);
  let onlyItems = true, text = "";
  const ticked = new Set();
  view.innerHTML = \`<h1>Handschriften</h1>
    <p class="muted small">Sigle anklicken: alle Diagramme dieser Handschrift. Mehrere ankreuzen: Synopsen-Ansicht. Eine ankreuzen: Ansicht dieser Handschrift. „bearbeiten“ ändert die Angaben zur Handschrift.</p>
    <div class="filters">
      <input id="mq" placeholder="Filter (Sigle, Ort, Herkunft, Datierung)" size="32">
      <label><input type="checkbox" id="only" checked> nur Handschriften mit Diagrammen</label>
      <button id="add">Handschrift hinzufügen</button>
      <span class="grow"></span>
      <button class="primary" id="go" disabled>Ansicht öffnen</button>
    </div>
    <p class="muted small" id="count"></p>
    <div class="ed-wrap"><table class="list" id="mtable"></table></div>\`;
  const draw = () => {
    const shown = rows.filter(r => (!onlyItems || r.item_count) &&
      (!text || [r.siglum, r.city, r.library, r.shelfmark, r.origin, r.date_text].join(" ").toLowerCase().includes(text)));
    $("#count").textContent = \`\${shown.length} von \${rows.length} Handschriften\`;
    const M = (key, fallback) => esc(lab("manuscript", key, fallback)), S = key => isShown("manuscript", key);
    const plain = [["origin", "Herkunft"], ["date_text", "Datierung"], ["century_text", "Jahrhundert"], ["musica_folios", "Musica"]].filter(([k]) => S(k));
    const own = ownAttrs("manuscript"), placeCol = S("city") || S("library") || S("shelfmark");
    $("#mtable").innerHTML = \`<thead><tr><th></th><th>\${M("siglum", "Sigle")}</th>\${placeCol ? \`<th>\${M("library", "Bibliothek")}</th>\` : ""}\${plain.map(([k, f]) => \`<th>\${M(k, f)}</th>\`).join("")}<th>Diagramme</th>\${S("link_text") ? \`<th>\${M("link_text", "Digitalisat")}</th>\` : ""}\${own.map(a => \`<th>\${esc(a.label)}</th>\`).join("")}<th></th></tr></thead><tbody>\` +
      shown.map(r => \`<tr><td><input type="checkbox" data-sig="\${esc(r.siglum)}" \${ticked.has(r.siglum) ? "checked" : ""} \${r.item_count ? "" : "disabled"}></td>
        <td><a href="#/synopsis/manuscript?id=\${r.id}"><strong>\${esc(r.siglum)}</strong></a>\${r.completeness && S("completeness") ? \` <small class="muted">\${esc(r.completeness)}</small>\` : ""}</td>
        \${placeCol ? \`<td>\${S("city") ? esc(r.city) : ""}\${r.library && S("library") ? (S("city") && r.city ? ", " : "") + esc(r.library) : ""}\${S("shelfmark") && r.shelfmark ? \` <small class="muted">\${esc(r.shelfmark)}</small>\` : ""}</td>\` : ""}
        \${plain.map(([k]) => \`<td>\${esc(r[k])}</td>\`).join("")}
        <td>\${r.item_count ? \`<a href="#/synopsis/manuscript?id=\${r.id}">\${r.item_count}</a>\` : '<span class="muted">0</span>'}</td>
        \${S("link_text") ? \`<td>\${r.source_url ? \`<a href="\${esc(r.source_url)}" target="_blank" rel="noopener">öffnen</a>\` : \`<small class="muted">\${esc(r.link_text)}</small>\`}</td>\` : ""}
        \${own.map(a => \`<td>\${attrText(a, (r.attrs || {})[a.key] ?? "")}</td>\`).join("")}
        <td><button class="link" data-edit="\${r.id}">bearbeiten</button></td></tr>\`).join("") + "</tbody>";
    goLabel();
  };
  const goLabel = () => { $("#go").disabled = !ticked.size; $("#go").textContent = ticked.size > 1 ? \`Synopsen-Ansicht (\${ticked.size} Handschriften)\` : ticked.size === 1 ? "Diagramme dieser Handschrift" : "Ansicht öffnen"; };
  const edit = row => manuscriptDialog(row, async () => { rows = await api("/synopsis/manuscripts"); draw(); });
  $("#mq").oninput = e => { text = e.target.value.trim().toLowerCase(); draw(); };
  $("#only").onchange = e => { onlyItems = e.target.checked; draw(); };
  $("#add").onclick = () => { onlyItems = false; $("#only").checked = false; edit(null); };
  $("#mtable").onchange = e => { const s = e.target.dataset.sig; if (s) { e.target.checked ? ticked.add(s) : ticked.delete(s); goLabel(); } };
  $("#mtable").onclick = e => { const id = e.target.dataset.edit; if (id) edit(rows.find(r => r.id === +id)); };
  $("#go").onclick = () => {
    const one = ticked.size === 1 ? rows.find(r => r.siglum === [...ticked][0]) : null;
    location.hash = one ? \`#/synopsis/manuscript?id=\${one.id}\` : synHash("view", { siglum: [...ticked] });
  };
  draw();
  const open = rows.find(r => r.id === +params.get("edit"));
  if (open) edit(open);
}

/* ---- the diagrams of one manuscript */
async function synopsisManuscript(params) {
  const id = +params.get("id");
  const [opt, ms, rows] = await Promise.all([api("/synopsis/options"), api(\`/synopsis/manuscripts/\${id}\`), api("/synopsis/manuscripts")]);
  const list = rows.filter(r => r.item_count || r.id === id);   // the order of the manuscript table
  const at = list.findIndex(r => r.id === id), prev = list[at - 1], next = list[at + 1];
  const f = readFilters(params, MS_FILTERS);
  const ui = { ...readLayout(params, 150), showHidden: params.get("hidden") === "1" };
  const cardOptions = { siglum: false, hide: true, del: true };
  const ctl = { data: { groups: [] }, all: { groups: [] }, cardOptions, loci: opt.loci, opt };
  const goTo = r => \`#/synopsis/manuscript?id=\${r.id}\`;

  useAttributes(opt.attributes);
  const M = (key, fallback) => lab("manuscript", key, fallback), S = key => isShown("manuscript", key);
  const meta = [[M("library", "Bibliothek"), [S("city") && ms.city, S("library") && ms.library].filter(Boolean).join(", ")], [M("shelfmark", "Signatur"), S("shelfmark") && ms.shelfmark],
    [M("origin", "Herkunft"), S("origin") && ms.origin], [M("date_text", "Datierung"), S("date_text") && ms.date_text], [M("century_text", "Jahrhundert"), S("century_text") && ms.century_text],
    [M("musica_folios", "Folien der Musica"), S("musica_folios") && ms.musica_folios], [M("completeness", "Vollständigkeit"), S("completeness") && ms.completeness],
    ...ownAttrs("manuscript").map(a => [a.label, (ms.attrs || {})[a.key] ? { html: attrText(a, ms.attrs[a.key]) } : ""])].filter(([, v]) => v);
  view.innerHTML = \`<div class="row ms-nav">
      <a href="#/synopsis/manuscripts">← alle Handschriften</a>
      \${prev ? \`<a href="\${goTo(prev)}" title="Vorherige Handschrift der Tabelle">‹ \${esc(prev.siglum)}</a>\` : ""}
      <select id="jump" title="Zu einer anderen Handschrift">\${list.map(r => \`<option value="\${r.id}" \${r.id === id ? "selected" : ""}>\${esc(r.siglum)}</option>\`).join("")}</select>
      \${next ? \`<a href="\${goTo(next)}" title="Nächste Handschrift der Tabelle">\${esc(next.siglum)} ›</a>\` : ""}
      <span class="grow"></span>
      <a class="btn" href="\${synHash("view", { siglum: [ms.siglum] })}">Mit anderen Handschriften vergleichen</a></div>
    <div class="ms-layout">
      <div class="ms-main">
        <div class="syn-head">
          <div class="syn-head-row"><h1>\${esc(ms.siglum)}</h1><div class="filters" id="fbar"></div></div>
          <div class="syn-head-row syn-head-tools">
            <button id="add-item">Diagramm hinzufügen</button><span class="muted small syn-intro">oder ein Bild hier einfügen (Strg+V / Cmd+V)</span>
            <label><input type="checkbox" id="show-hidden" \${ui.showHidden ? "checked" : ""}> ausgeblendete anzeigen <span id="hidden-n" class="muted"></span></label>
            \${layoutHtml()}
            <button id="page-links" title="Links zu den Seiten im Viewer der Bibliothek aus den Folien berechnen">Seitenlinks</button>
            <button data-print title="Die Diagramme dieser Handschrift drucken oder als PDF sichern (ohne Menüs und Knöpfe)">Drucken</button>
            <span class="muted small" id="count"></span>
          </div>
        </div>
        \${classDatalists(opt)}
        <div id="groups"></div>
      </div>
      <aside class="ms-box"><h2>Metadaten Handschrift:</h2>
        <dl>\${meta.map(([k, v]) => \`<dt>\${esc(k)}</dt><dd>\${v.html ?? esc(v)}</dd>\`).join("")}
          <dt>Digitalisat</dt><dd>\${ms.source_url ? \`<a href="\${esc(ms.source_url)}" target="_blank" rel="noopener">ganze Handschrift öffnen ↗</a>\` : esc(ms.link_text) || '<span class="muted">keines</span>'}</dd></dl>
        <p class="small"><a href="#/synopsis/manuscripts?edit=\${ms.id}">Angaben in der Handschriften-Tabelle bearbeiten</a></p></aside>
    </div>\`;

  const url = () => synHash("manuscript", f, { id, ...layoutParams(ui, 200), hidden: ui.showHidden ? "1" : "" }, MS_FILTERS);
  const lists = () => {
    const loci = ctl.all.groups.filter(g => g.locus).map(g => g.locus);
    const inScope = l => (!f.book.length || f.book.includes(l.book)) && (!f.chapter.length || f.chapter.includes(String(l.chapter)));
    return {
      book: ["Buch (I, II, III, IV, V)", [...new Set(loci.map(l => l.book).filter(Boolean))].map(b => ({ value: b, label: b }))],
      chapter: ["Kapitel (1–16)", [...new Set(loci.filter(l => !f.book.length || f.book.includes(l.book)).map(l => l.chapter).filter(c => c != null))].sort((x, y) => x - y).map(c => ({ value: String(c), label: String(c) }))],
      locus: ["Diagrammstelle", loci.filter(inScope).map(l => ({ value: l.code, label: l.code, count: ctl.all.groups.find(g => g.locus?.code === l.code).items.length }))],
    };
  };
  const drawBar = () => {
    const L = lists();
    $("#fbar").innerHTML = MS_FILTERS.map(k => pickHtml(k, L[k][0], L[k][1], f[k].map(String))).join("") + (MS_FILTERS.some(k => f[k].length) ? '<button class="link" id="clear-all">zurücksetzen</button>' : "");
    const c = $("#clear-all"); if (c) c.onclick = () => { MS_FILTERS.forEach(k => f[k] = []); setUrl(url()); drawBar(); render(); };
  };
  bindPicks($("#fbar"), f, () => { setUrl(url()); drawBar(); render(); });
  $("#jump").onchange = e => { location.hash = \`#/synopsis/manuscript?id=\${e.target.value}\`; };

  /* The page keeps every group of the manuscript (ctl.all) and filters on the client; a manuscript has few diagrams. */
  async function load(focusId) {
    ctl.all = await api(\`/synopsis/items?manuscript=\${id}\`);
    drawBar(); render();
    if (focusId) { const c = view.querySelector(\`.syn-card[data-id="\${focusId}"]\`); if (c) { c.scrollIntoView({ block: "center" }); c.classList.add("just-added"); } }
  }
  function render() {
    const groups = ctl.all.groups.filter(g => (!f.locus.length || f.locus.includes(g.locus?.code))
      && (!f.book.length || f.book.includes(g.locus?.book)) && (!f.chapter.length || f.chapter.includes(String(g.locus?.chapter))));
    ctl.data = { groups };
    const hidden = new Set(groups.flatMap(g => g.items).filter(i => i.hidden).map(i => i.id));
    $("#hidden-n").textContent = hidden.size ? \`(\${hidden.size})\` : "";
    const shown = g => g.items.filter(i => ui.showHidden || !i.hidden);
    const visible = new Set(groups.flatMap(shown).map(i => i.id));
    $("#count").textContent = \`\${visible.size} Diagramme angezeigt\`;
    $("#groups").innerHTML = visible.size ? \`<div class="syn-body">\${groups.filter(g => shown(g).length).map(g => \`<div class="syn-block">
      <h3 class="syn-sub">\${g.locus ? esc(g.locus.code) + \` <span class="muted">\${esc(locusLine(g.locus))}</span>\` : "ohne Diagrammstelle"}</h3>\${excerptHtml(g.locus)}
      <div class="syn-row">\${shown(g).map(it => synCard(it, { ...cardOptions, group: g.locus?.code, locus: g.locus })).join("")}</div></div>\`).join("")}</div>\`
      : '<p class="muted">Kein Diagramm zum Anzeigen.</p>';
  }
  ctl.redraw = render; ctl.reload = () => load();
  ctl.afterSave = async () => { Object.assign(opt, await api("/synopsis/options")); updateDatalists(opt); };
  bindCards($("#groups"), ctl);
  bindExcerpts($("#groups"));
  bindLayout(ui, $("#groups"), () => setUrl(url()));
  $("#show-hidden").onchange = e => { ui.showHidden = e.target.checked; setUrl(url()); render(); };
  const addDiagram = files => itemDialog(ms, opt, added => load(added.id), { files, locus: f.locus.length === 1 ? f.locus[0] : "" });
  $("#add-item").onclick = () => addDiagram([]);
  $("#page-links").onclick = () => pageLinksDialog(ms, result => { toast(\`\${result.changed} Seitenlink(s) gespeichert\`); load(); });
  // Paste or drop an image anywhere on this page: the form opens with it (the handlers check that this page is still shown)
  if (synopsisManuscript.onPaste) document.removeEventListener("paste", synopsisManuscript.onPaste);
  synopsisManuscript.onPaste = e => {
    if (parseHash().arg !== "manuscript" || $("#dialog").open) return;
    const files = imagesIn(e.clipboardData);
    if (files.length) { e.preventDefault(); addDiagram(files); }
  };
  document.addEventListener("paste", synopsisManuscript.onPaste);
  const filesDragged = e => [...(e.dataTransfer?.types || [])].includes("Files");
  view.ondragover = e => { if (parseHash().arg === "manuscript" && filesDragged(e)) e.preventDefault(); };
  view.ondrop = e => {
    if (parseHash().arg !== "manuscript" || $("#dialog").open) return;
    const files = imagesIn(e.dataTransfer);
    if (files.length) { e.preventDefault(); addDiagram(files); }
  };
  await load();
  trackStickyHeights();
}

/* ---- synopsis: diagrams of several manuscripts side by side */
const romanOrder = s => ({ I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6 }[s] ?? (s ? 50 : 100));   // empty value sorts last
const minCentury = it => it.centuries.length ? Math.min(...it.centuries) : 99;

function sortItems(items, mode) {
  const tail = (a, b) => a.siglum.localeCompare(b.siglum) || (a.folio_sort ?? 1e9) - (b.folio_sort ?? 1e9) || a.layout_place.localeCompare(b.layout_place) || a.id - b.id;
  const byManuscript = (a, b) => minCentury(a) - minCentury(b) || tail(a, b);
  const absentLast = (a, b) => (a.status === "absent") - (b.status === "absent");
  if (mode === "manuscript") return [...items].sort((a, b) => absentLast(a, b) || byManuscript(a, b));
  return [...items].sort((a, b) => absentLast(a, b) || romanOrder(a.schema_value) - romanOrder(b.schema_value) || a.schema_value.localeCompare(b.schema_value)
    || a.schema_uncertain - b.schema_uncertain || (a.level_value || "~").localeCompare(b.level_value || "~") || byManuscript(a, b));
}

async function synopsisView(params) {
  const opt = await api("/synopsis/options");
  const f = readFilters(params, SYN_FILTERS);
  f.q = params.get("q") || "";
  const ui = { order: params.get("order") || "schema", ...readLayout(params, 160) };
  const cardOptions = { siglum: true };
  const ctl = { data: { groups: [] }, cardOptions, loci: opt.loci, opt };

  view.innerHTML = \`<div class="syn-head">
      <div class="syn-head-row"><h1>Synopsen-Ansicht</h1><div class="filters" id="fbar"></div></div>
      <div class="active-filters" id="active"></div>
      <div class="syn-head-row syn-head-tools">
        \${layoutHtml()}
        <details class="more-filters"\${MORE_PICKS.some(k => f[k].length) || f.q ? " open" : ""}><summary>Weitere Filter, Suche, Reihenfolge</summary>
          <div class="more-body"><div class="filters" id="fbar2"></div>
            <input id="q" placeholder="Suche in Kommentar, Hand, Sigle, Folio" value="\${esc(f.q)}" size="28">
            <label>Reihenfolge innerhalb einer Stelle <select id="order"><option value="schema">nach Schema, Ebene, Handschrift</option><option value="manuscript">nach Handschrift (Jahrhundert)</option></select></label>
            <button class="link" id="resort" title="Geänderte Karten behalten ihren Platz, bis neu sortiert wird">jetzt neu sortieren</button></div></details>
        <span class="muted small" id="count"></span><span class="grow"></span>
        <select id="views" title="Gespeicherte Ansichten"></select><button id="view-save" title="Die aktuellen Filter und das Layout unter einem Namen speichern">Ansicht speichern</button><button id="view-del" class="link danger" hidden>löschen</button>
        <button data-print title="Diese Synopse drucken oder als PDF sichern (ohne Menüs und Knöpfe; alle Bilder werden vorher geladen)">Drucken</button>
      </div>
    </div>
    \${classDatalists(opt)}
    <div id="groups"></div>\`;
  $("#order").value = ui.order;
  let saved = await api("/synopsis/views");
  const drawViews = selectedId => {
    $("#views").innerHTML = \`<option value="">Gespeicherte Ansichten …</option>\` + saved.map(v => \`<option value="\${v.id}" \${String(v.id) === String(selectedId) ? "selected" : ""}>\${esc(v.name)}</option>\`).join("");
    $("#view-del").hidden = !selectedId;
  };
  drawViews();
  $("#views").onchange = e => { const v = saved.find(x => String(x.id) === e.target.value); if (v) location.hash = \`#/synopsis/view\${v.query ? "?" + v.query : ""}\`; else drawViews(); };
  $("#view-save").onclick = async () => {
    const name = prompt("Name für diese Ansicht:"); if (!name || !name.trim()) return;
    saved = await api("/synopsis/views", { method: "PUT", body: { name, query: location.hash.split("?")[1] || "" } });
    drawViews(saved.find(v => v.name.toLowerCase() === name.trim().toLowerCase())?.id); toast(\`Ansicht „\${name.trim()}“ gespeichert\`);
  };
  $("#view-del").onclick = async () => {
    const id = $("#views").value; if (!id || !confirm("Diese gespeicherte Ansicht löschen? (Die Diagramme bleiben.)")) return;
    saved = await api(\`/synopsis/views/\${id}\`, { method: "DELETE" }); drawViews();
  };
  $("#views").addEventListener("change", () => { $("#view-del").hidden = !$("#views").value; });

  const buildLists = () => ({
    locus: ["Diagrammstelle", opt.loci.map(l => ({ value: l.code, label: l.chapter ? \`\${l.code} · Kap. \${l.chapter}\` : l.code, count: l.item_count }))],
    siglum: ["Handschrift (Sigle)", opt.manuscripts.map(m => ({ value: m.siglum, label: m.siglum, count: m.item_count }))],
    century: ["Jahrhundert", opt.centuries.map(c => ({ value: c, label: \`\${c}. Jh.\` }))],
    origin: ["Herkunftsort", opt.origins.map(o => ({ value: o, label: o.length > 60 ? o.slice(0, 58) + "…" : o }))],
    schema: ["Schema", [...opt.schemas.map(v => ({ value: v, label: v })), { value: SYN_NONE, label: "(keines)" }]],
    level: ["Differenzierungsebene", [...opt.levels.map(v => ({ value: v, label: v })), { value: SYN_NONE, label: "(keine)" }]],
    hand: ["Hand", [...opt.hands.map(v => ({ value: v, label: v })), { value: SYN_NONE, label: "(keine)" }]],
    tag: ["Tag", opt.tags.map(t => ({ value: String(t.id), label: \`\${opt.tag_categories[t.category]}: \${t.name}\`, count: t.count }))],
    source: ["Bildquelle", [{ value: "library", label: "Bibliotheksbild" }, { value: "private-photo", label: "privates Foto" }, { value: SYN_NONE, label: "(nicht angegeben)" }]],
  });
  let optionLists = buildLists();
  ctl.afterSave = async () => { Object.assign(opt, await api("/synopsis/options")); optionLists = buildLists(); updateDatalists(opt); drawBar(); };
  const drawBar = () => {
    const picks = keys => keys.map(k => pickHtml(k, optionLists[k][0], optionLists[k][1], f[k].map(String))).join("");
    $("#fbar").innerHTML = picks(MAIN_PICKS) + (SYN_FILTERS.some(k => f[k].length) || f.q ? '<button class="link" id="clear-all">alle zurücksetzen</button>' : "");
    $("#fbar2").innerHTML = picks(MORE_PICKS);
    const c = $("#clear-all"); if (c) c.onclick = () => { SYN_FILTERS.forEach(k => f[k] = []); f.q = ""; $("#q").value = ""; sync(true); };
    // every active filter as a chip that removes it
    $("#active").innerHTML = SYN_FILTERS.flatMap(k => f[k].map(v => {
      const label = (optionLists[k][1].find(o => String(o.value) === String(v)) || { label: v }).label;
      return \`<button class="chip filter on" data-rm="\${esc(k)}" data-v="\${esc(v)}" title="Filter entfernen">\${esc(optionLists[k][0])}: \${esc(label)} ×</button>\`;
    })).join("");
  };
  const retitle = () => pageTitle(["Synopse", [...f.locus, ...f.siglum].slice(0, 4).join(", ") + (f.locus.length + f.siglum.length > 4 ? " …" : ""), f.q ? \`„\${f.q}“\` : ""].filter(Boolean).join(" "));
  const sync = reload => {
    setUrl(synHash("view", f, { order: ui.order !== "schema" ? ui.order : "", ...layoutParams(ui, 220) }));
    retitle();
    drawBar(); if (reload) load(); else render();
  };
retitle();
  bindPicks($("#fbar"), f, () => sync(true));
  bindPicks($("#fbar2"), f, () => sync(true));
  $("#active").onclick = e => {
    const b = e.target.closest("[data-rm]"); if (!b) return;
    f[b.dataset.rm] = f[b.dataset.rm].filter(v => String(v) !== b.dataset.v); sync(true);
  };
  $("#q").oninput = e => { f.q = e.target.value; clearTimeout(synopsisView.t); synopsisView.t = setTimeout(() => sync(true), 250); };
  $("#order").onchange = e => { ui.order = e.target.value; sync(false); };
  bindLayout(ui, $("#groups"), () => sync(false));
  $("#resort").onclick = () => render();

  async function load() {
    const p = new URLSearchParams(); SYN_FILTERS.forEach(k => f[k].forEach(v => p.append(k, v))); if (f.q) p.set("q", f.q);
    ctl.data = await api("/synopsis/items?" + p.toString());
    render();
  }
  function render() {
    const data = ctl.data;
    $("#count").textContent = data.total ? \`\${data.shown} von \${data.total} Diagrammen\` : "";
    $("#groups").innerHTML = data.groups.map(g => {
      const items = sortItems(g.items, ui.order);
      // Blocks of one schema and level, one below the other inside a locus.
      let body = "", last = null;
      for (const it of items) {
        if (ui.order === "schema") {
          const absent = it.status === "absent";
          const key = absent ? "absent" : it.schema_value ? \`\${it.schema_value}|\${it.schema_uncertain}|\${it.level_value}\` : \`|0|\${it.level_value}\`;   // no schema: one group, however it is flagged
          if (key !== last) {
            last = key; if (body) body += "</div></div>";
            const label = absent ? "Kein Diagramm (geprüft)" : it.schema_value ? \`Schema \${esc(it.schema_value)}\${it.schema_uncertain ? "?" : ""}\` : "Schema nicht zugeordnet";
            const level = !absent && it.level_value ? \` · Ebene \${esc(it.level_value)}\${it.level_uncertain ? "?" : ""}\` : "";
            const attrs = absent || !g.locus ? "" : \` data-drop data-group="\${esc(g.locus.code)}" data-schema="\${esc(it.schema_value)}" data-schema-u="\${it.schema_value && it.schema_uncertain ? 1 : 0}" data-level="\${esc(it.level_value)}" data-level-u="\${it.level_uncertain ? 1 : 0}"\`;
            body += \`<div class="syn-block"\${attrs}><h3 class="syn-sub">\${label}\${level}</h3><div class="syn-row">\`;
          }
        } else if (body === "") body = '<div class="syn-block"><div class="syn-row">';
        body += synCard(it, { ...cardOptions, group: g.locus?.code, locus: g.locus, drag: ui.order === "schema" && !!g.locus && it.status !== "absent" });
      }
      if (body) body += "</div></div>";
      const l = g.locus;
      if (ui.order === "schema" && l && items.length) body += \`<div class="syn-block syn-newblock" data-newschema data-group="\${esc(l.code)}"><h3 class="syn-sub">Neue Schema-Gruppe</h3><div class="syn-drop">Karte hierher ziehen</div></div>\`;
      // "Not checked" is only meaningful when no filter on the diagrams themselves narrows the list.
      const coverage = !f.schema.length && !f.level.length && !f.source.length && !f.q;
      const absent = items.filter(i => i.status === "absent").length, missing = coverage ? g.missing : [];
      return \`<details class="syn-group" open><summary><strong>\${l ? esc(l.code) : "(no locus)"}</strong>
        <span class="muted">\${l ? esc(locusLine(l)) : ""}</span> <span class="chip">\${items.length - absent}</span>
        \${absent ? \`<span class="chip auto" title="Checked: no diagram in these manuscripts">\${absent} absent</span>\` : ""}
        \${missing.length ? \`<span class="chip" title="Zu diesen Handschriften gibt es an dieser Stelle keinen Eintrag">\${missing.length} nicht geprüft</span>\` : ""}</summary>
        \${excerptHtml(l)}
        \${l && l.comment ? \`<p class="small muted">\${esc(l.comment)}</p>\` : ""}
        \${missing.length ? \`<p class="small muted">Nicht geprüft (kein Eintrag): \${missing.map(esc).join(", ")}</p>\` : ""}<div class="syn-body">\${body}</div></details>\`;
    }).join("") || '<p class="muted">Kein Diagramm passt zu diesen Filtern.</p>';
  }
  ctl.redraw = render; ctl.reload = load;
  bindCards($("#groups"), ctl);
  bindExcerpts($("#groups"));
  bindDnd($("#groups"), ctl, () => render());
  drawBar(); await load(); trackStickyHeights();
}

/* ---- Verlauf: the changes of the classification, with undo */
async function synopsisHistory() {
  useAttributes(await api("/synopsis/attributes"));
  const draw = async () => {
    const changes = await api("/synopsis/changes?limit=400");
    const batches = [];
    for (const c of changes) {
      let b = batches[batches.length - 1];
      if (!b || b.batch !== c.batch) batches.push(b = { batch: c.batch, at: c.at, rows: [] });
      b.rows.push(c);
    }
    view.innerHTML = \`<h1>Verlauf</h1>
      <p class="muted small">Jede Änderung an Schema, Differenzierungsebene, Hand, Kommentar, Apparat, Status, Platz, Bildquelle, Link und Tags wird mit altem und neuem Wert festgehalten. „Rückgängig“ stellt den alten Wert wieder her, sofern das Feld seither nicht erneut geändert wurde. Ziehen in eine Schema-Gruppe oder eine Mehrfachbearbeitung zählt als ein Schritt.</p>
      \${batches.length ? \`<table class="list"><thead><tr><th>Zeit</th><th>Änderung</th><th></th></tr></thead><tbody>\${batches.map(b => {
        const open = b.rows.filter(r => !r.undone);
        const items = new Set(b.rows.map(r => r.item_id)).size;
        const lines = b.rows.slice(0, 6).map(r => \`<div class="\${r.undone ? "muted" : ""}"><a href="#/synopsis/item?id=\${r.item_id}">\${esc(r.siglum)}, \${esc(r.folio)}</a> · \${esc(fieldLabel(r.field))}: \${historyValue(r.field, r.old)} → \${historyValue(r.field, r.new)}\${r.undone ? " (rückgängig gemacht)" : ""}</div>\`).join("");
        return \`<tr><td class="small">\${esc(b.at)}</td><td>\${lines}\${b.rows.length > 6 ? \`<div class="muted small">… und \${b.rows.length - 6} weitere Änderungen an \${items} Diagrammen</div>\` : ""}</td>
          <td>\${open.length ? \`<button data-undo="\${b.batch}">rückgängig</button>\` : '<span class="muted small">erledigt</span>'}</td></tr>\`;
      }).join("")}</tbody></table>\` : '<p class="muted">Noch keine Änderungen festgehalten.</p>'}\`;
    view.querySelectorAll("[data-undo]").forEach(btn => btn.onclick = guard(async () => {
      const ids = batches.find(b => b.batch === btn.dataset.undo).rows.filter(r => !r.undone).map(r => r.id);
      const r = await api("/synopsis/changes/revert", { method: "POST", body: { ids } });
      if (r.skipped.length) toast(\`\${r.done.length} Änderung(en) rückgängig gemacht, \${r.skipped.length} übersprungen (das Feld wurde seither erneut geändert).\`);
      draw();
    }));
  };
  await draw();
}

/* ---- Statistik: how often each schema occurs, by century, origin or manuscript */
async function synopsisStats() {
  const [opt, all] = await Promise.all([api("/synopsis/options"), api("/synopsis/items")]);
  const state = { by: "century", locus: "" };
  view.innerHTML = \`<h1>Statistik der Schemata</h1>
    <p class="muted small">Wie oft jedes Schema vorkommt, nach Jahrhundert, Herkunftsort oder Handschrift. Ein Klick auf eine Zahl öffnet die Diagramme in der Synopse. Gezählt werden Diagramme, nicht Handschriften.</p>
    <div class="filters"><label>Gruppieren nach <select id="st-by"><option value="century">Jahrhundert</option><option value="origin">Herkunftsort</option><option value="siglum">Handschrift</option></select></label>
      <label>Diagrammstelle <select id="st-locus"><option value="">alle Stellen</option>\${opt.loci.map(l => \`<option value="\${esc(l.code)}">\${esc(l.code)}\${l.chapter ? " · Kap. " + l.chapter : ""}</option>\`).join("")}</select></label></div>
    <div class="ed-wrap"><table class="list stats" id="st"></table></div>\`;
  const keyOf = (it, by) => by === "century" ? (it.centuries.length ? String(Math.min(...it.centuries)) : "") : by === "origin" ? (it.provenance || "") : it.siglum;
  const draw = () => {
    const items = all.groups.filter(g => g.locus && (!state.locus || g.locus.code === state.locus)).flatMap(g => g.items.map(i => ({ ...i, _locus: g.locus.code })));
    const col = it => it.status === "absent" ? "∅" : it.schema_value || "–";
    const cols = [...new Set(items.map(col))].sort((a, b) => romanOrder(a) - romanOrder(b) || a.localeCompare(b));
    const rows = new Map();
    for (const it of items) { const k = keyOf(it, state.by); if (!rows.has(k)) rows.set(k, {}); const r = rows.get(k), c = col(it); r[c] = (r[c] || 0) + 1; }
    const order = [...rows.keys()].sort((a, b) => state.by === "century" ? (+a || 99) - (+b || 99) : a.localeCompare(b));
    const max = Math.max(1, ...[...rows.values()].flatMap(r => Object.values(r)));
    const label = k => state.by === "century" ? (k ? \`\${k}. Jh.\` : "ohne Datierung") : k || "ohne Angabe";
    const link = (k, c, n) => {
      const f = { locus: state.locus ? [state.locus] : [], [state.by]: k ? [k] : [], schema: c === "∅" ? [] : [c === "–" ? SYN_NONE : c] };
      return n ? \`<a href="\${synHash("view", f)}" style="background: rgba(0, 0, 0, \${0.05 + 0.5 * n / max}); color: \${n / max > 0.6 ? "#fff" : "#000"}">\${n}</a>\` : "";
    };
    $("#st").innerHTML = \`<thead><tr><th>\${state.by === "century" ? "Jahrhundert" : state.by === "origin" ? "Herkunftsort" : "Handschrift"}</th>\${cols.map(c => \`<th>\${c === "∅" ? "kein Diagramm" : c === "–" ? "ohne Schema" : "Schema " + esc(c)}</th>\`).join("")}<th>Summe</th></tr></thead>
      <tbody>\${order.map(k => { const r = rows.get(k); return \`<tr><th>\${esc(label(k))}</th>\${cols.map(c => \`<td class="stat-n">\${link(k, c, r[c] || 0)}</td>\`).join("")}<td class="stat-n">\${Object.values(r).reduce((a, b) => a + b, 0)}</td></tr>\`; }).join("")}</tbody>\`;
  };
  $("#st-by").onchange = e => { state.by = e.target.value; draw(); };
  $("#st-locus").onchange = e => { state.locus = e.target.value; draw(); };
  draw();
}

/* ---- tags: the vocabulary of the three categories */
async function synopsisTags() {
  const data = await api("/synopsis/tags");
  const draw = () => {
    view.innerHTML = \`<h1>Tags</h1>
      <p class="muted small">Tags werden in den Details eines Diagramms vergeben (Kasten „Tags“) oder hier angelegt, damit sie zur Auswahl stehen. Hier sieht man, wie oft jeder vorkommt, kann ihn umbenennen (überall zugleich) oder löschen (von jedem Diagramm). Ein Klick auf die Zahl zeigt die Diagramme. Eigene Kategorien lassen sich hinzufügen, umbenennen und löschen.</p>
      <form id="cat-form" class="row"><input id="cat-name" placeholder="Neue Kategorie, z. B. Tinte oder Ductus" size="34"><button class="primary">Kategorie hinzufügen</button></form>
      <div class="tags-grid">\${Object.entries(data.categories).map(([cat, name]) => {
        const tags = data.tags.filter(t => t.category === cat);
        return \`<section class="card"><div class="row"><h2 style="margin:0">\${esc(name)}</h2><span class="grow"></span><button class="link" data-cat-rename="\${esc(cat)}">Kategorie umbenennen</button><button class="link danger" data-cat-delete="\${esc(cat)}">Kategorie löschen</button></div>
          <form class="row tag-add" data-cat="\${esc(cat)}"><input name="name" placeholder="Neuer Tag in dieser Kategorie" size="30"><button>Tag hinzufügen</button></form>
          \${tags.length ? \`<table class="list"><tbody>\${tags.map(t => \`<tr><td>\${esc(t.name)}</td>
          <td><a href="\${synHash("view", { tag: [String(t.id)] })}">\${t.count}</a></td>
          <td><button class="link" data-rename="\${t.id}">umbenennen</button> <button class="link danger" data-delete="\${t.id}">löschen</button></td></tr>\`).join("")}</tbody></table>\` : '<p class="muted small">noch keine Tags</p>'}</section>\`;
      }).join("")}</div>\`;
  };
  const bind = () => {
    $("#cat-form").onsubmit = guard(async e => {
      e.preventDefault();
      const name = $("#cat-name").value.trim(); if (!name) return;
      Object.assign(data, await api("/synopsis/tags/categories", { method: "POST", body: { name } })); draw(); bind();
    });
    view.querySelector(".tags-grid").onsubmit = guard(async e => {
      e.preventDefault();
      const name = e.target.elements.name.value.trim(); if (!name) return;
      Object.assign(data, await api("/synopsis/tags", { method: "POST", body: { category: e.target.dataset.cat, name } })); draw(); bind();
    });
    view.querySelector(".tags-grid").onclick = guard(async e => {
      const rename = e.target.dataset.rename, del = e.target.dataset.delete, catRename = e.target.dataset.catRename, catDelete = e.target.dataset.catDelete;
      if (catRename) {
        const name = prompt(\`Neuer Name für die Kategorie „\${data.categories[catRename]}“:\`, data.categories[catRename]);
        if (name === null || !name.trim() || name.trim() === data.categories[catRename]) return;
        Object.assign(data, await api(\`/synopsis/tags/categories/\${encodeURIComponent(catRename)}\`, { method: "PATCH", body: { name } })); draw(); bind();
      } else if (catDelete) {
        const n = data.tags.filter(t => t.category === catDelete).length;
        if (!confirm(\`Die Kategorie „\${data.categories[catDelete]}“\${n ? \` mit ihren \${n} Tags von allen Diagrammen\` : ""} löschen? Das kann nicht rückgängig gemacht werden.\`)) return;
        Object.assign(data, await api(\`/synopsis/tags/categories/\${encodeURIComponent(catDelete)}\`, { method: "DELETE" })); draw(); bind();
      } else if (rename) {
        const tag = data.tags.find(t => t.id === +rename), name = prompt(\`Neuer Name für den Tag „\${tag.name}“:\`, tag.name);
        if (name === null || !name.trim() || name.trim() === tag.name) return;
        await api(\`/synopsis/tags/\${rename}\`, { method: "PATCH", body: { name } });
        Object.assign(data, await api("/synopsis/tags")); draw(); bind();
      } else if (del) {
        const tag = data.tags.find(t => t.id === +del);
        if (!confirm(\`Den Tag „\${tag.name}“\${tag.count ? \` von seinen \${tag.count} Diagramm(en)\` : ""} löschen? Das kann nicht rückgängig gemacht werden.\`)) return;
        await api(\`/synopsis/tags/\${del}\`, { method: "DELETE" });
        Object.assign(data, await api("/synopsis/tags")); draw(); bind();
      }
    });
  };
  draw(); bind();
}

/* ---- one diagram on a page of its own (to keep next to the library's viewer in a second window) */
async function synopsisItemPage(params) {
  const id = +params.get("id");
  const [it, opt] = await Promise.all([api(\`/synopsis/items/\${id}\`), api("/synopsis/options")]);
  const ctl = { data: { groups: [{ locus: null, items: [it] }] }, loci: opt.loci, opt, cardOptions: {} };
  ctl.afterSave = async () => { Object.assign(opt, await api("/synopsis/options")); updateDatalists(opt); };
  view.innerHTML = \`<div class="row"><a href="#/synopsis/manuscript?id=\${it.manuscript_id}">← \${esc(it.siglum)}</a><span class="grow"></span><span class="saved small" hidden>gespeichert</span></div>
    <h1>\${esc(it.siglum)} · \${esc(it.folio) || "–"}</h1>\${classDatalists(opt)}\${itemDetailHtml(it, ctl)}\`;
  bindItemDetail(view, it, ctl);
}

/* ---- overview: manuscripts (rows) by loci (columns) */
async function synopsisOverview(params) {
  const f = readFilters(params, OV_FILTERS);
  const [opt, all] = await Promise.all([api("/synopsis/options"), api("/synopsis/items")]);
  const cells = new Map();   // "manuscript id|locus code" -> items
  for (const g of all.groups) if (g.locus) for (const it of g.items) {
    const key = \`\${it.manuscript_id}|\${g.locus.code}\`;
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push(it);
  }
  const lists = {
    locus: ["Diagrammstelle", opt.loci.map(l => ({ value: l.code, label: l.code, count: l.item_count }))],
    siglum: ["Handschrift (Sigle)", opt.manuscripts.map(m => ({ value: m.siglum, label: m.siglum, count: m.item_count }))],
    century: ["Jahrhundert", opt.centuries.map(c => ({ value: c, label: \`\${c}. Jh.\` }))],
    origin: ["Herkunftsort", opt.origins.map(o => ({ value: o, label: o.length > 60 ? o.slice(0, 58) + "…" : o }))],
  };
  const classOf = it => it.schema_value && romanOrder(it.schema_value) < 50 ? "s-" + romanOrder(it.schema_value) : it.schema_value ? "s-x" : "s-none";
  const chip = it => {
    if (it.status === "absent") return '<span class="ov-chip absent" title="Kein Diagramm in dieser Handschrift (geprüft)">∅</span>';
    const text = \`\${it.schema_value || "–"}\${it.schema_uncertain ? "?" : ""}\${it.level_value ? " " + it.level_value + (it.level_uncertain ? "?" : "") : ""}\${it.status === "erased-layer" ? "*" : ""}\`;
    const title = \`\${it.folio}: Schema \${it.schema_value || "nicht zugeordnet"}\${it.schema_uncertain ? " (unsicher)" : ""}\${it.level_value ? ", Ebene " + it.level_value : ""}\${it.status === "erased-layer" ? ", getilgte Schicht" : ""}\`;
    return \`<span class="ov-chip \${classOf(it)}" title="\${esc(title)}">\${esc(text)}</span>\`;
  };
  view.innerHTML = \`<h1>Überblick über die Schemata</h1>
    <p class="muted small">Eine Zeile je Handschrift, eine Spalte je Diagrammstelle. Eine Zelle zeigt Schema (und Ebene) jedes Diagramms; ein Klick auf die Zelle öffnet es in der Synopse.</p>
    <div class="filters" id="fbar"></div>
    <div class="ov-legend small">\${[1, 2, 3, 4, 5].map(n => \`<span class="ov-chip s-\${n}">\${["I", "II", "III", "IV", "V"][n - 1]}</span>\`).join(" ")}
      <span class="ov-chip s-none">–</span> Schema nicht zugeordnet · <span class="ov-chip absent">∅</span> kein Diagramm (geprüft) · <span class="ov-chip s-1">I a*</span> getilgte Schicht ·
      <span class="ov-chip s-1">I?</span> unsicher · <span class="ov-blank"></span> nicht geprüft (kein Datensatz)</div>
    <div class="ed-wrap"><table class="ov" id="ov"></table></div>\`;
  const draw = () => {
    const columns = opt.loci.filter(l => !f.locus.length || f.locus.includes(l.code));
    const rows = opt.manuscripts.filter(m => (!f.siglum.length || f.siglum.includes(m.siglum))
      && (!f.century.length || m.centuries.some(c => f.century.includes(String(c)))) && (!f.origin.length || f.origin.includes(m.origin)))
      .sort((a, b) => (a.centuries.length ? Math.min(...a.centuries) : 99) - (b.centuries.length ? Math.min(...b.centuries) : 99) || a.siglum.localeCompare(b.siglum));
    const tally = columns.map(l => {
      const t = {}; let absent = 0, unchecked = 0;
      for (const m of rows) {
        const items = cells.get(\`\${m.id}|\${l.code}\`);
        if (!items) { unchecked++; continue; }
        for (const it of items) { if (it.status === "absent") absent++; else { const k = it.schema_value || "–"; t[k] = (t[k] || 0) + 1; } }
      }
      return { t, absent, unchecked };
    });
    $("#ov").innerHTML = \`<thead><tr><th class="ov-ms">Handschrift</th>\${columns.map(l => \`<th><a href="\${synHash("view", { locus: [l.code] })}">\${esc(l.code)}</a><br><small class="muted">\${l.chapter ? "Kap. " + l.chapter : ""}</small></th>\`).join("")}</tr></thead>
      <tbody>\${rows.map(m => \`<tr><th class="ov-ms"><a href="#/synopsis/manuscript?id=\${m.id}">\${esc(m.siglum)}</a><br><small class="muted">\${esc(m.centuries.join(", "))}. Jh.</small></th>
        \${columns.map(l => { const items = cells.get(\`\${m.id}|\${l.code}\`);
          return items ? \`<td><a class="ov-cell" href="\${synHash("view", { locus: [l.code], siglum: [m.siglum] })}">\${items.map(chip).join("")}</a></td>\` : '<td class="unchecked"></td>'; }).join("")}</tr>\`).join("")}</tbody>
      <tfoot><tr><th class="ov-ms">Schemata in den angezeigten Zeilen</th>\${tally.map(x => \`<td class="small">\${Object.entries(x.t).sort(([a], [b]) => romanOrder(a) - romanOrder(b)).map(([k, n]) => \`\${esc(k)}: \${n}\`).join("<br>")}
        \${x.absent ? \`<br>∅: \${x.absent}\` : ""}\${x.unchecked ? \`<br><span class="muted">nicht geprüft: \${x.unchecked}</span>\` : ""}</td>\`).join("")}</tr></tfoot>\`;
  };
  const drawBar = () => {
    $("#fbar").innerHTML = OV_FILTERS.map(k => pickHtml(k, lists[k][0], lists[k][1], f[k].map(String))).join("") +
      (OV_FILTERS.some(k => f[k].length) ? '<button class="link" id="clear-all">alle Filter zurücksetzen</button>' : "");
    const c = $("#clear-all"); if (c) c.onclick = () => { OV_FILTERS.forEach(k => f[k] = []); sync(); };
  };
  const sync = () => { setUrl(synHash("overview", f, {}, OV_FILTERS)); drawBar(); draw(); };
  bindPicks($("#fbar"), f, sync);
  drawBar(); draw();
}
`,_=`"use strict";
/* Diagram synopsis front end, part 5 of 5: the settings page. */

/* ------------------------------------------------------------------ settings: the attributes of manuscripts and diagrams
   Rename, hide and order the fields; suggested values for text fields; fields of her own (synopsis/attributes.py). Every change is
   saved at once. */
async function synopsisSettings() {
  const ENT = { manuscript: "Handschriften", item: "Diagramme" };
  const draw = async () => {
    useAttributes(await api("/synopsis/attributes"));
    const section = entity => {
      const list = attrsFor(entity);
      return \`<div class="card settings-card"><h2>\${ENT[entity]}</h2>
        <table class="list settings"><thead><tr><th></th><th>Name</th><th>Art</th><th title="Für Auswahlfelder die möglichen Werte, für Textfelder Vorschläge beim Eintippen; durch Komma getrennt">Werte</th><th>sichtbar</th><th></th></tr></thead><tbody>
        \${list.map((a, i) => \`<tr data-id="\${a.id}" class="\${a.hidden ? "muted" : ""}">
          <td class="nowrap"><button class="link" data-move="-1" \${i ? "" : "disabled"} title="nach oben">▲</button><button class="link" data-move="1" \${i < list.length - 1 ? "" : "disabled"} title="nach unten">▼</button></td>
          <td><input data-set="label" value="\${esc(a.label)}" size="22"></td>
          <td>\${a.builtin ? \`<small title="Feld des Programms: umbenennen, ausblenden und verschieben, aber nicht löschen">\${KIND_LABELS[a.kind]} <span class="muted">· eingebaut</span></small>\` : \`<select data-set="kind">\${Object.entries(KIND_LABELS).map(([k, l]) => \`<option value="\${k}" \${k === a.kind ? "selected" : ""}>\${l}</option>\`).join("")}</select>\`}</td>
          <td>\${(entity === "item" && ["status", "image_source"].includes(a.key)) ? '<small class="muted">vom Programm festgelegt</small>'
            : (a.builtin && a.kind !== "text") || (!a.builtin && !["text", "choice"].includes(a.kind)) ? "" : \`<input data-set="choices" value="\${esc(a.choices.join(", "))}" size="24" placeholder="\${a.kind === "choice" ? "Wert 1, Wert 2, …" : "Vorschläge (optional)"}">\`}</td>
          <td><input type="checkbox" data-set="hidden" \${a.hidden ? "" : "checked"}></td>
          <td>\${a.builtin ? "" : '<button class="link danger" data-del title="Feld mit allen eingetragenen Werten löschen">löschen</button>'}</td></tr>\`).join("")}
        </tbody></table>
        <form class="row settings-add" data-entity="\${entity}"><strong>Neues Feld:</strong> <input name="label" placeholder="Name" required size="18">
          <select name="kind">\${Object.entries(KIND_LABELS).map(([k, l]) => \`<option value="\${k}">\${l}</option>\`).join("")}</select>
          <input name="choices" placeholder="Werte, durch Komma getrennt (für Auswahl)" size="30"><button class="primary">hinzufügen</button></form></div>\`;
    };
    view.innerHTML = \`<h1>Einstellungen</h1>
      <p class="muted small">Die Felder von Handschriften und Diagrammen: umbenennen, ausblenden (Häkchen „sichtbar“), mit ▲▼ ordnen, eigene Felder hinzufügen. Die Reihenfolge gilt für die Formulare, die Detailansicht und die Tabelle der Handschriften; eigene Felder erscheinen auch auf den Karten. Jede Änderung wird sofort gespeichert.</p>
      <div class="settings-grid" id="settings">\${section("manuscript")}\${section("item")}</div>\`;
    const box = $("#settings");
    box.onchange = changed; box.onclick = clicked; box.onsubmit = submitted;   // on the box, not on the page: other pages keep theirs
  };
  const patch = async (id, body) => { try { await api(\`/synopsis/attributes/\${id}\`, { method: "PATCH", body }); } catch (e) { notify(e.message); } await draw(); };
  const list = v => v.split(",").map(x => x.trim()).filter(Boolean);
  const changed = async e => {
    const tr = e.target.closest("tr[data-id]"), key = e.target.dataset.set; if (!tr || !key) return;
    const value = key === "hidden" ? !e.target.checked : key === "choices" ? list(e.target.value) : e.target.value;
    await patch(+tr.dataset.id, { [key]: value });
  };
  const clicked = async e => {
    const tr = e.target.closest("tr[data-id]");
    if (tr && e.target.dataset.move) {
      const a = ATTRIBUTES.find(x => x.id === +tr.dataset.id), list = attrsFor(a.entity), at = list.indexOf(a), to = at + +e.target.dataset.move;
      [list[at], list[to]] = [list[to], list[at]];
      for (const [position, x] of list.entries()) if (x.position !== position) await api(\`/synopsis/attributes/\${x.id}\`, { method: "PATCH", body: { position } });
      await draw();
    } else if (tr && e.target.hasAttribute("data-del")) {
      const a = ATTRIBUTES.find(x => x.id === +tr.dataset.id);
      if (!confirm(\`Das Feld „\${a.label}“ mit allen eingetragenen Werten löschen?\`)) return;
      try { await api(\`/synopsis/attributes/\${a.id}\`, { method: "DELETE" }); } catch (err) { notify(err.message); }
      await draw();
    }
  };
  const submitted = async e => {
    const form = e.target.closest(".settings-add"); if (!form) return;
    e.preventDefault();
    const f = Object.fromEntries(new FormData(form));
    try { await api("/synopsis/attributes", { method: "POST", body: { entity: form.dataset.entity, label: f.label, kind: f.kind, choices: list(f.choices || "") } }); }
    catch (err) { notify(err.message); return; }
    await draw();
  };
  await draw();
}

`,v=`/* Sorting and filtering of every table of the front end (state 2026-12-07).
   What it does: a click on a column heading sorts the table by that column (click again: descending, a third time: the original order);
   a table of ten rows or more gets a filter field above it ("in: all columns" or one column) and a count. Numbers sort as numbers
   ("9" before "10"), Roman numerals and empty cells come last. The pages draw their tables with innerHTML again and again; this script
   notices a table with a new heading (MutationObserver) and sets sort and filter up again, so the choice survives a redraw.
   Which tables: table.list, table.ov, table.stats. Not table.settings and table.ed (their order is part of the content).
   Opt out of the filter field: data-nofilter on the table, or an id listed in NO_FILTER (the manuscript table has its own filter).
   Opt out of sorting: data-nosort. A cell may carry data-sort="…" to sort by a value that differs from its text. */
(() => {
  "use strict";
  const NO_FILTER = new Set(["mtable", "st"]);
  const MIN_ROWS_FOR_FILTER = 10;
  const collator = new Intl.Collator("de", { numeric: true, sensitivity: "base" });
  const state = new WeakMap();   // table -> { thead, sort: { col, dir } | null, text, col, order: Map(row -> index) }

  const cellValue = cell => (cell?.dataset.sort ?? cell?.textContent ?? "").replace(/\\s+/g, " ").trim();
  const isEmpty = v => v === "" || v === "–" || v === "-";

  function compare(a, b, dir) {
    if (isEmpty(a) && isEmpty(b)) return 0;
    if (isEmpty(a)) return 1;      // empty cells stay at the end in both directions
    if (isEmpty(b)) return -1;
    return dir * collator.compare(a, b);
  }

  const dataRows = table => [...table.tBodies].flatMap(body => [...body.rows]);
  const headings = table => table.tHead ? [...table.tHead.rows[table.tHead.rows.length - 1].cells] : [];

  function apply(table) {
    const st = state.get(table); if (!st) return;
    const rows = dataRows(table), heads = headings(table);
    // sort (only the rows of the first body; later bodies are group heads or footers)
    const body = table.tBodies[0];
    if (body) {
      const list = [...body.rows];
      if (st.sort) {
        const { col, dir } = st.sort;
        list.sort((r1, r2) => compare(cellValue(r1.cells[col]), cellValue(r2.cells[col]), dir) || (st.order.get(r1) - st.order.get(r2)));
      } else list.sort((r1, r2) => st.order.get(r1) - st.order.get(r2));
      list.forEach(row => body.append(row));
    }
    // filter
    const needle = st.text.toLowerCase();
    let shown = 0;
    for (const row of rows) {
      const cells = st.col >= 0 ? [row.cells[st.col]] : [...row.cells];
      const hit = !needle || cells.some(c => cellValue(c).toLowerCase().includes(needle));
      row.hidden = !hit; if (hit) shown++;
    }
    heads.forEach((th, i) => th.setAttribute("aria-sort", st.sort && st.sort.col === i ? (st.sort.dir > 0 ? "ascending" : "descending") : "none"));
    if (st.count) st.count.textContent = needle ? \`\${shown} von \${rows.length}\` : \`\${rows.length}\`;
  }

  function enhance(table) {
    if (!table.tHead || table.hasAttribute("data-nosort") && table.hasAttribute("data-nofilter")) return;
    const old = state.get(table);
    if (old && old.thead === table.tHead && old.body === table.tBodies[0] && old.rows === table.tBodies[0]?.rows.length) return;   // nothing was drawn again
    const st = { thead: table.tHead, body: table.tBodies[0], rows: table.tBodies[0]?.rows.length, sort: old?.sort ?? null, text: old?.text ?? "", col: old?.col ?? -1, order: new Map(), bar: old?.bar, count: null };
    state.set(table, st);
    dataRows(table).forEach((row, i) => st.order.set(row, i));
    const heads = headings(table);
    if (st.col >= heads.length) st.col = -1;
    if (st.sort && st.sort.col >= heads.length) st.sort = null;
    if (!table.hasAttribute("data-nosort")) heads.forEach((th, i) => {
      if (!th.textContent.trim() || th.colSpan > 1) return;
      th.classList.add("sortable"); th.tabIndex = 0; th.dataset.col = i;
    });
    // filter bar: above the table's scroll container
    const wrap = table.closest(".ed-wrap") || table;
    if (!table.hasAttribute("data-nofilter") && !NO_FILTER.has(table.id) && dataRows(table).length >= MIN_ROWS_FOR_FILTER) {
      if (!st.bar || !st.bar.isConnected) {
        const bar = document.createElement("div"); bar.className = "table-bar";
        bar.innerHTML = \`<input type="search" placeholder="Tabelle filtern …" aria-label="Tabelle filtern"><select aria-label="Spalte"></select><span class="muted small count"></span>\`;
        const input = bar.querySelector("input"), select = bar.querySelector("select");
        input.oninput = () => { const s = state.get(table); s.text = input.value; apply(table); };
        select.onchange = () => { const s = state.get(table); s.col = Number(select.value); apply(table); };
        wrap.before(bar); st.bar = bar;
      }
      const select = st.bar.querySelector("select");
      select.innerHTML = \`<option value="-1">in allen Spalten</option>\` + heads.map((th, i) => th.textContent.trim() ? \`<option value="\${i}">in: \${th.textContent.trim().replace(/\\s+/g, " ")}</option>\` : "").join("");
      select.value = String(st.col);
      st.bar.querySelector("input").value = st.text;
      st.count = st.bar.querySelector(".count");
    } else if (st.bar) { st.bar.remove(); st.bar = undefined; }
    apply(table);
  }

  function sortBy(table, col) {
    const st = state.get(table); if (!st) return;
    st.sort = !st.sort || st.sort.col !== col ? { col, dir: 1 } : st.sort.dir > 0 ? { col, dir: -1 } : null;
    apply(table);
  }

  const scan = root => root.querySelectorAll("table.list, table.ov, table.stats").forEach(t => { if (!t.matches(".settings")) enhance(t); });
  let queued = false;
  const queue = () => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; scan(document); }); };
  new MutationObserver(queue).observe(document.body, { childList: true, subtree: true });
  document.addEventListener("click", e => {
    const th = e.target.closest?.("th.sortable"); if (!th || e.target.closest("a, button, input, label")) return;
    sortBy(th.closest("table"), Number(th.dataset.col));
  });
  document.addEventListener("keydown", e => {
    if ((e.key === "Enter" || e.key === " ") && e.target.matches?.("th.sortable")) { e.preventDefault(); sortBy(e.target.closest("table"), Number(e.target.dataset.col)); }
  });
  scan(document);
})();
`,y=`"use strict";
/* Front end of the figure workbench: the library of manuscripts and pages, the page view (draw and edit snippets), the edition
   and chapter views, the gallery with tag filters, the tag vocabulary and the figure groups. Loaded after app.js and uses its
   helpers ($, view, api, esc, guard, notify, chip, route, setUrl, hooks, runHooks, jumpSources). API: src/figures/workbench/api.py. */

/* ------------------------------------------------------------------ library */
async function library(_, params) {
  const manuscripts = await api("/manuscripts");
  const openId = +(params && params.get("ms")) || 0;   // #/library?ms=ID opens that manuscript (quick jump)
  view.innerHTML = \`
    <h1>Bibliothek</h1>
    <p class="muted small">Handschriften der Werkbank mit ihren Seiten. Eine Handschrift aufklappen, Seiten hochladen (Bilder oder PDF) oder aus einem IIIF-Manifest holen, dann eine Seite öffnen und Figuren ausschneiden.</p>
    <details class="card" \${manuscripts.length ? "" : "open"}>
      <summary>Handschrift hinzufügen</summary>
      <form id="ms-form" class="row" style="margin-top:10px">
        <input name="siglum" placeholder="Sigle, z. B. Bern 299" required>
        <input name="shelfmark" placeholder="Signatur">
        <select name="work"><option value="arithmetica">Arithmetica</option><option value="musica">Musica</option><option value="other">Anderes</option></select>
        <input name="date_text" placeholder="Datierung">
        <button class="primary">Hinzufügen</button>
      </form>
    </details>
    <div id="ms-list"></div>
    \${manuscripts.length ? "" : '<p class="empty"><strong>Noch keine Handschrift.</strong> Oben eine hinzufügen, dann Seitenbilder oder ein PDF hochladen.</p>'}\`;
  $("#ms-form").onsubmit = guard(async e => {
    e.preventDefault();
    await api("/manuscripts", { method: "POST", body: Object.fromEntries(new FormData(e.target)) });
    route();
  });
  $("#ms-list").innerHTML = manuscripts.map(m => \`
    <details class="card" data-id="\${m.id}" \${m.id === openId ? "open" : ""}>
      <summary>\${esc(m.siglum)} <span class="muted small">\${esc(m.shelfmark)} · \${esc(m.work)} \${esc(m.date_text)} · \${m.page_count} Seiten · \${m.snippet_count} Ausschnitte</span></summary>
      <div class="row" style="margin-top:10px">
        <input type="file" multiple accept="image/*,.pdf,.tif,.tiff" class="upload">
        <button class="do-upload">Seiten hochladen</button>
        <span class="muted small upload-status"></span>
        <span class="grow"></span>
        <button class="link do-iiif">Aus IIIF importieren</button>
        <button class="link do-edit">Angaben bearbeiten</button>
        <button class="link danger do-delete">Handschrift löschen</button>
      </div>
      <p class="muted small" style="margin:6px 0 0">Hier gehören <strong>ganze Handschriftenseiten</strong> hin; auf einer Seite zieht man die Figuren als Ausschnitte heraus. Ein schon ausgeschnittenes Diagramm (ein Bild) kommt dagegen in die <a href="#/synopsis/manuscript?id=\${m.id}">Synopse dieser Handschrift</a> (Knopf „Diagramm hinzufügen“). Eine ausgeschnittene Figur einer Seite lässt sich auf der Seite mit „In die Synopse übernehmen“ dorthin kopieren.</p>
      <div class="iiif" hidden>
        <div class="row" style="margin-top:10px"><input class="iiif-url" size="70" placeholder="Adresse eines IIIF-Manifests (z. B. e-codices, BSB, British Library)" value="\${esc(m.source_url)}">
          <button class="iiif-load">Seiten zeigen</button><span class="muted small iiif-status"></span></div>
        <p class="muted small">Die Seiten mit Figuren ankreuzen, dann importieren. Die Bilder werden mit höchstens 3000 px geladen.</p>
        <div class="row"><button class="primary iiif-import">Angekreuzte Seiten importieren</button><button class="link iiif-all">alle ankreuzen</button><button class="link iiif-none">keine</button></div>
        <div class="pages iiif-grid"></div>
      </div>
      <div class="pages page-list"></div>
    </details>\`).join("");
  document.querySelectorAll("#ms-list details").forEach(det => {
    const id = +det.dataset.id, m = manuscripts.find(x => x.id === id);
    const loadPages = guard(async () => {
      const pages = await api(\`/manuscripts/\${id}/pages\`);
      $(".page-list", det).innerHTML = pages.map(p => \`
        <span class="page-tile"><a href="#/page/\${p.id}"><img loading="lazy" data-api-src="/api/pages/\${p.id}/image?max=240" alt="">
        \${esc(p.label)}\${p.snippet_count ? \` · \${p.snippet_count}\` : ""}</a><button class="link danger" data-del-page="\${p.id}" title="Diese Seite mit ihren Ausschnitten löschen (zum Beispiel eine irrtümlich hochgeladene)">löschen</button></span>\`).join("") || '<span class="muted">Noch keine Seiten. Bilder oder ein PDF wählen und „Seiten hochladen“.</span>';
    });
    $(".page-list", det).onclick = guard(async e => {
      const pageId = e.target.dataset.delPage; if (!pageId) return;
      if (!confirm("Diese Seite mit allen ihren Ausschnitten löschen? Das kann nicht rückgängig gemacht werden. Diagramme der Synopse bleiben.")) return;
      await api(\`/pages/\${pageId}\`, { method: "DELETE" });
      loadPages();
    });
    det.addEventListener("toggle", () => { if (det.open && !det.dataset.loaded) { det.dataset.loaded = "1"; loadPages(); } });
    if (det.open) { det.dataset.loaded = "1"; loadPages(); det.scrollIntoView({ block: "start" }); }
    $(".do-upload", det).onclick = guard(async () => {
      const files = $(".upload", det).files;
      if (!files.length) return notify("Zuerst Bild- oder PDF-Dateien wählen.");
      const form = new FormData();
      [...files].forEach(f => form.append("files", f));
      $(".upload-status", det).textContent = "Wird hochgeladen …";
      try { const r = await api(\`/manuscripts/\${id}/pages\`, { method: "POST", form }); $(".upload-status", det).textContent = \`\${r.added} Seite(n) hinzugefügt.\`; }
      catch (e) { $(".upload-status", det).textContent = ""; throw e; }
      loadPages();
    });
    $(".do-iiif", det).onclick = () => { const box = $(".iiif", det); box.hidden = !box.hidden; };
    $(".iiif-load", det).onclick = guard(async () => {
      const url = $(".iiif-url", det).value.trim(); if (!url) return;
      $(".iiif-status", det).textContent = "Manifest wird geladen …";
      const r = await api("/iiif/canvases?url=" + encodeURIComponent(url));
      $(".iiif-status", det).textContent = \`\${r.label} · \${r.canvases.length} Seiten\`;
      $(".iiif-grid", det).innerHTML = r.canvases.map(c => \`<label><img loading="lazy" src="\${esc(c.thumb)}" alt="">
        <input type="checkbox" value="\${c.index}"> \${c.index + 1} · \${esc(c.label)}</label>\`).join("");
    });
    $(".iiif-all", det).onclick = () => det.querySelectorAll(".iiif-grid input").forEach(i => i.checked = true);
    $(".iiif-none", det).onclick = () => det.querySelectorAll(".iiif-grid input").forEach(i => i.checked = false);
    $(".iiif-import", det).onclick = guard(async () => {
      const indices = [...det.querySelectorAll(".iiif-grid input:checked")].map(i => +i.value);
      if (!indices.length) return notify("Mindestens eine Seite ankreuzen.");
      $(".iiif-status", det).textContent = \`\${indices.length} Seite(n) werden geladen …\`;
      const r = await api(\`/manuscripts/\${id}/iiif\`, { method: "POST", body: { url: $(".iiif-url", det).value.trim(), indices } });
      $(".iiif-status", det).textContent = \`\${r.added} Seite(n) hinzugefügt.\`;
      loadPages();
    });
    $(".do-edit", det).onclick = guard(async () => {
      const shelfmark = prompt("Signatur", m.shelfmark); if (shelfmark === null) return;
      const date_text = prompt("Datierung", m.date_text); if (date_text === null) return;
      const source_url = prompt("Link zum Digitalisat (freiwillig)", m.source_url); if (source_url === null) return;
      const notes = prompt("Anmerkungen", m.notes); if (notes === null) return;
      await api(\`/manuscripts/\${id}\`, { method: "PATCH", body: { shelfmark, date_text, source_url, notes } });
      route();
    });
    $(".do-delete", det).onclick = guard(async () => {
      let diagrams = 0;
      try { diagrams = (await api(\`/synopsis/manuscripts/\${id}\`)).item_count || 0; } catch (e) { /* the synopsis is not part of this program */ }
      if (!confirm(\`\${m.siglum} mit allen Seiten und \${m.snippet_count} Ausschnitten löschen?\${diagrams ? \` Auch die \${diagrams} Diagramme dieser Handschrift in der Synopse werden gelöscht.\` : ""} Das kann nicht rückgängig gemacht werden.\`)) return;
      await api(\`/manuscripts/\${id}\`, { method: "DELETE" });
      route();
    });
  });
}

/* Entries of the quick jump (app.js): the manuscripts of the workbench that have pages. */
jumpSources.push(async () => (await api("/manuscripts")).filter(m => m.page_count).map(m => ({
  label: m.siglum, hint: \`Werkbank · \${m.page_count} Seiten · \${m.snippet_count} Ausschnitte\`, href: \`#/library?ms=\${m.id}\` })));

/* ------------------------------------------------------------------ page view: draw and edit snippets */
let zoom = 1;

async function pageView(pageId, params) {
  const [page, groups] = await Promise.all([api(\`/pages/\${pageId}\`), api("/groups"), refreshTagList()]);
  let selected = params.has("snippet") ? +params.get("snippet") : null;   // snippet id, "new", or null
  let draft = null;                                                        // {x, y, w, h} in page pixels
  let chips = [];                                                          // tags in the editor
  let redraw = false;                                                      // next drag replaces the selected box

  view.innerHTML = \`
    <div class="page-layout">
      <div>
        <div class="toolbar">
          <a class="btn \${page.prev_id ? "" : "disabled"}" \${page.prev_id ? \`href="#/page/\${page.prev_id}"\` : ""} title="Vorige Seite">‹ zurück</a>
          <strong>\${esc(page.siglum)}</strong>
          <span>Folio <input id="label" value="\${esc(page.label)}" size="8"></span>
          <a class="btn \${page.next_id ? "" : "disabled"}" \${page.next_id ? \`href="#/page/\${page.next_id}"\` : ""} title="Nächste Seite">weiter ›</a>
          <a class="small" href="#/library?ms=\${page.manuscript_id}" title="Alle Seiten dieser Handschrift">alle Seiten</a>
          <span class="grow"></span>
          <button id="zoom-out" title="Verkleinern">−</button><button id="zoom-in" title="Vergrößern">+</button>
          <span data-hook="page-toolbar"></span>
          <span class="muted small">Auf der Seite ziehen: eine Figur ausschneiden. Einen Rahmen anklicken, dann ziehen (verschieben) oder an den Griffen ziehen (Größe); Pfeiltasten verschieben (Shift: 10 px).</span>
        </div>
        <div class="viewport" id="viewport"><div class="stage" id="stage">
          <img id="page-img" data-api-src="/api/pages/\${page.id}/image" alt="Seite \${esc(page.label)}" draggable="false">
          <div class="overlay" id="overlay"></div>
        </div></div>
      </div>
      <aside class="panel" id="panel"></aside>
    </div>\`;
  const stage = $("#stage"), overlay = $("#overlay"), viewport = $("#viewport");

  function applyZoom() { stage.style.width = Math.round((viewport.clientWidth - 2) * zoom) + "px"; }
  applyZoom();
  $("#zoom-in").onclick = () => { zoom = Math.min(6, zoom * 1.3); applyZoom(); };
  $("#zoom-out").onclick = () => { zoom = Math.max(0.4, zoom / 1.3); applyZoom(); };
  runHooks("pageToolbar", view.querySelector('[data-hook="page-toolbar"]'), { page });
  $("#label").onchange = guard(async e => { await api(\`/pages/\${page.id}\`, { method: "PATCH", body: { label: e.target.value } }); });

  const pct = (b) => \`left:\${b.x / page.width * 100}%;top:\${b.y / page.height * 100}%;width:\${b.w / page.width * 100}%;height:\${b.h / page.height * 100}%\`;
  const HANDLES = ["nw", "n", "ne", "e", "se", "s", "sw", "w"].map(h => \`<i class="handle" data-h="\${h}"></i>\`).join("");
  function drawBoxes() {
    overlay.innerHTML = page.snippets.map(s =>
      \`<div class="box \${s.origin === "proposed" ? "proposed" : ""} \${s.id === selected ? "selected" : ""}" data-id="\${s.id}" style="\${pct(s)}"><span>\${s.id}</span>\${s.id === selected && !redraw ? HANDLES : ""}</div>\`).join("")
      + (draft ? \`<div class="box draft" style="\${pct(draft)}">\${redraw ? "" : HANDLES}</div>\` : "");
  }

  // Moving and resizing: drag the selected box (or the unsaved draft) to move it, drag a handle to resize it.
  // A saved box is written to the server when the drag ends; the draft only changes on screen until Save.
  let adjust = null;
  const MIN = 8;
  function adjusted(orig, mode, dx, dy) {
    let { x, y, w, h } = orig;
    if (mode === "move") {
      x = Math.max(0, Math.min(page.width - w, x + dx)); y = Math.max(0, Math.min(page.height - h, y + dy));
    } else {
      let x0 = x, y0 = y, x1 = x + w, y1 = y + h;
      if (mode.includes("w")) x0 = Math.max(0, Math.min(x1 - MIN, x + dx));
      if (mode.includes("e")) x1 = Math.min(page.width, Math.max(x0 + MIN, x1 + dx));
      if (mode.includes("n")) y0 = Math.max(0, Math.min(y1 - MIN, y + dy));
      if (mode.includes("s")) y1 = Math.min(page.height, Math.max(y0 + MIN, y1 + dy));
      x = x0; y = y0; w = x1 - x0; h = y1 - y0;
    }
    return { x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) };
  }
  const currentBox = () => selected === "new" ? draft : typeof selected === "number" ? page.snippets.find(s => s.id === selected) : null;
  function refreshPreview(snip) {   // update the small preview in the panel without re-rendering the form (typed text stays)
    const el = $("#panel .preview"); if (!el || !snip || !snip.w) return;
    const scale = 290 / snip.w;
    el.style.height = Math.min(260, snip.h * scale) + "px"; el.style.backgroundSize = \`\${page.width * scale}px\`; el.style.backgroundPosition = \`\${-snip.x * scale}px \${-snip.y * scale}px\`;
    runHooks("snippetBoxChanged", $("#panel"), { snip });
  }
  async function saveBox(snip, orig) {
    try {
      const saved = await api(\`/snippets/\${snip.id}\`, { method: "PATCH", body: { x: snip.x, y: snip.y, w: snip.w, h: snip.h } });
      const i = page.snippets.findIndex(s => s.id === saved.id);
      if (i >= 0) page.snippets[i] = { ...page.snippets[i], ...saved };
      drawBoxes(); refreshPreview(saved);
    } catch (err) { Object.assign(snip, orig); drawBoxes(); refreshPreview(snip); notify(err.message); }
  }
  let nudgeTimer = null, nudgeOrig = null;
  const nudge = e => {
    if (!document.body.contains(overlay)) return document.removeEventListener("keydown", nudge);
    if (["INPUT", "SELECT", "TEXTAREA"].includes(document.activeElement.tagName) || redraw) return;
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    const snip = currentBox(); if (!d || !snip) return;
    e.preventDefault();
    const step = e.shiftKey ? 10 : 1;
    nudgeOrig = nudgeOrig || { x: snip.x, y: snip.y, w: snip.w, h: snip.h };
    Object.assign(snip, adjusted(snip, "move", d[0] * step, d[1] * step));
    drawBoxes(); refreshPreview(snip);
    if (typeof selected === "number") { clearTimeout(nudgeTimer); nudgeTimer = setTimeout(() => { const o = nudgeOrig; nudgeOrig = null; saveBox(snip, o); }, 500); }
  };
  document.addEventListener("keydown", nudge);

  // Drawing: pointer down starts a rectangle; a click without dragging selects the box under the pointer.
  let start = null;
  const toPage = e => {
    const r = overlay.getBoundingClientRect();
    return { x: Math.max(0, Math.min(page.width, (e.clientX - r.left) / r.width * page.width)),
             y: Math.max(0, Math.min(page.height, (e.clientY - r.top) / r.height * page.height)) };
  };
  const rectOf = (a, b) => ({ x: Math.round(Math.min(a.x, b.x)), y: Math.round(Math.min(a.y, b.y)), w: Math.round(Math.abs(a.x - b.x)), h: Math.round(Math.abs(a.y - b.y)) });
  overlay.onpointerdown = e => {
    const handle = e.target.closest(".handle"), own = e.target.closest(".box.selected, .box.draft"), snip = currentBox();
    if (!redraw && snip && (handle || own)) {
      adjust = { mode: handle ? handle.dataset.h : "move", orig: { x: snip.x, y: snip.y, w: snip.w, h: snip.h }, p0: toPage(e), snip, moved: false };
      overlay.setPointerCapture(e.pointerId);
      return;
    }
    start = { p: toPage(e), cx: e.clientX, cy: e.clientY, target: e.target }; overlay.setPointerCapture(e.pointerId);
  };
  overlay.onpointermove = e => {
    if (adjust) {
      const p = toPage(e), dx = p.x - adjust.p0.x, dy = p.y - adjust.p0.y;
      if (!adjust.moved && Math.hypot(dx, dy) * overlay.getBoundingClientRect().width / page.width < 3) return;  // below 3 screen pixels it is a click
      adjust.moved = true; Object.assign(adjust.snip, adjusted(adjust.orig, adjust.mode, dx, dy)); drawBoxes(); refreshPreview(adjust.snip);
      return;
    }
    if (start && Math.hypot(e.clientX - start.cx, e.clientY - start.cy) > 4) { draft = rectOf(start.p, toPage(e)); drawBoxes(); } };
  overlay.onpointerup = e => {
    if (adjust) {
      const a = adjust; adjust = null;
      if (a.moved && typeof selected === "number") saveBox(a.snip, a.orig);
      return;
    }
    if (!start) return;
    const moved = Math.hypot(e.clientX - start.cx, e.clientY - start.cy) > 4;
    const box = start.target.closest(".box[data-id]");
    start = null;
    if (moved && draft && draft.w > 8 && draft.h > 8 && redraw && typeof selected === "number") {
      const box = draft; draft = null; redraw = false;
      guard(async () => {
        const saved = await api(\`/snippets/\${selected}\`, { method: "PATCH", body: { x: box.x, y: box.y, w: box.w, h: box.h } });
        page.snippets[page.snippets.findIndex(s => s.id === saved.id)] = saved; drawBoxes(); renderPanel();
      })();
      return;
    }
    if (moved && draft && draft.w > 8 && draft.h > 8) { selected = "new"; chips = []; }
    else { draft = null; selected = box ? +box.dataset.id : null; }
    drawBoxes(); renderPanel();
  };

  function renderChips() {
    $("#chips").innerHTML = chips.map((t, i) => t.source === "auto"
      ? chip(t, \` <button data-accept="\${i}" title="annehmen">✓</button><button data-reject="\${i}" title="ablehnen">✗</button>\`)
      : chip(t, \` <button data-remove="\${i}" title="entfernen">×</button>\`)).join("");
  }
  const manualNames = () => chips.filter(c => c.source !== "auto").map(c => c.name);

  function renderPanel() {
    const panel = $("#panel");
    if (selected === null) {
      panel.dataset.loaded = "";
      panel.innerHTML = \`<h2 style="margin-top:0">Ausschnitte dieser Seite</h2>\` + (page.snippets.length
        ? page.snippets.map(s => \`<div><button class="link" data-select="\${s.id}">#\${s.id} \${esc(s.title || "(ohne Titel)")}</button></div>\`).join("")
        : '<p class="empty">Noch keine. Ein Rechteck über eine Figur, Tabelle oder ein Diagramm ziehen.</p>');
      return;
    }
    const snip = selected === "new" ? { id: null, ...draft, title: "", locus: "", group_id: null, notes: "", tags: [] } : page.snippets.find(s => s.id === selected);
    if (!snip) { selected = null; return renderPanel(); }
    if (panel.dataset.loaded !== String(selected)) chips = snip.tags.map(t => ({ ...t }));
    panel.dataset.loaded = String(selected);
    const scale = 290 / snip.w;
    panel.innerHTML = \`
      <h2 style="margin-top:0">\${selected === "new" ? "Neuer Ausschnitt" : "Ausschnitt #" + snip.id}</h2>
      \${snip.origin === "proposed" ? '<p class="small proposed-note">Automatisch vorgeschlagen. Den Rahmen prüfen (wenn nötig „Rahmen neu ziehen“), dann mit „Speichern“ bestätigen oder löschen.</p>' : ""}
      <div class="preview" data-api-bg="/api/pages/\${page.id}/image" style="height:\${Math.min(260, snip.h * scale)}px;background-size:\${page.width * scale}px;background-position:\${-snip.x * scale}px \${-snip.y * scale}px"></div>
      <label class="field">Titel <input id="f-title" value="\${esc(snip.title)}" placeholder="z. B. Tafel der Vielfachen"></label>
      <label class="field">Stelle im Werk <input id="f-locus" value="\${esc(snip.locus)}" placeholder="z. B. Arith. II.32"></label>
      <label class="field">Figurengruppe (dieselbe Figur in anderen Handschriften)
        <select id="f-group"><option value="">— keine —</option>
          \${groups.map(g => \`<option value="\${g.id}" \${g.id === snip.group_id ? "selected" : ""}>\${esc(g.name)}</option>\`).join("")}
          <option value="__new">+ neue Gruppe …</option></select></label>
      <label class="field">Tags (Enter oder Komma fügt hinzu)
        <input id="f-tag" list="taglist" placeholder="Tag eingeben"></label>
      <div id="chips"></div>
      \${snip.edition_locus ? \`<p class="small"><strong>In der Edition verortet:</strong> \${esc(snip.edition_locus.replace(/^(Mus|Arith)\\. (\\d+)\\.(\\d+)/, (m, w, b, c) => w + ". " + ["", "I", "II", "III", "IV", "V"][+b] + "." + c))}
        <span class="muted">(Übereinstimmung \${snip.locus_score != null ? snip.locus_score.toFixed(2) : "?"}, aus dem erkannten Text um die Figur)</span></p>\` : ""}
      <label class="field">Zahlen und Buchstaben in der Figur (Transkription)
        <textarea id="f-trans" rows="2" placeholder="z. B. VIIII VI IIII / D B C">\${esc(snip.transcription || "")}</textarea></label>
      \${snip.text_inner ? \`<details class="small"><summary>Erkannter Text in der Figur</summary><pre style="white-space:pre-wrap">\${esc(snip.text_inner)}</pre></details>\` : ""}
      \${snip.text_context ? \`<details class="small"><summary>Erkannter Text um die Figur</summary><pre style="white-space:pre-wrap">\${esc(snip.text_context)}</pre></details>\` : ""}
      <div data-hook="snippet-panel"></div>
      <label class="field">Anmerkungen <textarea id="f-notes" rows="3">\${esc(snip.notes)}</textarea></label>
      <div class="row">
        <button class="primary" id="save">Speichern</button>
        \${selected === "new" ? '<button id="cancel">Abbrechen</button>' : '<button id="redraw">Rahmen neu ziehen</button><button id="to-synopsis" title="Den Ausschnitt als Diagramm der Handschrift in die Diagramm-Synopse kopieren">In die Synopse übernehmen</button><span data-hook="snippet-actions"></span><button class="danger" id="delete">Löschen</button>'}
      </div>\`;
    renderChips();
    const addTag = () => { const input = $("#f-tag"); const name = input.value.trim().replace(/,$/, "");
      if (name && !chips.some(c => c.name === name.toLowerCase().replace(/\\s+/g, "-"))) chips.push({ name: name.toLowerCase().replace(/\\s+/g, "-"), source: "manual", category: "" });
      input.value = ""; renderChips(); };
    $("#f-tag").onkeydown = e => { if (e.key === "Enter" || e.key === ",") { e.preventDefault(); addTag(); } };
    $("#f-tag").onchange = addTag;
    $("#f-group").onchange = guard(async e => {
      if (e.target.value !== "__new") return;
      const name = prompt("Name der neuen Figurengruppe (z. B. „Arith. I.17 Sieb“)");
      if (!name) { e.target.value = ""; return; }
      const g = await api("/groups", { method: "POST", body: { name, locus: $("#f-locus").value } });
      groups.push(g);
      e.target.insertBefore(new Option(g.name, g.id, true, true), e.target.lastElementChild);
    });
    $("#chips").onclick = guard(async e => {
      const b = e.target.closest("button"); if (!b) return;
      if (b.dataset.remove != null) { chips.splice(+b.dataset.remove, 1); renderChips(); }
      if (b.dataset.accept != null) { chips[+b.dataset.accept].source = "manual"; renderChips(); }
      if (b.dataset.reject != null) {
        const t = chips.splice(+b.dataset.reject, 1)[0];
        if (selected !== "new") {
          await api(\`/snippets/\${selected}/tags/\${encodeURIComponent(t.name)}/reject\`, { method: "POST" });
          snip.tags = snip.tags.filter(x => x.name !== t.name);
        }
        renderChips();
      }
    });
    $("#save").onclick = guard(async () => {
      if ($("#f-tag").value.trim()) addTag();
      const body = { title: $("#f-title").value, locus: $("#f-locus").value, notes: $("#f-notes").value,
                     group_id: $("#f-group").value ? +$("#f-group").value : null, tags: manualNames(), origin: "manual",
                     transcription: $("#f-trans").value };
      let saved;
      if (selected === "new") saved = await api("/snippets", { method: "POST", body: { page_id: page.id, x: draft.x, y: draft.y, w: draft.w, h: draft.h, ...body } });
      else saved = await api(\`/snippets/\${selected}\`, { method: "PATCH", body });
      const i = page.snippets.findIndex(s => s.id === saved.id);
      if (i >= 0) page.snippets[i] = saved; else page.snippets.push(saved);
      draft = null; selected = saved.id; panel.dataset.loaded = ""; await refreshTagList(); drawBoxes(); renderPanel();
    });
    if ($("#cancel")) $("#cancel").onclick = () => { draft = null; selected = null; drawBoxes(); renderPanel(); };
    if ($("#delete")) $("#delete").onclick = guard(async () => {
      if (!confirm(\`Ausschnitt #\${snip.id} löschen?\`)) return;
      await api(\`/snippets/\${snip.id}\`, { method: "DELETE" });
      page.snippets = page.snippets.filter(s => s.id !== snip.id); selected = null; drawBoxes(); renderPanel();
    });
    if ($("#to-synopsis")) $("#to-synopsis").onclick = guard(async () => {   // the cut-out becomes a diagram of the manuscript in the synopsis (a copy of the picture)
      const [opt, ms] = await Promise.all([api("/synopsis/options"), api(\`/synopsis/manuscripts/\${page.manuscript_id}\`)]);
      const path = \`/api/snippets/\${snip.id}/image\`;
      const blob = await (await fetch(await Promise.resolve(figuresHost ? figuresHost.imageUrl(path) : path))).blob();
      const file = new File([blob], \`\${page.siglum}_\${page.label}_\${snip.id}.png\`, { type: blob.type || "image/png" });
      const locus = (opt.loci.find(l => l.code === (snip.locus || "").trim()) || {}).code || "";
      itemDialog(ms, opt, added => { toast("Das Diagramm steht jetzt in der Synopse."); location.hash = \`#/synopsis/manuscript?id=\${ms.id}\`; }, { files: [file], locus, folio: page.label });
    });
    if ($("#redraw")) $("#redraw").onclick = () => { redraw = true; $("#redraw").textContent = "Auf der Seite ziehen …"; };
    if (snip.id) { runHooks("snippetPanel", $('#panel [data-hook="snippet-panel"]'), { snip, page }); runHooks("snippetActions", $('#panel [data-hook="snippet-actions"]'), { snip, page }); }
  }
  $("#panel").onclick = e => { const b = e.target.closest("[data-select]"); if (b) { selected = +b.dataset.select; drawBoxes(); renderPanel(); } };
  drawBoxes(); renderPanel();
}

/* ------------------------------------------------------------------ edition view: chapters x manuscripts */
const groupColour = id => \`hsl(\${(id * 57) % 360} 65% 42%)\`;

async function editionView(_, params) {
  const opt = { fragments: params.get("fragments") === "1", all: params.get("all") === "1", group: params.get("group") || "" };
  const data = await api(\`/concordance?work=Mus.&fragments=\${opt.fragments}&all_chapters=\${opt.all}\`);
  const groups = {};
  data.rows.forEach(r => Object.values(r.cells).flat().forEach(s => { if (s.group_id) groups[s.group_id] = s.group_name; }));
  const ms = data.manuscripts;
  const counts = Object.fromEntries(ms.map(m => [m.id, data.rows.reduce((n, r) => n + (r.cells[m.id] || []).length, 0)]));
  const cell = (r, m) => (r.cells[m.id] || []).filter(s => !opt.group || String(s.group_id) === opt.group).map(s =>
    \`<a class="ed-fig \${s.fragment ? "frag" : ""}" href="#/page/\${s.page_id}?snippet=\${s.id}"
        title="\${esc(s.page_label)}\${s.group_name ? " · " + esc(s.group_name) : ""}\${s.tags.length ? " · " + esc(s.tags.join(", ")) : ""}\${s.origin === "proposed" ? " · Rahmen nicht bestätigt" : ""}"
        \${s.group_id ? \`style="outline:3px solid \${groupColour(s.group_id)}"\` : ""}>
      <img loading="lazy" data-api-src="/api/snippets/\${s.id}/image?max=220" alt=""><span>\${esc(s.page_label)}</span></a>\`).join("");
  let lastBook = 0;
  view.innerHTML = \`
    <h1>Edition: wie die Handschriften jedes Kapitel umsetzen</h1>
    <p class="muted">Zeilen sind die Kapitel von Boethius, <em>De institutione musica</em> (Zählung der Ausgabe Friedleins, 1867). Jede Figur steht in dem Kapitel, dessen Text sie auf der Seite umgibt; gefunden durch Abgleich des erkannten Texts mit der Edition (die Zuordnung kann um ein Kapitel danebenliegen). Ein farbiger Rahmen markiert Figuren derselben Figurengruppe. Kapiteltitel anklicken: Anfang des Texts; Figur anklicken: ihre Seite.</p>
    <div class="filters">
      <label><input type="checkbox" id="fr" \${opt.fragments ? "checked" : ""}> kleine Fragmente zeigen (\${data.fragments_hidden} ausgeblendet)</label>
      <label><input type="checkbox" id="al" \${opt.all ? "checked" : ""}> Kapitel ohne Figuren zeigen</label>
      <select id="gr"><option value="">Alle Figurengruppen</option>\${Object.entries(groups).map(([id, n]) => \`<option value="\${id}" \${String(id) === opt.group ? "selected" : ""}>\${esc(n)}</option>\`).join("")}</select>
      \${Object.entries(groups).map(([id, n]) => \`<span class="chip" style="outline:2px solid \${groupColour(+id)}">\${esc(n)}</span>\`).join("")}
    </div>
    <div class="ed-wrap"><table class="ed">
      <thead><tr><th class="ed-ch">Kapitel</th>\${ms.map(m => \`<th>\${esc(m.siglum)}<br><span class="muted small">\${counts[m.id]} Figuren</span></th>\`).join("")}</tr></thead>
      <tbody>\${data.rows.map(r => {
        const n = ms.filter(m => (r.cells[m.id] || []).length).length;
        const head = r.book !== lastBook ? \`<tr class="ed-book"><td colspan="\${ms.length + 1}">Buch \${["", "I", "II", "III", "IV", "V"][r.book] || r.book}</td></tr>\` : "";
        lastBook = r.book;
        return head + \`<tr class="\${n >= 3 ? "wide" : ""}"><td class="ed-ch"><button class="link ed-toggle" data-locus="\${esc(r.locus)}" title="Anfang des Kapiteltexts lesen"><strong>\${esc(r.label)}</strong></button>
          <a class="small" href="#/chapter?locus=\${encodeURIComponent(r.locus)}" title="Dieses Kapitel im Einzelnen vergleichen">Einzelheiten ›</a>
          <span class="muted small">\${n ? n + " von " + ms.length + " Handschriften" : ""}</span><br><span class="small">\${esc(r.title)}</span>
          <div class="ed-text small muted" hidden>\${esc(r.excerpt)} …</div></td>
          \${ms.map(m => \`<td>\${cell(r, m)}</td>\`).join("")}</tr>\`; }).join("")}</tbody></table></div>
    \${data.rows.length ? "" : \`<p class="empty"><strong>Noch keine Figur in der Edition verortet.</strong> Figuren werden einem Kapitel zugeordnet, wenn der erkannte Text um sie mit dem Text der Edition übereinstimmt; das leisten die automatischen Methoden (Experimente). Ohne sie bleibt diese Seite leer.</p>\`}
    \${data.unlocated ? \`<p class="muted small">\${data.unlocated} Figur(en) ohne erkannten Text in der Umgebung sind nicht eingeordnet.</p>\` : ""}\`;
  const go = (k, v) => { const p = new URLSearchParams(location.hash.split("?")[1] || ""); v ? p.set(k, v) : p.delete(k); location.hash = "#/edition" + (p.toString() ? "?" + p : ""); };
  $("#fr").onchange = e => go("fragments", e.target.checked ? "1" : "");
  $("#al").onchange = e => go("all", e.target.checked ? "1" : "");
  $("#gr").onchange = e => go("group", e.target.value);
  view.onclick = e => { const b = e.target.closest(".ed-toggle"); if (b) { const t = b.closest("td").querySelector(".ed-text"); t.hidden = !t.hidden; } };
}

async function chapterView(_, params) {
  const locus = params.get("locus");
  const d = await api(\`/chapter?locus=\${encodeURIComponent(locus)}\`);
  view.innerHTML = \`
    <p><a href="#/edition">‹ alle Kapitel</a></p>
    <h1>\${esc(d.label)} <span class="muted" style="font-weight:400">\${esc(d.title)}</span></h1>
    <div class="card"><strong>Edition (Friedlein 1867), Anfang des Kapitels</strong><p class="small" style="white-space:pre-wrap">\${esc(d.edition_text)} …</p></div>
    <div class="ch-grid">\${d.manuscripts.map(m => \`
      <div class="card"><strong>\${esc(m.manuscript.siglum)}</strong> <span class="muted small">\${m.figures.length} Figur(en)</span>
        \${m.figures.map(f => \`
          <div class="ch-fig"><a href="#/page/\${f.page_id}?snippet=\${f.id}"><img loading="lazy" data-api-src="/api/snippets/\${f.id}/image?max=520" alt=""></a>
            <div class="small">\${esc(f.page_label)}\${f.group_name ? \` · <span class="chip">\${esc(f.group_name)}</span>\` : ""}\${f.origin === "proposed" ? ' <span class="chip auto">Rahmen nicht bestätigt</span>' : ""}</div>
            \${f.text_context ? \`<details class="small"><summary>Text um die Figur in dieser Handschrift (erkannt)</summary><pre style="white-space:pre-wrap">\${esc(f.text_context.slice(0, 900))}</pre></details>\` : ""}</div>\`).join("") || '<p class="muted small">Keine Figur in diesem Kapitel.</p>'}
      </div>\`).join("")}</div>\`;
}

/* ------------------------------------------------------------------ gallery with tag filters */
async function gallery(_, params) {
  const [tags, manuscripts, groups] = await Promise.all([refreshTagList(), api("/manuscripts"), api("/groups")]);
  const f = { tags: (params.get("tags") || "").split(",").filter(Boolean), manuscript: params.get("manuscript") || "", group: params.get("group") || "",
              q: params.get("q") || "", origin: params.get("origin") || "", untagged: params.get("untagged") === "1", auto: params.get("auto") === "1" };
  const byCat = {};
  tags.filter(t => t.count + (f.auto ? t.auto_count : 0) > 0).forEach(t => (byCat[t.category] ||= []).push(t));
  view.innerHTML = \`
    <h1>Ausschnitte</h1>
    <div class="filters">
      <input id="q" placeholder="Suche in Titel, Stelle, Anmerkungen, Sigle" value="\${esc(f.q)}" size="30">
      <select id="ms"><option value="">Alle Handschriften</option>\${manuscripts.map(m => \`<option value="\${m.id}" \${String(m.id) === f.manuscript ? "selected" : ""}>\${esc(m.siglum)}</option>\`).join("")}</select>
      <select id="grp"><option value="">Alle Figurengruppen</option>\${groups.map(g => \`<option value="\${g.id}" \${String(g.id) === f.group ? "selected" : ""}>\${esc(g.name)}</option>\`).join("")}</select>
      <select id="origin"><option value="">bestätigte und vorgeschlagene</option><option value="manual" \${f.origin === "manual" ? "selected" : ""}>nur bestätigte</option><option value="proposed" \${f.origin === "proposed" ? "selected" : ""}>nur vorgeschlagene</option></select>
      <label><input type="checkbox" id="untagged" \${f.untagged ? "checked" : ""}> nur ohne Tags</label>
      <label><input type="checkbox" id="auto" \${f.auto ? "checked" : ""}> automatische Tags mitzählen</label>
      <span class="grow"></span>
      <a class="btn" id="export" title="Die gezeigten Ausschnitte als Bilder mit einer Tabelle">Export (Zip)</a>
    </div>
    <div class="tagbar">\${Object.entries(byCat).map(([cat, list]) => \`<div class="cat">\${esc(cat)}</div>\` +
      list.map(t => \`<span class="chip filter \${f.tags.includes(t.name) ? "on" : ""}" data-tag="\${esc(t.name)}">\${esc(t.name)} <small>\${t.count + (f.auto ? t.auto_count : 0)}</small></span>\`).join("")).join("")}</div>
    <p class="muted small" id="count"></p><div class="grid" id="grid"></div>\`;
  const qs = () => { const p = new URLSearchParams();
    if (f.tags.length) p.set("tags", f.tags.join(",")); if (f.manuscript) p.set("manuscript", f.manuscript); if (f.group) p.set("group", f.group);
    if (f.q) p.set("q", f.q); if (f.origin) p.set("origin", f.origin); if (f.untagged) p.set("untagged", "1"); if (f.auto) p.set("include_auto", "1"); return p.toString(); };
  const go = () => { const p = qs().replace("include_auto", "auto"); setUrl("#/snippets" + (p ? "?" + p : "")); load(); };
  async function load() {
    const list = await api("/snippets?" + qs());
    $("#count").textContent = \`\${list.length} Ausschnitt(e)\`;
    $("#grid").innerHTML = list.map(s => \`
      <div class="thumb">
        <div class="img"><img loading="lazy" data-api-src="/api/snippets/\${s.id}/image?max=360" alt=""></div>
        <div class="meta"><strong>\${esc(s.title || "(ohne Titel)")}</strong>\${s.origin === "proposed" ? ' <span class="chip auto">vorgeschlagen</span>' : ""}<br>
          <span class="muted">\${esc(s.siglum)} · \${esc(s.page_label)}\${s.locus ? " · " + esc(s.locus) : ""}\${s.edition_locus ? " · " + esc(s.edition_locus) : ""}</span><br>
          \${s.tags.map(t => chip(t)).join("")}</div>
        <div class="actions"><a class="btn" href="#/page/\${s.page_id}?snippet=\${s.id}">Öffnen</a><span data-hook="gallery-card" data-id="\${s.id}"></span></div>
      </div>\`).join("") || (f.tags.length || f.q || f.manuscript || f.group || f.origin || f.untagged ? '<p class="empty">Keine Ausschnitte für diese Filter.</p>' : '<p class="empty"><strong>Noch keine Ausschnitte.</strong> In der <a href="#/library">Bibliothek</a> eine Seite öffnen und eine Figur ausschneiden.</p>');
    $("#export").href = "/api/export.zip?" + qs();
    view.querySelectorAll('[data-hook="gallery-card"]').forEach(el => runHooks("galleryCard", el, { id: +el.dataset.id }));
  }
  $("#q").oninput = e => { f.q = e.target.value; clearTimeout(gallery.t); gallery.t = setTimeout(go, 250); };
  $("#ms").onchange = e => { f.manuscript = e.target.value; go(); };
  $("#grp").onchange = e => { f.group = e.target.value; go(); };
  $("#origin").onchange = e => { f.origin = e.target.value; go(); };
  $("#untagged").onchange = e => { f.untagged = e.target.checked; go(); };
  $("#auto").onchange = e => { f.auto = e.target.checked; go(); };
  view.querySelector(".tagbar").onclick = e => { const c = e.target.closest("[data-tag]"); if (!c) return;
    const n = c.dataset.tag; f.tags = f.tags.includes(n) ? f.tags.filter(t => t !== n) : [...f.tags, n]; c.classList.toggle("on"); go(); };
  load();
}

/* ------------------------------------------------------------------ tag vocabulary */
async function tagsView() {
  const tags = await api("/tags");
  const byCat = {};
  tags.forEach(t => (byCat[t.category] ||= []).push(t));
  view.innerHTML = \`<h1>Tags der Werkbank</h1>
    <p class="muted">Das Vokabular ist ein Ausgangspunkt: Tags umbenennen, anders einordnen oder löschen, wie es das Material verlangt. Ein gelöschter Tag verschwindet von jedem Ausschnitt.</p>
    <form id="tag-form" class="row card"><input name="name" placeholder="Neuer Tag" required><input name="category" placeholder="Kategorie (z. B. Form)" list="cats"><input name="description" placeholder="Beschreibung" size="40"><button class="primary">Tag hinzufügen</button>
      <datalist id="cats">\${Object.keys(byCat).map(c => \`<option value="\${esc(c)}">\`).join("")}</datalist></form>
    \${Object.entries(byCat).map(([cat, list]) => \`<h2>\${esc(cat)}</h2><table class="list"><tr><th>Tag</th><th>Oberbegriff</th><th>Beschreibung</th><th>Ausschnitte</th><th>automatisch</th><th></th></tr>
      \${list.map(t => \`<tr data-id="\${t.id}"><td>\${esc(t.name)}</td><td class="muted">\${esc((tags.find(x => x.id === t.parent_id) || {}).name || "")}</td><td class="muted">\${esc(t.description)}</td><td>\${t.count}</td><td>\${t.auto_count}</td>
        <td><button class="link" data-act="rename">umbenennen</button><button class="link" data-act="category">Kategorie</button><button class="link" data-act="parent">Oberbegriff</button><button class="link" data-act="describe">beschreiben</button><button class="link danger" data-act="delete">löschen</button></td></tr>\`).join("")}</table>\`).join("")}
    <p class="muted small">Ein Oberbegriff („arcs“) findet im Filter der Ausschnitte auch die Ausschnitte mit einem engeren Tag („pendants“). Ein Ausschnitt braucht nur den engsten Tag.</p>\`;
  $("#tag-form").onsubmit = guard(async e => { e.preventDefault(); await api("/tags", { method: "POST", body: Object.fromEntries(new FormData(e.target)) }); route(); });
  view.onclick = guard(async e => {
    const b = e.target.closest("[data-act]"); if (!b) return;
    const tr = b.closest("tr"), t = tags.find(x => x.id === +tr.dataset.id);
    if (b.dataset.act === "delete") { if (!confirm(\`Tag „\${t.name}“ löschen? Er wird von \${t.count + t.auto_count} Ausschnitt(en) entfernt.\`)) return; await api(\`/tags/\${t.id}\`, { method: "DELETE" }); }
    else if (b.dataset.act === "parent") {
      const name = prompt(\`Oberbegriff von „\${t.name}“ (leer = keiner)\`, (tags.find(x => x.id === t.parent_id) || {}).name || "");
      if (name === null) return;
      const parent = name.trim() ? tags.find(x => x.name === name.trim().toLowerCase().replace(/\\s+/g, "-")) : null;
      if (name.trim() && !parent) { notify(\`Kein Tag namens „\${name}“. Zuerst anlegen.\`); return; }
      await api(\`/tags/\${t.id}\`, { method: "PATCH", body: { parent_id: parent ? parent.id : null } });
    }
    else {
      const field = { rename: "name", category: "category", describe: "description" }[b.dataset.act];
      const v = prompt({ name: "Name", category: "Kategorie", description: "Beschreibung" }[field], t[field]); if (v === null) return;
      await api(\`/tags/\${t.id}\`, { method: "PATCH", body: { [field]: v } });
    }
    route();
  });
}

/* ------------------------------------------------------------------ figure groups */
async function groupsView() {
  const [groups, snippets] = await Promise.all([api("/groups"), api("/snippets")]);
  view.innerHTML = \`<h1>Figurengruppen</h1>
    <p class="muted">Eine Figurengruppe sammelt dieselbe Figur, wie sie in verschiedenen Handschriften erscheint. Ausschnitte werden auf der Seitenansicht einer Gruppe zugeordnet (Feld „Figurengruppe“).</p>
    <form id="grp-form" class="row card"><input name="name" placeholder="Name der Gruppe, z. B. Arith. I.17 Sieb" required size="32"><input name="locus" placeholder="Stelle im Werk"><button class="primary">Gruppe hinzufügen</button></form>
    \${groups.map(g => \`<div class="card" data-id="\${g.id}"><div class="row"><strong>\${esc(g.name)}</strong><span class="muted small">\${esc(g.locus)} · \${g.count} Ausschnitt(e)</span><span class="grow"></span>
      <button class="link" data-act="rename">umbenennen</button><button class="link danger" data-act="delete">löschen</button></div>
      <div class="grid" style="margin-top:10px">\${snippets.filter(s => s.group_id === g.id).map(s => \`<a class="thumb" href="#/page/\${s.page_id}?snippet=\${s.id}" style="text-decoration:none;color:inherit">
        <div class="img"><img data-api-src="/api/snippets/\${s.id}/image?max=300" alt=""></div><div class="meta">\${esc(s.siglum)} · \${esc(s.page_label)}</div></a>\`).join("") || '<span class="muted">Leer.</span>'}</div></div>\`).join("")}\`;
  $("#grp-form").onsubmit = guard(async e => { e.preventDefault(); await api("/groups", { method: "POST", body: Object.fromEntries(new FormData(e.target)) }); route(); });
  view.onclick = guard(async e => {
    const b = e.target.closest("[data-act]"); if (!b) return;
    const g = groups.find(x => x.id === +b.closest(".card").dataset.id);
    if (b.dataset.act === "delete") { if (!confirm(\`Gruppe „\${g.name}“ löschen? Ihre Ausschnitte bleiben.\`)) return; await api(\`/groups/\${g.id}\`, { method: "DELETE" }); }
    else { const name = prompt("Name der Gruppe", g.name); if (!name) return; await api(\`/groups/\${g.id}\`, { method: "PATCH", body: { name } }); }
    route();
  });
}

Object.assign(routes, { library, page: pageView, edition: editionView, chapter: chapterView, snippets: gallery, tags: tagsView, groups: groupsView });
`,b=`<!doctype html>
<html lang="de">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Diagramm-Synopse</title>
  <link rel="stylesheet" href="style.css">
</head>
<!-- The front end of the program on a computer (figures serve) and of the browser version (web/, which takes the body of this file
     and the scripts it lists, and sets window.figuresHost and window.synopsisHost).
     The header has the areas (Synopse, Werkbank, Codierung, and Experimente when a plug-in is installed) and, below them, the pages
     of the current area. A link says in data-route which pages mark it as current (app.js, markNavigation). The diagram synopsis,
     the researcher's content management system, is the start page. See docs/architecture.md. -->
<body class="synopsis-app">
  <header>
    <div class="topbar">
      <a class="brand" href="#/synopsis" title="Startseite">Diagramm-Synopse</a>
      <nav class="areas" aria-label="Bereiche">
        <a href="#/synopsis" data-area="synopsis" title="Die vorgeschnittenen Diagramme: einordnen, vergleichen, auswerten">Synopse</a>
        <a href="#/library" data-area="workbench" title="Handschriftenseiten, Figuren von Hand ausschneiden, Tags, Figurengruppen, Edition">Werkbank</a>
        <a href="coding.html" data-tool="coding" title="Diagramme im Kernmodell diag/0.3 auf dem Bild codieren (eigene Seite)">Codierung ↗</a>
        <details class="menu" data-area="plugins" data-tool="plugins" hidden>
          <summary title="Automatische Methoden aus dem Experiment-Repositorium medieval-figures-lab">Experimente ▾</summary>
          <div class="menu-panel" data-hook="tools-menu"></div>
        </details>
      </nav>
      <span class="grow"></span>
      <button class="jump-button" data-open="jump" title="Zu einer Seite, Diagrammstelle, Handschrift oder gespeicherten Ansicht springen">Springen zu … <kbd>Strg K</kbd></button>
      <details class="menu" id="data-menu">
        <summary title="Backup, Excel-Export">Daten <span class="due" id="backup-due" title="Kein Backup in den letzten sieben Tagen" hidden>●</span> ▾</summary>
        <div class="menu-panel menu-right">
          <nav>
            <a href="/api/synopsis/backup.zip" download data-download="backup" title="Alle Daten und Bilder als eine Zip-Datei; an einem sicheren Ort aufbewahren">Backup herunterladen</a>
            <a href="/api/synopsis/export.xlsx" download data-download="xlsx" title="Die Diagramme als Excel-Tabelle im Layout der Original-Tabelle">Excel-Export</a>
            <a href="#/data" data-route="data" data-browser-only hidden title="Backup laden, leer beginnen, Speicher dieses Browsers">Daten in diesem Browser …</a>
          </nav>
          <p class="small muted" id="backup-note"></p>
        </div>
      </details>
      <button class="help-button" data-open="help" title="Hilfe und Tastenkürzel (?)">?</button>
    </div>
    <nav class="subnav" data-area="synopsis" aria-label="Seiten der Synopse">
      <a href="#/synopsis" data-route="synopsis/" title="Übersicht und Einstiege">Start</a>
      <a href="#/synopsis/manuscripts" data-route="synopsis/manuscripts synopsis/manuscript" title="Tabelle der Handschriften; eine Handschrift mit allen ihren Diagrammen">Handschriften</a>
      <a href="#/synopsis/select" data-route="synopsis/select" title="Diagrammstellen nach Buch und Kapitel wählen">Stellen wählen</a>
      <a href="#/synopsis/view" data-route="synopsis/view synopsis/item" title="Die Diagramme gewählter Stellen oder Handschriften nebeneinander (zuletzt gezeigte Auswahl)">Synopse</a>
      <a href="#/synopsis/overview" data-route="synopsis/overview" title="Handschriften mal Stellen: welches Schema, fehlt, nicht geprüft">Überblick</a>
      <a href="#/synopsis/search" data-route="synopsis/search" title="In Kommentaren, Händen, Tags und im Text suchen">Suche</a>
      <span class="sep" aria-hidden="true"></span>
      <a href="#/synopsis/stats" data-route="synopsis/stats" title="Wie oft welches Schema vorkommt">Statistik</a>
      <a href="#/synopsis/history" data-route="synopsis/history" title="Jede Änderung, mit Rückgängig">Verlauf</a>
      <span class="sep" aria-hidden="true"></span>
      <a href="#/synopsis/tags" data-route="synopsis/tags" title="Schlagwörter der Diagramme verwalten">Tags</a>
      <a href="#/synopsis/settings" data-route="synopsis/settings" title="Felder von Handschriften und Diagrammen benennen, ordnen, ausblenden; eigene Felder">Einstellungen</a>
    </nav>
    <nav class="subnav" data-area="workbench" aria-label="Seiten der Werkbank" hidden>
      <a href="#/library" data-route="library page" title="Handschriften und ihre Seiten; Hochladen, PDF, IIIF-Import">Bibliothek</a>
      <a href="#/snippets" data-route="snippets" title="Alle ausgeschnittenen Figuren, nach Tags gefiltert (zuletzt gezeigte Auswahl)">Ausschnitte</a>
      <a href="#/edition" data-route="edition chapter" title="Die Figuren in der Ordnung des Werks, Kapitel mal Handschriften">Edition</a>
      <a href="#/groups" data-route="groups" title="Dieselbe Figur in mehreren Handschriften">Figurengruppen</a>
      <span class="sep" aria-hidden="true"></span>
      <a href="#/tags" data-route="tags" title="Tag-Vokabular der Werkbank">Tags der Werkbank</a>
    </nav>
  </header>
  <main id="view"></main>
  <dialog id="dialog"></dialog>
  <datalist id="taglist"></datalist>
  <!-- the scripts of the front end, in this order (the browser version reads this list, web/src/main.ts) -->
  <script src="app.js"><\/script>
  <script src="workbench.js"><\/script>
  <script src="synopsis-cards.js"><\/script>
  <script src="synopsis-detail.js"><\/script>
  <script src="synopsis-dialogs.js"><\/script>
  <script src="synopsis-pages.js"><\/script>
  <script src="synopsis-settings.js"><\/script>
  <script src="tables.js"><\/script>
  <script src="plugins.js"><\/script>
</body>
</html>
`,x=e=>String(e).replace(/[&<>"]/g,e=>({"&":`&amp;`,"<":`&lt;`,">":`&gt;`,'"':`&quot;`})[e]),S=e=>`${(e/1e6).toFixed(1)} MB`,C=()=>window.figures;async function w(){let e=await navigator.storage.persisted(),t=await navigator.storage.estimate();return{persisted:e,usage:t.usage??0,quota:t.quota??0}}async function T(){let{bytes:e}=await i(`exportBackup`),t=document.createElement(`a`);t.href=URL.createObjectURL(new Blob([e],{type:`application/zip`})),t.download=`synopse-backup-${new Date().toISOString().slice(0,10)}.zip`,t.click(),setTimeout(()=>URL.revokeObjectURL(t.href),1e4),C()?.noteBackup()}async function E(n,r=``,a=!1){let[o,s]=await Promise.all([i(`status`),w()]),c=o.counts;n.innerHTML=`
    <h1>Daten</h1>
    <p class="muted">Dieses Programm läuft ganz im Browser. Es gibt keinen Server: Daten und Bilder liegen nur in diesem Browser, bis sie als Backup-Datei gespeichert werden.</p>
    ${r?`<p class="${a?`error`:``}" style="${a?``:`color:#1b6d3a`}">${x(r)}</p>`:``}
    <div class="card"><h2>Daten in diesem Browser</h2>
      ${o.hasData?`<table class="list"><tbody>
        <tr><td>Diagramme</td><td>${c.items}</td></tr><tr><td>Handschriften</td><td>${c.manuscripts}</td></tr>
        <tr><td>Diagrammstellen</td><td>${c.loci}</td></tr><tr><td>Bilddateien</td><td>${c.images}</td></tr>
        <tr><td>Seiten der Werkbank</td><td>${c.pages}</td></tr><tr><td>Ausschnitte der Werkbank</td><td>${c.snippets}</td></tr>
        <tr><td>Programmversion</td><td>${x(o.programVersion)} (Daten zuletzt mit ${x(o.dataVersion??`unbekannt`)})</td></tr></tbody></table>`:`<p><strong>Noch keine Daten.</strong> Eine Backup-Datei (Zip) laden oder leer beginnen (zum Beispiel für die Werkbank: Handschriften und Seiten selbst anlegen).</p>
        <p><button id="empty">Leer beginnen</button></p>`}
      <p><label>Backup laden: <input type="file" id="file" accept=".zip,application/zip"></label>
        </p>
      ${o.hasData?`<p class="muted small">Beim Laden werden die vorhandenen Daten und Bilder ersetzt. Von der Datenbank wird vorher eine Kopie angelegt; die Bilder werden nicht kopiert, darum vorher ein Backup herunterladen.</p>
      <p><button id="export" class="primary">Backup herunterladen</button> <button id="wipe">Alle Daten in diesem Browser löschen</button></p>
      <p class="muted small">${x(C()?.backupText()??``)}</p>`:``}
    </div>
    <div class="card"><h2>Speicher</h2>
      <p>Belegt: ${S(s.usage)} von ${S(s.quota)}. Dauerhaft gesichert: <strong>${s.persisted?`ja`:`nein`}</strong>.</p>
      <p class="muted small">${t()===`follower`?`Das Programm ist auch in einem anderen Tab geöffnet; dieser Tab arbeitet über ihn. Wird der andere Tab geschlossen, übernimmt dieser.`:`Weitere Tabs mit dieser Adresse arbeiten mit denselben Daten (zum Beispiel ein Diagramm „in neuem Fenster“).`}</p>
      ${s.persisted?``:`<p><button id="persist">Browser bitten, die Daten dauerhaft zu behalten</button>
        <span class="muted small">Ohne diese Zusage kann ein Browser Daten löschen, wenn der Platz knapp wird (Safari auch nach 7 Tagen ohne Besuch). Ein Backup schützt in jedem Fall.</span></p>`}
    </div>
    ${o.snapshots.length?`<div class="card"><h2>Kopien der Datenbank</h2><p class="muted small">Automatisch vor einer neuen Programmversion und vor dem Laden eines Backups (die letzten fünf).</p>
      <ul>${o.snapshots.map(e=>`<li>${x(e)}</li>`).join(``)}</ul></div>`:``}`;let l=async t=>{if(!o.hasData||confirm(`Die vorhandenen Daten und Bilder in diesem Browser werden durch das Backup ersetzt. Fortfahren?`)){n.insertAdjacentHTML(`afterbegin`,`<p class="muted">Backup wird geladen …</p>`);try{e(),await i(`importBackup`,{bytes:t},[t]),C()?.noteBackup(),location.hash=`#/synopsis`}catch(e){await E(n,`Das Backup konnte nicht geladen werden. ${u(e)}`,!0)}}};document.getElementById(`file`)?.addEventListener(`change`,async e=>{let t=e.target.files?.[0];t&&await l(await t.arrayBuffer())}),document.getElementById(`dev`)?.addEventListener(`click`,async()=>l(await(await fetch(`/dev-data/backup.zip`)).arrayBuffer())),document.getElementById(`export`)?.addEventListener(`click`,()=>T()),document.getElementById(`empty`)?.addEventListener(`click`,async()=>{try{await i(`createEmpty`),location.hash=`#/library`}catch(e){await E(n,`Leer beginnen ist nicht gelungen. ${u(e)}`,!0)}}),document.getElementById(`wipe`)?.addEventListener(`click`,async()=>{if(confirm(`Alle Daten und Bilder in diesem Browser löschen? Das kann nicht rückgängig gemacht werden. Ist ein Backup vorhanden?`)){e();try{await i(`wipe`)}catch(e){await E(n,`Die Daten konnten nicht gelöscht werden. ${u(e)}`,!0);return}await E(n,`Alle Daten gelöscht.`)}}),document.getElementById(`persist`)?.addEventListener(`click`,async()=>{await navigator.storage.persist(),await E(n)})}var D=`modulepreload`,O=function(e,t){return new URL(e,t).href},k={},A=function(e){return e.pathname.endsWith(`.css`)},j=function(e,t,n){if(t in e)return e[t];let r=n();if(!r){e[t]=void 0;return}let i=r.then(()=>{e[t]=void 0},n=>{throw e[t]=void 0,n});return e[t]=i,i},M=function(e,t,n){let r=Promise.resolve();if(t&&t.length>0){let e,i=document.querySelector(`meta[property=csp-nonce]`),a=i?.nonce||i?.getAttribute(`nonce`);function o(e){return Promise.all(e.map(e=>Promise.resolve(e).then(e=>({status:`fulfilled`,value:e}),e=>({status:`rejected`,reason:e}))))}function s(e){return import.meta.resolve?new URL(import.meta.resolve(e)):new URL(e,import.meta.url)}r=o(t.map(t=>{t=O(t,n);let r=s(t),i=A(r);return j(k,r.href,()=>{if(e===void 0){e={all:new Set,styles:new Set};let t=document.getElementsByTagName(`link`);for(let n=t.length-1;n>=0;n--){let r=t[n];e.all.add(r.href),r.rel===`stylesheet`&&e.styles.add(r.href)}}if((i?e.styles:e.all).has(r.href))return;let t=document.createElement(`link`);if(t.rel=i?`stylesheet`:D,i||(t.as=`script`),t.crossOrigin=``,t.href=r.href,a&&t.setAttribute(`nonce`,a),document.head.appendChild(t),i)return new Promise((e,n)=>{let i=a=>{t.removeEventListener(`load`,i),t.removeEventListener(`error`,i),a.type===`error`?n(Error(`Unable to preload CSS for ${r}`)):e(a)};t.addEventListener(`load`,i),t.addEventListener(`error`,i)})})}).filter(e=>e!==void 0))}function i(e){let t=new Event(`vite:preloadError`,{cancelable:!0});if(t.payload=e,window.dispatchEvent(t),!t.defaultPrevented)throw e}return r.then(t=>{for(let e of t||[])e.status===`rejected`&&i(e.reason);return e().catch(i)})},N=200;async function P(e){let t=await M(()=>import(`./pdf-YwugTw7Y.js`),[],import.meta.url);t.GlobalWorkerOptions.workerSrc=new URL(new URL(`pdf.worker.min-CIqJB0yW.mjs`,import.meta.url).href,``+import.meta.url).toString();let n=await t.getDocument({data:new Uint8Array(await e.arrayBuffer())}).promise,r=e.name.replace(/\.pdf$/i,``),i=[];try{for(let e=1;e<=n.numPages;e++){let t=await n.getPage(e),a=t.getViewport({scale:N/72}),o=document.createElement(`canvas`);o.width=Math.round(a.width),o.height=Math.round(a.height);let s=o.getContext(`2d`);s.fillStyle=`#fff`,s.fillRect(0,0,o.width,o.height),await t.render({canvasContext:s,viewport:a,canvas:o}).promise;let c=await new Promise((e,t)=>o.toBlob(n=>n?e(n):t(Error(`cannot draw the page`)),`image/jpeg`,.92));i.push(new File([c],`${r} p${e}.jpg`,{type:`image/jpeg`}))}}finally{await n.cleanup()}return i}async function F(e){if(![...e.values()].some(e=>e instanceof File&&/\.pdf$/i.test(e.name)))return e;let t=new FormData;for(let[n,r]of e.entries())if(r instanceof File&&/\.pdf$/i.test(r.name))for(let e of await P(r))t.append(n,e);else t.append(n,r);return t}var I=window,L=Object.assign({"../../src/figures/static/app.js":f,"../../src/figures/static/coding-canvas.js":r,"../../src/figures/static/coding-core.js":n,"../../src/figures/static/coding-panels.js":d,"../../src/figures/static/coding.js":a,"../../src/figures/static/synopsis-cards.js":p,"../../src/figures/static/synopsis-detail.js":m,"../../src/figures/static/synopsis-dialogs.js":h,"../../src/figures/static/synopsis-pages.js":g,"../../src/figures/static/synopsis-settings.js":_,"../../src/figures/static/tables.js":v,"../../src/figures/static/workbench.js":y}),R=e=>[...e.querySelectorAll(`script[src]`)].map(e=>e.getAttribute(`src`)).filter(e=>e!==`plugins.js`).map(e=>{let t=L[`../../src/figures/static/${e}`];if(t===void 0)throw Error(`missing script ${e}`);return t}),z=(e,t)=>URL.createObjectURL(new Blob([e],{type:t})),B=async(e,t,n,r)=>l(e,t,n,r&&await F(r));function V(e,t,n){let r=document.createElement(`a`);r.href=z(e,t),r.download=n,r.click(),setTimeout(()=>URL.revokeObjectURL(r.href),1e4)}var H=e=>(I.figures?.notify??alert)(e),U=!1,W=new Map;I.figuresHost={api:async(e,t={})=>(await B(t.method??`GET`,`/api`+e,t.body,t.form)).json,imageUrl(e){return e.startsWith(`/api/pages/`)?(W.has(e)||W.set(e,B(`GET`,e).then(e=>z(e.bytes,e.contentType),t=>{throw W.delete(e),t})),W.get(e)):B(`GET`,e).then(e=>z(e.bytes,e.contentType))},async download(e){try{let t=await B(`GET`,e);V(t.bytes,t.contentType,t.filename??(e.includes(`export.zip`)?`figures-export.zip`:e.split(`/`).pop().split(`?`)[0]))}catch(e){H(e.message)}},async gate(e){return U||=(await i(`status`)).hasData,!U&&e!==`data`?`#/data`:null}},I.synopsisHost={pictureUrl:(e,t)=>s(e,t),async editionImageUrl(e){let t=await c(`GET`,`/api/synopsis/editions/${e}/image`);if(t.status!==200||!t.bytes)throw Error(`no image`);return z(t.bytes,t.contentType)},async download(e){e===`backup`?await T():e===`xlsx`?await I.figuresHost.download(`/api/synopsis/export.xlsx`):H(`Unbekannter Download: ${e}`)}},window.addEventListener(`hashchange`,()=>{U=!1}),window.addEventListener(`figures:data-replaced`,()=>{W.clear(),U=!1,I.figures?.route&&!location.hash.startsWith(`#/data`)&&I.figures.route()}),(async()=>{let e=new DOMParser().parseFromString(b,`text/html`).body,t=R(e);e.querySelectorAll(`script`).forEach(e=>e.remove()),e.querySelectorAll(`[data-browser-only]`).forEach(e=>e.removeAttribute(`hidden`)),document.body.className=e.className,document.body.innerHTML=e.innerHTML;try{U=(await i(`start`)).hasData}catch(e){o(document.getElementById(`view`),e);return}for(let e of t){let t=document.createElement(`script`);t.textContent=e,document.body.append(t)}I.figures.routes.data=()=>E(document.getElementById(`view`))})();