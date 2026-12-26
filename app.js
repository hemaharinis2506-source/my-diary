import * as store from "./store.js";
import { MOODS, moodById, doodle, doodlesFor } from "./doodles.js";

// ---------------- helpers ----------------
const $ = (s, r = document) => r.querySelector(s);
const app = $("#app");
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const pad = n => String(n).padStart(2, "0");
const todayStr = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const parseDate = s => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
const fmtLong = s => parseDate(s).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
const fmtDay = s => parseDate(s).toLocaleDateString("en-GB", { weekday: "long" });
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const hashNum = s => { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h); };
let toastT;
function toast(msg, ms = 2600) { const t = $("#toast"); t.textContent = msg; t.classList.add("show"); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("show"), ms); }

const I = {
  book: '<path d="M4 5a2 2 0 0 1 2-2h12v18H6a2 2 0 0 1-2-2zM4 17a2 2 0 0 1 2-2h12"/>',
  cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
  pen: '<path d="M4 20l4-1 11-11-3-3L5 16zM14 6l3 3"/>',
  print: '<path d="M6 9V3h12v6M6 18H4v-7h16v7h-2M7 14h10v7H7z"/>',
  more: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
  left: '<path d="M15 5l-7 7 7 7"/>', right: '<path d="M9 5l7 7-7 7"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
  photo: '<rect x="3" y="5" width="18" height="15" rx="2"/><circle cx="9" cy="11" r="2"/><path d="M21 17l-5-5-8 8"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>', edit: '<path d="M4 20l4-1 11-11-3-3L5 16z"/>'
};
const icon = n => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[n]}</svg>`;

// ---------------- state ----------------
const S = { user: null, settings: null, entries: [], idx: -1, unlocked: false, view: "", loaded: false, hiddenAt: 0 };
let unwatch = null;
const sortEntries = a => a.sort((x, y) => x.date === y.date ? (x.created || 0) - (y.created || 0) : x.date < y.date ? -1 : 1);

// ---------------- boot ----------------
store.init(onUser).catch(err => {
  console.error(err);
  app.innerHTML = `<div class="stage"><p class="hint">Sorry, the diary couldn't connect. Please check your internet and refresh.</p></div>`;
});

async function onUser(u) {
  S.user = u;
  if (unwatch) { unwatch(); unwatch = null; }
  if (!u) return renderSignIn();
  try { S.settings = await store.loadSettings(); }
  catch (e) { console.error(e); S.settings = null; toast("Couldn't load your settings. Check your internet."); }
  if (!S.settings?.coverStyle) return renderSetup(true);
  startWatching();
  if (S.settings.lock && !S.unlocked) return renderLock();
  renderCover();
}

function startWatching() {
  S.loaded = false;
  unwatch = store.watchEntries((list, meta) => {
    const curId = S.entries[S.idx]?.id;
    S.entries = sortEntries(list);
    const first = !S.loaded; S.loaded = true;
    if (first) { S.idx = S.entries.length - 1; recoverDrafts(); }
    else if (curId) { const i = S.entries.findIndex(e => e.id === curId); if (i >= 0) S.idx = i; }
    if (S.idx >= S.entries.length) S.idx = S.entries.length - 1;
    if (S.view === "read") renderRead(false);
  }, err => { console.error(err); toast("Couldn't reach your diary. Your writing is kept on this device until you're back online."); });
}

// Unsent writing kept on this device is re-saved, so nothing typed is ever lost.
function recoverDrafts() {
  try {
    for (const k of Object.keys(localStorage)) {
      if (!k.startsWith("draft-" + S.user.uid + "-")) continue;
      const d = JSON.parse(localStorage.getItem(k));
      const cur = S.entries.find(e => e.id === d.id);
      if (!cur || (d.updated || 0) > (cur.updated || 0)) store.saveEntry(d).then(() => localStorage.removeItem(k)).catch(() => {});
      else localStorage.removeItem(k);
    }
  } catch { /* storage not available */ }
}

document.addEventListener("visibilitychange", () => {
  if (document.hidden) S.hiddenAt = Date.now();
  else if (S.settings?.lock && S.unlocked && Date.now() - S.hiddenAt > 5 * 60 * 1000) { flushSave(); S.unlocked = false; renderLock(); }
});

// ---------------- sign in ----------------
function renderSignIn() {
  S.view = "signin";
  const notReady = store.mode === "none";
  app.innerHTML = `<div class="stage">
    <div class="cover kraft">${coverInner({ coverStyle: "kraft", coverName: "My Diary" }, "your little book of days")}</div>
    <button class="btn" id="go" ${notReady ? "disabled" : ""}>${googleG()} Sign in with Google</button>
    <p class="signin-note">${notReady ? "This diary isn't connected to Google yet." : "Each person who signs in gets their own private diary. Nobody else can read it."}</p>
  </div>`;
  $("#go").onclick = async () => {
    try { await store.signIn(); } catch (e) { console.error(e); toast("Sign in didn't work. Please try again."); }
  };
}
const googleG = () => `<svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>`;

// ---------------- covers ----------------
const SWATCHES = ["#111111", "#4A2E1E", "#7A5236", "#C39A6B", "#E3D5F5", "#F2CFCF", "#C8EAD9", "#FFD3B6", "#D2E4F6", "#2F3E5C", "#6B2D3A", "#3D5A45"];
function babysBreath() {
  const dots = [[30, 14], [22, 20], [38, 22], [16, 30], [44, 30], [27, 28], [34, 34], [20, 40], [40, 42]];
  return `<svg width="70" height="110" viewBox="0 0 60 100" aria-hidden="true"><path d="M30 98C30 70 28 50 30 30M30 60L20 40M30 50l10-8M30 40l-8-12M30 36l6-14" stroke="#8C9A6B" stroke-width="1.6" fill="none"/>${dots.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.2" fill="#FFFDF7" stroke="#E7E0D0" stroke-width=".8"/>`).join("")}</svg>`;
}
function coverInner(s, sub = "") {
  const name = esc(s.coverName || "My Diary");
  const label = `<div class="label"><b>${name}</b>${sub ? `<small>${esc(sub)}</small>` : ""}</div>`;
  if (s.coverStyle === "doodle") {
    const names = ["heart", "star", "flower", "sun", "moon", "butterfly", "bow", "sparkle", "leaf", "cup", "note", "letter", "cake", "paw"];
    const cols = ["#F6C6D2", "#E3D5F5", "#C8EAD9", "#FFD3B6", "#D2E4F6", "#FFE3A0"];
    const spots = names.map((n, i) => {
      const x = (i % 4) * 25 + 4 + (i * 7 % 9), y = Math.floor(i / 4) * 24 + 3 + (i * 5 % 8);
      return `<span style="left:${x}%;top:${y}%;transform:rotate(${(i * 37 % 50) - 25}deg)">${doodle(n, cols[i % cols.length], 44)}</span>`;
    }).join("");
    return `<div class="scatter">${spots}</div><div class="spine"></div><div class="band"></div>${label}`;
  }
  if (s.coverStyle === "solid") return `<div class="stitch"></div><div class="spine"></div><div class="band"></div>${label}`;
  return `<div class="news"></div><div class="ging"></div><div class="spine"></div><div class="band"></div>
    <span class="deco" style="right:56px;top:46%">${babysBreath()}</span>
    <span class="deco" style="left:40px;bottom:6%;transform:rotate(-12deg)">${doodle("leaf", "#C8EAD9", 46)}</span>
    <span class="deco" style="right:60px;bottom:8%;transform:rotate(10deg)">${doodle("flower", "#F6C6D2", 40)}</span>${label}`;
}
const coverStyleAttr = s => s.coverStyle === "solid" ? ` style="background-color:${esc(s.coverColor || "#111111")}"` : "";

function renderCover() {
  S.view = "cover";
  const s = S.settings;
  app.innerHTML = `<div class="stage">${deskProps()}
    <div class="lying" id="ly">
      <button class="cover ${esc(s.coverStyle)}" id="cv"${coverStyleAttr(s)} aria-label="Open your diary">${coverInner(s)}</button>
      <button class="ribbon" id="rb" title="Go to my latest page"><span>Go to my latest page</span></button>
    </div>
    <p class="hint">Tap the cover to open, or pull the ribbon for your latest page</p>
  </div>`;
  const open = () => {
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    S.idx = S.entries.length - 1;
    $("#ly").classList.add("rise");
    setTimeout(() => $("#cv").classList.add("opening"), reduce ? 0 : 420);
    setTimeout(() => renderRead(true), reduce ? 0 : 1150);
  };
  $("#cv").onclick = open;
  $("#rb").onclick = open;
}

function deskProps() {
  return `<span class="prop pencil" aria-hidden="true"></span>
    <span class="prop mug" aria-hidden="true"><svg width="120" height="120" viewBox="0 0 120 120"><circle cx="56" cy="60" r="44" fill="#F7EFE1"/><circle cx="56" cy="60" r="35" fill="#6B3F22"/><circle cx="56" cy="60" r="35" fill="none" stroke="#4A2A16" stroke-width="3"/><path d="M98 48q18 12 0 26" fill="none" stroke="#F7EFE1" stroke-width="9" stroke-linecap="round"/><ellipse cx="46" cy="50" rx="10" ry="5" fill="#8C5A36" opacity=".6"/></svg></span>`;
}
function goLatest() {
  if (!S.entries.length) return;
  const last = S.entries.length - 1;
  if (S.idx === last) return toast("This is your latest page");
  if (S.idx === last - 1) return turn(1);
  S.idx = last; renderRead(false, 1); window.scrollTo({ top: 0 });
}

// ---------------- setup (first time, and "change cover") ----------------
function renderSetup(first) {
  S.view = "setup";
  const draft = { coverName: S.settings?.coverName || (S.user.name ? S.user.name.split(" ")[0] + "'s Diary" : "My Diary"), coverStyle: S.settings?.coverStyle || "kraft", coverColor: S.settings?.coverColor || "#111111" };
  const draw = () => {
    app.innerHTML = `<div class="stage"><div class="setup"><div class="panel">
      <h2>${first ? "Make your diary" : "Change your cover"}</h2>
      <label class="cap" for="cn"><b>Name on your cover</b></label>
      <input class="field" id="cn" maxlength="40" value="${esc(draft.coverName)}">
      <h3>Choose a cover</h3>
      <div class="covers">${[["doodle", "Doodle"], ["kraft", "Aesthetic"], ["solid", "Plain colour"]].map(([k, t]) =>
        `<button class="opt" data-k="${k}" aria-pressed="${draft.coverStyle === k}"><div class="cover ${k}"${k === "solid" ? ` style="background-color:${esc(draft.coverColor)}"` : ""}>${coverInner({ ...draft, coverStyle: k })}</div><span class="t">${t}</span></button>`).join("")}</div>
      <div id="sw" ${draft.coverStyle === "solid" ? "" : "hidden"}><h3>Cover colour</h3><div class="swatches">${SWATCHES.map(c => `<button data-c="${c}" style="background:${c}" aria-label="Colour ${c}" aria-pressed="${draft.coverColor === c}"></button>`).join("")}<label class="muted">Any colour <input type="color" id="cc" value="${esc(draft.coverColor)}"></label></div></div>
      <div class="edit-actions">${first ? "<span></span>" : `<button class="btn soft" id="cancel">Cancel</button>`}<button class="btn" id="save">${first ? "Start my diary" : "Save cover"}</button></div>
    </div></div></div>`;
    $("#cn").oninput = e => { draft.coverName = e.target.value; app.querySelectorAll(".covers .label b").forEach(b => b.textContent = draft.coverName || "My Diary"); };
    app.querySelectorAll(".covers .opt").forEach(b => b.onclick = () => { draft.coverStyle = b.dataset.k; draw(); });
    app.querySelectorAll(".swatches button").forEach(b => b.onclick = () => { draft.coverColor = b.dataset.c; draw(); });
    $("#cc").oninput = e => { draft.coverColor = e.target.value; app.querySelector(".covers .solid").style.backgroundColor = draft.coverColor; };
    $("#cc").onchange = () => draw();
    if ($("#cancel")) $("#cancel").onclick = () => renderRead(false);
    $("#save").onclick = async () => {
      draft.coverName = draft.coverName.trim() || "My Diary";
      try {
        await store.saveSettings(draft);
        S.settings = { ...(S.settings || {}), ...draft };
        if (first) { startWatching(); S.unlocked = true; renderCover(); } else { toast("Cover saved"); renderRead(false); }
      } catch (e) { console.error(e); toast("Couldn't save. Check your internet and try again."); }
    };
  };
  draw();
}

// ---------------- reading the diary ----------------
function bar() {
  return `<header class="bar">
    <button class="icon-btn" id="b-cover" title="Close diary">${icon("book")}<span class="label">Cover</span></button>
    <span class="title">${esc(S.settings.coverName)}</span>
    <button class="icon-btn" id="b-cal" title="Calendar">${icon("cal")}<span class="label">Calendar</span></button>
    <button class="icon-btn" id="b-search" title="Search">${icon("search")}<span class="label">Search</span></button>
    <button class="icon-btn" id="b-new" title="Write">${icon("pen")}<span class="label">Write</span></button>
    <button class="icon-btn" id="b-print" title="Print or PDF">${icon("print")}<span class="label">PDF</span></button>
    <button class="icon-btn" id="b-more" title="More">${icon("more")}<span class="label">More</span></button>
  </header>`;
}
function wireBar() {
  $("#b-cover").onclick = () => { flushSave(); renderCover(); };
  $("#b-cal").onclick = openCalendar;
  $("#b-search").onclick = openSearch;
  $("#b-new").onclick = () => renderEdit(null);
  $("#b-print").onclick = openPrint;
  $("#b-more").onclick = openMore;
}

function doodleLayer(e) {
  const spots = [["right:14px;top:110px", 52], ["right:26px;bottom:60px", 58], ["left:18px;bottom:16px", 46]];
  return doodlesFor(e).map((d, i) => {
    const r = (hashNum(e.id + i) % 40) - 20;
    return `<span class="dd" style="${spots[i][0]};transform:rotate(${r}deg)">${doodle(d.name, d.color, spots[i][1])}</span>`;
  }).join("");
}
function moodTag(e) {
  const m = moodById(e.mood);
  if (!m) return "";
  return `<span class="moodtag" style="background:${m.color}">${doodle(m.doodles[0], "#fff8", 28)} Today I feel ${esc(m.label.toLowerCase())}</span>`;
}
function entryHTML(e, forPrint = false) {
  return `<div class="page-top"><span class="datetag">${esc(fmtLong(e.date))}<small>${esc(fmtDay(e.date))}</small></span>${moodTag(e)}</div>
    <div class="dear">Dear diary,</div>
    <p class="entry-text ruled">${esc(e.text || "")}</p>
    ${e.photos?.length ? `<div class="photos">${e.photos.map(p => `<figure class="polaroid" style="margin:0"><img data-ph="${esc(p)}" alt="Photo"></figure>`).join("")}</div>` : ""}
    ${e.grateful ? `<div class="grateful"><b>Grateful for</b>${esc(e.grateful)}</div>` : ""}
    ${doodleLayer(e)}
    ${forPrint ? "" : `<span class="stamp">${esc(e.date.slice(0, 4))}</span>`}`;
}
async function fillPhotos(root) {
  for (const img of root.querySelectorAll("img[data-ph]")) {
    const id = img.dataset.ph;
    store.getPhoto(id).then(src => { if (src && src.startsWith("data:image/")) img.src = src; }).catch(() => {});
  }
}

function renderRead(fresh, dir) {
  S.view = "read";
  const e = S.entries[S.idx];
  const n = S.entries.length;
  app.innerHTML = `${bar()}<main class="desk">
    <div class="book"><div class="edges"></div>${e ? `<button class="ribbon" id="rb" title="Go to my latest page"><span>Go to my latest page</span></button>` : ""}
      <article class="sheet ${fresh || dir ? "enter" : ""}" id="sheet">${!S.loaded ? `<div class="empty"><p>Finding your pages…</p></div>` : e ? entryHTML(e) : `<div class="empty">${doodle("sparkle", "#FFE3A0", 70)}<h2>Your first page</h2><p>is waiting for you. Write about today, or any day you remember.</p><button class="btn" id="first">${icon("pen")} Write a page</button></div>`}</article>
    </div>
    ${e ? `<nav class="page-nav">
      <button class="btn soft" id="prev" ${S.idx <= 0 ? "disabled" : ""}>${icon("left")} Earlier</button>
      <span class="count">page ${S.idx + 1} of ${n}</span>
      <button class="btn soft" id="edit">${icon("edit")} Edit</button>
      <button class="btn soft" id="next" ${S.idx >= n - 1 ? "disabled" : ""}>Later ${icon("right")}</button>
    </nav>` : ""}
  </main>`;
  wireBar();
  if ($("#first")) $("#first").onclick = () => renderEdit(null);
  if (!e) return;
  fillPhotos($("#sheet"));
  $("#sheet").querySelectorAll("img[data-ph]").forEach(img => img.onclick = () => img.src && viewPhoto(img.src));
  $("#prev").onclick = () => turn(-1);
  $("#next").onclick = () => turn(1);
  $("#edit").onclick = () => renderEdit(e);
  $("#rb").onclick = goLatest;
  let sx = 0, sy = 0;
  const sh = $("#sheet");
  sh.addEventListener("touchstart", ev => { sx = ev.touches[0].clientX; sy = ev.touches[0].clientY; }, { passive: true });
  sh.addEventListener("touchend", ev => {
    const dx = ev.changedTouches[0].clientX - sx, dy = ev.changedTouches[0].clientY - sy;
    if (Math.abs(dx) > 70 && Math.abs(dy) < 50) turn(dx < 0 ? 1 : -1);
  });
}
let turning = false;
// The page curls over the spiral binding like a real page.
function turn(d) {
  const ni = S.idx + d;
  if (turning || ni < 0 || ni >= S.entries.length) return;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce) { S.idx = ni; renderRead(false); return; }
  turning = true;
  const old = $("#sheet");
  const pos = { top: old.offsetTop, left: old.offsetLeft, width: old.offsetWidth, height: old.offsetHeight };
  const flip = (html, cls) => {
    const f = document.createElement("article");
    f.className = "sheet flip " + cls;
    f.style.cssText = `top:${pos.top}px;left:${pos.left}px;width:${pos.width}px;min-height:${pos.height}px`;
    f.innerHTML = html;
    $(".book").append(f);
    fillPhotos(f);
    return f;
  };
  const done = () => { turning = false; window.scrollTo({ top: 0, behavior: "smooth" }); };
  if (d > 0) {
    const oldHTML = old.innerHTML;
    S.idx = ni; renderRead(false);
    $("#sheet").classList.add("under");
    const f = flip(oldHTML, "curl-next");
    f.addEventListener("animationend", () => { f.remove(); done(); }, { once: true });
  } else {
    old.classList.add("under");
    const f = flip(entryHTML(S.entries[ni]), "curl-prev");
    f.addEventListener("animationend", () => { S.idx = ni; renderRead(false); done(); }, { once: true });
  }
  setTimeout(() => { if (turning) { turning = false; if (S.idx !== ni) { S.idx = ni; renderRead(false); } } }, 1500);
}
document.addEventListener("keydown", ev => {
  if (S.view !== "read" || $(".scrim") || /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)) return;
  if (ev.key === "ArrowLeft") turn(-1);
  if (ev.key === "ArrowRight") turn(1);
});
function jumpTo(id) { const i = S.entries.findIndex(e => e.id === id); if (i >= 0) { S.idx = i; closePanel(); renderRead(false, 1); } }

function viewPhoto(src) {
  const v = document.createElement("div");
  v.className = "viewer"; v.innerHTML = `<img alt="Photo">`; v.firstChild.src = src;
  v.onclick = () => v.remove();
  document.body.append(v);
}

// ---------------- writing ----------------
let cur = null, saveT = null, saving = Promise.resolve();
function setSaveState(t) { const el = $("#ss"); if (el) el.textContent = t; }
function draftKey(e) { return "draft-" + S.user.uid + "-" + e.id; }
function hasContent(e) { return !!(e.text?.trim() || e.grateful?.trim() || e.photos?.length || e.mood); }
function queueSave() {
  if (!cur) return;
  cur.updated = Date.now();
  try { localStorage.setItem(draftKey(cur), JSON.stringify(cur)); } catch { }
  setSaveState("Saving…");
  clearTimeout(saveT);
  saveT = setTimeout(doSave, 900);
}
function doSave() {
  clearTimeout(saveT); saveT = null;
  if (!cur || !hasContent(cur)) { setSaveState(""); return saving; }
  const snap = { ...cur, photos: [...(cur.photos || [])] };
  saving = saving.then(() => store.saveEntry(snap)).then(() => {
    try { if (JSON.parse(localStorage.getItem(draftKey(snap)) || "{}").updated <= snap.updated) localStorage.removeItem(draftKey(snap)); } catch { }
    setSaveState("Saved ✓");
  }).catch(err => { console.error(err); setSaveState("Not saved yet: kept on this device, will retry"); setTimeout(() => queueSave(), 8000); });
  return saving;
}
function flushSave() { if (saveT) doSave(); stopDictation(); }

function renderEdit(entry) {
  flushSave();
  S.view = "edit";
  cur = entry ? { ...entry, photos: [...(entry.photos || [])] } : { id: newId(), date: todayStr(), mood: "", text: "", grateful: "", photos: [], created: Date.now(), updated: Date.now() };
  const isNew = !entry;
  app.innerHTML = `${bar()}<main class="desk"><div class="book"><div class="edges"></div><article class="sheet edit enter">
    <div class="row"><label class="sr" for="dt">Date</label><input type="date" id="dt" value="${esc(cur.date)}" max="${todayStr()}"><span class="muted">Any date, even years ago</span></div>
    <label class="cap">Today I feel</label>
    <div class="moods">${MOODS.map(m => `<button class="mood" data-m="${m.id}" aria-pressed="${cur.mood === m.id}" style="background:${m.color}">${doodle(m.doodles[0], "#fff8", 28)}${m.label}</button>`).join("")}</div>
    <div class="dear">Dear diary,</div>
    <div class="row"><button class="btn small soft mic" id="mic" hidden>${icon("mic")} Speak</button><span class="live" id="live"></span></div>
    <label class="sr" for="tx">Your diary page</label>
    <textarea class="write ruled" id="tx" placeholder="Write anything… what happened, how you felt, little things you want to remember.">${esc(cur.text)}</textarea>
    <label class="cap">Photos</label>
    <div class="photos" id="phs"></div>
    <label class="btn small soft" style="width:max-content">${icon("photo")} Add photos<input type="file" id="pf" accept="image/*" multiple hidden></label>
    <label class="cap" for="gr">Grateful for</label>
    <textarea class="write small ruled" id="gr" placeholder="Three little things…">${esc(cur.grateful)}</textarea>
    <div class="edit-actions">
      ${isNew ? `<button class="btn soft" id="cancel">Cancel</button>` : `<button class="btn danger" id="del">Tear out page</button>`}
      <span class="savestate" id="ss"></span>
      <button class="btn" id="done">Done</button>
    </div>
  </article></div></main>`;
  wireBar();
  const tx = $("#tx"), gr = $("#gr");
  const grow = t => { t.style.height = "auto"; t.style.height = t.scrollHeight + 4 + "px"; };
  [tx, gr].forEach(t => { grow(t); t.addEventListener("input", () => { grow(t); cur[t === tx ? "text" : "grateful"] = t.value; queueSave(); }); });
  $("#dt").onchange = e => { if (e.target.value) { cur.date = e.target.value; queueSave(); } };
  app.querySelectorAll(".mood").forEach(b => b.onclick = () => {
    cur.mood = cur.mood === b.dataset.m ? "" : b.dataset.m;
    app.querySelectorAll(".mood").forEach(x => x.setAttribute("aria-pressed", x.dataset.m === cur.mood));
    queueSave();
  });
  drawEditPhotos();
  $("#pf").onchange = async e => {
    const files = [...e.target.files]; e.target.value = "";
    for (const f of files) {
      try {
        setSaveState("Adding photo…");
        const data = await compress(f);
        const pid = newId();
        await store.savePhoto(pid, data, cur.id);
        cur.photos.push(pid); drawEditPhotos(); queueSave();
      } catch (err) { console.error(err); toast("Couldn't add that photo."); }
    }
  };
  setupDictation(tx);
  $("#done").onclick = async () => {
    stopDictation();
    await doSave();
    if (hasContent(cur)) {
      const id = cur.id;
      const i = S.entries.findIndex(x => x.id === id);
      if (i < 0) { S.entries.push({ ...cur }); sortEntries(S.entries); }
      else S.entries[i] = { ...cur };
      sortEntries(S.entries);
      S.idx = S.entries.findIndex(x => x.id === id);
    }
    cur = null; renderRead(false, 1);
  };
  if ($("#cancel")) $("#cancel").onclick = async () => {
    stopDictation();
    if (hasContent(cur)) { await doSave(); const id = cur.id; cur = null; const i = S.entries.findIndex(x => x.id === id); if (i >= 0) S.idx = i; }
    else cur = null;
    renderRead(false);
  };
  if ($("#del")) $("#del").onclick = () => confirmBox("Tear out this page?", "It will be gone for good, with its photos. If you might want it back one day, download a copy first from More.", "Tear it out", async () => {
    stopDictation(); clearTimeout(saveT); saveT = null;
    const e = cur; cur = null;
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const sh = $(".sheet"), bk = $(".book");
      const stub = document.createElement("div"); stub.className = "stub"; bk.append(stub);
      window.scrollTo({ top: 0, behavior: "smooth" });
      sh.classList.remove("enter"); sh.classList.add("tearing");
      await new Promise(r => setTimeout(r, 1000));
    }
    try {
      await store.deleteEntry(e.id);
      for (const p of e.photos || []) store.deletePhoto(p).catch(() => {});
      try { localStorage.removeItem(draftKey(e)); } catch { }
      S.entries = S.entries.filter(x => x.id !== e.id);
      S.idx = Math.min(S.idx, S.entries.length - 1);
      toast("Page torn out");
    } catch (err) { console.error(err); toast("Couldn't delete. Try again."); }
    renderRead(false);
  });
  if (isNew) tx.focus();
}
function drawEditPhotos() {
  const box = $("#phs"); if (!box) return;
  box.innerHTML = cur.photos.map(p => `<figure class="polaroid" style="margin:0"><img data-ph="${esc(p)}" alt="Photo"><button class="x" data-rm="${esc(p)}" aria-label="Remove photo">×</button></figure>`).join("");
  fillPhotos(box);
  box.querySelectorAll("[data-rm]").forEach(b => b.onclick = () => confirmBox("Remove this photo?", "", "Remove", () => {
    const id = b.dataset.rm;
    cur.photos = cur.photos.filter(x => x !== id); drawEditPhotos(); queueSave();
    store.deletePhoto(id).catch(() => {});
  }));
}
// Shrink photos so many years of them fit in the free plan.
async function compress(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    for (const [max, q] of [[1280, .75], [1024, .62], [800, .55]]) {
      const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement("canvas");
      c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      const d = c.toDataURL("image/jpeg", q);
      if (d.length < 700000) return d;
    }
    throw new Error("photo too large");
  } finally { URL.revokeObjectURL(url); }
}

// ---------------- voice typing ----------------
let rec = null, recOn = false;
function setupDictation(tx) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const mic = $("#mic");
  if (!SR) {
    $("#live").textContent = "Tip: tap the microphone on your keyboard to speak.";
    return;
  }
  mic.hidden = false;
  mic.onclick = () => recOn ? stopDictation() : startDictation(SR, tx);
}
function startDictation(SR, tx) {
  rec = new SR();
  rec.lang = "en-IN"; // Indian English understands Hindi and Tamil words and writes them in English letters
  rec.continuous = true; rec.interimResults = true;
  recOn = true;
  const mic = $("#mic"), live = $("#live");
  mic.classList.add("on"); mic.innerHTML = icon("mic") + " Listening… tap to stop";
  rec.onresult = ev => {
    let interim = "";
    for (let i = ev.resultIndex; i < ev.results.length; i++) {
      const r = ev.results[i];
      if (r.isFinal) {
        let t = r[0].transcript.trim();
        if (!t) continue;
        const v = tx.value;
        const sep = !v || /\s$/.test(v) ? "" : " ";
        if (!v || /[.!?]\s*$/.test(v)) t = t[0].toUpperCase() + t.slice(1);
        tx.value = v + sep + t;
        tx.dispatchEvent(new Event("input"));
      } else interim += r[0].transcript;
    }
    live.textContent = interim;
  };
  rec.onerror = ev => { if (ev.error === "not-allowed" || ev.error === "service-not-allowed") { toast("Please allow the microphone to speak your diary."); stopDictation(); } };
  rec.onend = () => { if (recOn) { try { rec.start(); } catch { stopDictation(); } } };
  try { rec.start(); } catch { stopDictation(); }
}
function stopDictation() {
  recOn = false;
  try { rec?.stop(); } catch { }
  rec = null;
  const mic = $("#mic");
  if (mic) { mic.classList.remove("on"); mic.innerHTML = icon("mic") + " Speak"; }
  const live = $("#live"); if (live && !live.textContent.startsWith("Tip")) live.textContent = "";
}

// ---------------- panels ----------------
function openPanel(html, wire) {
  closePanel();
  const s = document.createElement("div");
  s.className = "scrim";
  s.innerHTML = `<div class="panel" role="dialog" aria-modal="true">${html}</div>`;
  s.addEventListener("click", e => { if (e.target === s) closePanel(); });
  document.body.append(s);
  s.querySelector("[data-close]")?.addEventListener("click", closePanel);
  wire?.(s);
  return s;
}
function closePanel() { document.querySelectorAll(".scrim").forEach(s => s.remove()); }
document.addEventListener("keydown", e => { if (e.key === "Escape") closePanel(); });
const closeBtn = `<button class="icon-btn" data-close aria-label="Close">${icon("x")}</button>`;

function confirmBox(title, text, okLabel, onOk) {
  const s = document.createElement("div");
  s.className = "scrim"; s.style.zIndex = 70;
  s.innerHTML = `<div class="panel" role="alertdialog"><h2>${esc(title)}</h2>${text ? `<p>${esc(text)}</p>` : ""}<div class="edit-actions"><button class="btn soft" data-n>Keep it</button><button class="btn danger" data-y>${esc(okLabel)}</button></div></div>`;
  document.body.append(s);
  s.querySelector("[data-n]").onclick = () => s.remove();
  s.querySelector("[data-y]").onclick = () => { s.remove(); onOk(); };
}

// calendar
let calY = new Date().getFullYear(), calM = new Date().getMonth();
function openCalendar() {
  const e = S.entries[S.idx];
  if (e) { const d = parseDate(e.date); calY = d.getFullYear(); calM = d.getMonth(); }
  const s = openPanel(`<h2>Calendar ${closeBtn}</h2><div id="calbox"></div>`);
  drawCal(s);
}
function drawCal(s) {
  const box = s.querySelector("#calbox");
  const byDate = {};
  for (const e of S.entries) (byDate[e.date] ||= []).push(e);
  const first = new Date(calY, calM, 1), days = new Date(calY, calM + 1, 0).getDate();
  const lead = (first.getDay() + 6) % 7;
  const months = Array.from({ length: 12 }, (_, i) => new Date(2000, i, 1).toLocaleString("en-GB", { month: "long" }));
  const t = todayStr();
  let cells = "";
  for (let i = 0; i < lead; i++) cells += "<span></span>";
  for (let d = 1; d <= days; d++) {
    const ds = `${calY}-${pad(calM + 1)}-${pad(d)}`;
    const list = byDate[ds];
    const m = list && moodById(list[0].mood);
    cells += `<button data-d="${ds}" class="${list ? "has" : ""} ${ds === t ? "today" : ""}" ${m ? `style="--c:${m.color}"` : ""} aria-label="${d} ${months[calM]}${list ? ", " + list.length + " page" + (list.length > 1 ? "s" : "") : ""}">${d}${list ? "<i></i>" : ""}</button>`;
  }
  const monthCount = S.entries.filter(e => e.date.startsWith(`${calY}-${pad(calM + 1)}`)).length;
  box.innerHTML = `<div class="cal-head">
      <button class="icon-btn" id="cp" aria-label="Previous month">${icon("left")}</button>
      <select id="cm" aria-label="Month">${months.map((n, i) => `<option value="${i}" ${i === calM ? "selected" : ""}>${n}</option>`).join("")}</select>
      <input id="cy" type="number" inputmode="numeric" value="${calY}" aria-label="Year">
      <button class="icon-btn" id="cn2" aria-label="Next month">${icon("right")}</button>
    </div>
    <div class="cal">${["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map(d => `<span class="dow">${d}</span>`).join("")}${cells}</div>
    <p class="muted" style="margin-top:10px">${monthCount ? `${monthCount} page${monthCount > 1 ? "s" : ""} this month. Tap a coloured day to read it, or any other day to write for it.` : "No pages this month yet. Tap a day to write for it."}</p>`;
  box.querySelector("#cp").onclick = () => { calM--; if (calM < 0) { calM = 11; calY--; } drawCal(s); };
  box.querySelector("#cn2").onclick = () => { calM++; if (calM > 11) { calM = 0; calY++; } drawCal(s); };
  box.querySelector("#cm").onchange = e => { calM = +e.target.value; drawCal(s); };
  box.querySelector("#cy").onchange = e => { const y = parseInt(e.target.value, 10); if (y > 0 && y < 10000) { calY = y; drawCal(s); } };
  box.querySelectorAll("[data-d]").forEach(b => b.onclick = () => {
    const ds = b.dataset.d, list = byDate[ds];
    if (list) return jumpTo(list[0].id);
    if (ds > t) return toast("That day hasn't happened yet!");
    closePanel();
    renderEdit(null); cur.date = ds; $("#dt").value = ds;
  });
}

// search
function openSearch() {
  const s = openPanel(`<h2>Search ${closeBtn}</h2>
    <input class="field" id="q" type="search" placeholder="A word, a name, a place…" autocomplete="off">
    <h3>Mood</h3>
    <select class="field" id="qm"><option value="">Any mood</option>${MOODS.map(m => `<option value="${m.id}">${m.label}</option>`).join("")}</select>
    <h3>Between dates</h3>
    <div class="grid2"><input class="field" type="date" id="qf" aria-label="From"><input class="field" type="date" id="qt" aria-label="To"></div>
    <ul class="results" id="res"></ul>`, s => {
    const run = () => {
      const q = s.querySelector("#q").value.trim().toLowerCase(), m = s.querySelector("#qm").value, f = s.querySelector("#qf").value, to = s.querySelector("#qt").value;
      const res = s.querySelector("#res");
      if (!q && !m && !f && !to) { res.innerHTML = `<li class="muted">${S.entries.length} pages in your diary.</li>`; return; }
      const hits = S.entries.filter(e => (!m || e.mood === m) && (!f || e.date >= f) && (!to || e.date <= to) &&
        (!q || ((e.text || "") + " " + (e.grateful || "")).toLowerCase().includes(q))).reverse();
      res.innerHTML = hits.length ? hits.slice(0, 200).map(e => {
        const body = (e.text || e.grateful || "");
        let snip = esc(body.slice(0, 160));
        if (q) {
          const at = body.toLowerCase().indexOf(q);
          const st = Math.max(0, at - 50);
          const part = body.slice(st, st + 160);
          const k = at - st;
          snip = (st ? "…" : "") + (at >= 0 ? esc(part.slice(0, k)) + "<mark>" + esc(part.slice(k, k + q.length)) + "</mark>" + esc(part.slice(k + q.length)) : esc(part));
        }
        const md = moodById(e.mood);
        return `<li><button data-id="${esc(e.id)}"><span class="d">${esc(fmtLong(e.date))}</span><span class="muted">${md ? esc(md.label) : ""}</span><span class="s">${snip}</span></button></li>`;
      }).join("") + (hits.length > 200 ? `<li class="muted">Showing the 200 newest. Narrow the dates to see more.</li>` : "") : `<li class="muted">No pages found.</li>`;
      res.querySelectorAll("[data-id]").forEach(b => b.onclick = () => jumpTo(b.dataset.id));
    };
    s.querySelectorAll("input,select").forEach(i => i.addEventListener("input", run));
    run();
    s.querySelector("#q").focus();
  });
}

// print / save as PDF
function openPrint() {
  const years = [...new Set(S.entries.map(e => e.date.slice(0, 4)))].reverse();
  openPanel(`<h2>Print or PDF ${closeBtn}</h2>
    <p>Choose which pages, then pick <b>Save as PDF</b> or your printer in the window that opens.</p>
    <h3>Pages</h3>
    <select class="field" id="pw">
      <option value="this">Only the page I'm on</option>
      <option value="all">My whole diary (${S.entries.length} pages)</option>
      ${years.map(y => `<option value="y${y}">Only ${y}</option>`).join("")}
      <option value="range">Between two dates…</option>
    </select>
    <div class="grid2" id="pr" hidden style="margin-top:10px"><input class="field" type="date" id="pf1" aria-label="From"><input class="field" type="date" id="pf2" aria-label="To"></div>
    <label style="display:flex;gap:8px;align-items:center;margin-top:12px;min-height:44px"><input type="checkbox" id="pph" checked> Include photos</label>
    <div class="edit-actions"><span></span><button class="btn" id="pgo">${icon("print")} Make PDF</button></div>`, s => {
    s.querySelector("#pw").onchange = e => s.querySelector("#pr").hidden = e.target.value !== "range";
    s.querySelector("#pgo").onclick = async () => {
      const w = s.querySelector("#pw").value;
      let list = S.entries;
      if (w === "this") list = S.entries[S.idx] ? [S.entries[S.idx]] : [];
      else if (w.startsWith("y")) list = S.entries.filter(e => e.date.startsWith(w.slice(1)));
      else if (w === "range") { const a = s.querySelector("#pf1").value || "0000", b = s.querySelector("#pf2").value || "9999"; list = S.entries.filter(e => e.date >= a && e.date <= b); }
      if (!list.length) return toast("No pages to print.");
      const withPhotos = s.querySelector("#pph").checked;
      s.querySelector("#pgo").textContent = "Getting pages ready…";
      const pr = $("#print");
      pr.innerHTML = (list.length > 1 ? `<div class="ptitle"><h1>${esc(S.settings.coverName)}</h1><p>${esc(fmtLong(list[0].date))} to ${esc(fmtLong(list[list.length - 1].date))}</p></div>` : "") +
        list.map(e => `<article class="sheet">${entryHTML(withPhotos ? e : { ...e, photos: [] }, true)}</article>`).join("");
      if (withPhotos) await Promise.all([...pr.querySelectorAll("img[data-ph]")].map(async img => { const src = await store.getPhoto(img.dataset.ph).catch(() => null); if (src) img.src = src; }));
      try { await document.fonts.ready; } catch { }
      closePanel();
      setTimeout(() => window.print(), 100);
    };
  });
}

// more: cover, lock, backups, sign out
function openMore() {
  const hasLock = !!S.settings.lock;
  openPanel(`<h2>More ${closeBtn}</h2>
    <p class="muted">Signed in as ${esc(S.user.email || S.user.name || "you")}</p>
    <h3>Cover</h3><button class="btn soft" id="m-cover">Change cover or name</button>
    <h3>Diary lock</h3>
    <p class="muted">${hasLock ? "Your diary asks for your code when it opens." : "Add a 4-digit code so nobody can peek on your phone or laptop."}</p>
    <div class="row" style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn soft" id="m-lock">${hasLock ? "Change code" : "Add a lock code"}</button>${hasLock ? `<button class="btn soft" id="m-unlock">Remove lock</button>` : ""}</div>
    <h3>Keep a copy</h3>
    <p class="muted">Your diary is saved in the cloud automatically. You can also keep your own copy, with photos, as a file.</p>
    <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn soft" id="m-bk">Download my copy</button><label class="btn soft">Bring back a copy<input type="file" id="m-rs" accept=".json,application/json" hidden></label></div>
    <h3>Account</h3><button class="btn soft" id="m-out">Sign out</button>`, s => {
    s.querySelector("#m-cover").onclick = () => { closePanel(); renderSetup(false); };
    s.querySelector("#m-lock").onclick = () => { closePanel(); openLockSetup(); };
    s.querySelector("#m-unlock")?.addEventListener("click", () => confirmBox("Remove the lock?", "Your diary will open without a code.", "Remove", async () => {
      await store.saveSettings({ lock: null }); S.settings.lock = null; closePanel(); toast("Lock removed");
    }));
    s.querySelector("#m-bk").onclick = backup;
    s.querySelector("#m-rs").onchange = e => restore(e.target.files[0]);
    s.querySelector("#m-out").onclick = async () => { flushSave(); await saving; closePanel(); S.unlocked = false; await store.signOut(); };
  });
}

async function backup() {
  toast("Collecting your pages and photos…", 6000);
  const photos = {};
  for (const e of S.entries) for (const p of e.photos || []) { const d = await store.getPhoto(p).catch(() => null); if (d) photos[p] = d; }
  const { lock, ...settings } = S.settings;
  const data = { app: "my-diary", version: 1, exported: new Date().toISOString(), settings, entries: S.entries, photos };
  const blob = new Blob([JSON.stringify(data)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `my-diary-copy-${todayStr()}.json`;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  toast("Your copy is downloaded. Keep it somewhere safe, like Google Drive.", 5000);
}
async function restore(file) {
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    if (data.app !== "my-diary" || !Array.isArray(data.entries)) throw new Error("not a diary copy");
    let n = 0;
    for (const [id, d] of Object.entries(data.photos || {})) if (typeof d === "string" && d.startsWith("data:image/")) await store.savePhoto(id, d, "");
    for (const e of data.entries) {
      if (!e.id || !/^\d{4}-\d{2}-\d{2}$/.test(e.date)) continue;
      const have = S.entries.find(x => x.id === e.id);
      if (have && (have.updated || 0) >= (e.updated || 0)) continue;
      await store.saveEntry({ id: String(e.id), date: e.date, mood: String(e.mood || ""), text: String(e.text || ""), grateful: String(e.grateful || ""), photos: (e.photos || []).map(String), created: +e.created || Date.now(), updated: +e.updated || Date.now() });
      n++;
    }
    closePanel();
    toast(n ? `Brought back ${n} page${n > 1 ? "s" : ""}.` : "Everything in that copy is already in your diary.");
  } catch (e) { console.error(e); toast("That file isn't a diary copy."); }
}

// ---------------- lock code (with your own security question) ----------------
async function sha(s) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");
}
const norm = s => s.trim().toLowerCase().replace(/\s+/g, " ");

function openLockSetup() {
  openPanel(`<h2>Lock code ${closeBtn}</h2>
    <p class="muted">Pick 4 numbers. If you forget them, your own question below lets you back in.</p>
    <div class="grid2"><input class="field" id="l1" type="password" inputmode="numeric" maxlength="4" placeholder="New code" autocomplete="new-password"><input class="field" id="l2" type="password" inputmode="numeric" maxlength="4" placeholder="Type it again" autocomplete="new-password"></div>
    <h3>Your secret question</h3>
    <input class="field" id="lq" maxlength="120" placeholder="e.g. What was my first pet's name?" value="${esc(S.settings.lock?.q || "")}">
    <input class="field" id="la" style="margin-top:8px" placeholder="Your answer" autocomplete="off">
    <div class="edit-actions"><span class="muted" id="lerr"></span><button class="btn" id="lgo">Save lock</button></div>`, s => {
    s.querySelector("#lgo").onclick = async () => {
      const a = s.querySelector("#l1").value, b = s.querySelector("#l2").value, q = s.querySelector("#lq").value.trim(), ans = norm(s.querySelector("#la").value);
      const err = t => s.querySelector("#lerr").textContent = t;
      if (!/^\d{4}$/.test(a)) return err("The code needs 4 numbers.");
      if (a !== b) return err("The two codes don't match.");
      if (!q || !ans) return err("Please add a question and its answer.");
      const salt = newId();
      const lock = { salt, pin: await sha(salt + a), q, a: await sha(salt + ans) };
      try { await store.saveSettings({ lock }); S.settings.lock = lock; S.unlocked = true; closePanel(); toast("Lock saved"); }
      catch (e) { console.error(e); err("Couldn't save. Check your internet."); }
    };
  });
}

function renderLock() {
  S.view = "lock";
  let code = "";
  const L = S.settings.lock;
  app.innerHTML = `<div class="stage">
    <div class="covers lockc"><div class="opt"><div class="cover ${esc(S.settings.coverStyle)}"${coverStyleAttr(S.settings)}>${coverInner(S.settings)}</div></div></div>
    <p class="hint">Enter your code</p>
    <div class="dots" id="dots">${"<i></i>".repeat(4)}</div>
    <div class="pinpad">${[1, 2, 3, 4, 5, 6, 7, 8, 9, "", 0, "⌫"].map(k => k === "" ? "<span></span>" : `<button data-k="${k}" aria-label="${k === "⌫" ? "Delete" : k}">${k}</button>`).join("")}</div>
    <button class="btn soft small" id="forgot">Forgot code?</button>
  </div>`;
  const dots = () => $("#dots").innerHTML = [0, 1, 2, 3].map(i => `<i class="${i < code.length ? "f" : ""}"></i>`).join("");
  const press = async k => {
    if (k === "⌫") code = code.slice(0, -1);
    else if (code.length < 4) code += k;
    dots();
    if (code.length === 4) {
      if (await sha(L.salt + code) === L.pin) { S.unlocked = true; renderCover(); }
      else { const d = $("#dots"); d.classList.remove("shake"); void d.offsetWidth; d.classList.add("shake"); code = ""; setTimeout(dots, 300); }
    }
  };
  app.querySelectorAll("[data-k]").forEach(b => b.onclick = () => press(b.dataset.k));
  const onKey = e => { if (S.view !== "lock") return document.removeEventListener("keydown", onKey); if (/^\d$/.test(e.key)) press(e.key); if (e.key === "Backspace") press("⌫"); };
  document.addEventListener("keydown", onKey);
  $("#forgot").onclick = () => openPanel(`<h2>Forgot your code? ${closeBtn}</h2><p>${esc(L.q)}</p>
    <input class="field" id="fa" placeholder="Your answer" autocomplete="off">
    <div class="edit-actions"><span class="muted" id="ferr"></span><button class="btn" id="fgo">Unlock</button></div>`, s => {
    s.querySelector("#fgo").onclick = async () => {
      if (await sha(L.salt + norm(s.querySelector("#fa").value)) === L.a) { S.unlocked = true; closePanel(); renderCover(); setTimeout(openLockSetup, 300); toast("Unlocked. Pick a new code."); }
      else s.querySelector("#ferr").textContent = "That's not the answer.";
    };
  });
}
