"use strict";
/* Insights · Live Pulse (11SMD) · iPhone PWA. Reads mobile_data.json (exported by app\publish_mobile.py). */
const P = {
  slashtips_youtube: { name: "Slash Tips YouTube", short: "YouTube", brand: "Slash Tips", cls: "yt", color: "#E8452C", reach: "Views" },
  slashtips_instagram: { name: "Slash Tips Instagram", short: "Instagram", brand: "Slash Tips", cls: "ig", color: "#F5A524", reach: "Reach" },
  aetheria_youtube: { name: "Aetheria YouTube", short: "YouTube", brand: "Aetheria Sleep", cls: "ae", color: "#8B7CF6", reach: "Views" },
  aetheria_instagram: { name: "Aetheria Instagram", short: "Instagram", brand: "Aetheria Sleep", cls: "aei", color: "#C084FC", reach: "Reach" },
  aetheria_pinterest: { name: "Aetheria Pinterest", short: "Pinterest", brand: "Aetheria Sleep", cls: "pin", color: "#18A999", reach: "Impressions" },
  aetheria_spotify: { name: "Aetheria Spotify", short: "Spotify", brand: "Aetheria Sleep", cls: "spo", color: "#1DB954", reach: "Plays" },
  linkedin_ropdi: { name: "ROPDI Designs & Productions", short: "ROPDI Page", brand: "LinkedIn", cls: "li", color: "#3B4FC4", reach: "Impressions" },
  linkedin_wellness: { name: "Ricardo Wellness Posts", short: "Wellness Posts", brand: "LinkedIn", cls: "well", color: "#D9668F", reach: "Impressions" },
  sluggymoon_youtube: { name: "SluggyMoon YouTube", short: "YouTube", brand: "SluggyMoon", cls: "bmy", color: "#A3E635", reach: "Views" },
  sluggymoon_instagram: { name: "SluggyMoon Instagram", short: "Instagram", brand: "SluggyMoon", cls: "bmi", color: "#22D3EE", reach: "Reach" },
};
const TOTAL = ["slashtips_youtube", "slashtips_instagram", "aetheria_pinterest", "linkedin_ropdi", "sluggymoon_youtube", "sluggymoon_instagram"];
const LABELS = { followers: "Followers", views: "Views", reach: "Reach", impressions: "Impressions", watch_hours: "Watch time (h)",
  likes: "Likes", comments: "Comments", shares: "Shares", saves: "Saves", outbound_clicks: "Outbound clicks",
  engagements: "Engagements", engagement_rate: "Engagement rate", subs_gained: "Subs gained" };
const WIN = { "7d": "7 days", "28d": "28 days", "90d": "90 days", lifetime: "Lifetime" };
const $ = (s, el = document) => el.querySelector(s);
const view = $("#view");
let D = null, charts = [];

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmt = (v, d = 0) => v == null ? "–" : Math.abs(v) >= 1e6 ? (v / 1e6).toFixed(1) + "M" : Math.abs(v) >= 1e4 ? (v / 1e3).toFixed(1) + "K"
  : Number(v).toLocaleString("en-GB", { maximumFractionDigits: d });
const pct = v => v == null ? "–" : v.toFixed(1) + "%";
const trim = (s, n) => (s || "").length > n ? s.slice(0, n - 1) + "…" : (s || "");
const cleanTitle = s => (s || "Untitled").replace(/#\S+/g, "").trim();
const ago = iso => {
  if (!iso) return "never";
  const m = Math.round((Date.now() - new Date(iso)) / 60000);
  return m < 1 ? "just now" : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} days ago`;
};
function toast(msg) {
  const t = $("#toast"); t.textContent = msg; t.classList.add("show");
  clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove("show"), 3200);
}
const css = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();

/* ---------- charts ---------- */
function chart(el, option) {
  if (!el) return;
  if (!window.echarts) { el.innerHTML = `<p class="note">Charts load once you are online.</p>`; return; }
  const c = echarts.init(el, null, { renderer: "svg" });
  c.setOption({ textStyle: { fontFamily: "Figtree, -apple-system, sans-serif", color: css("--muted") }, animationDuration: 650, ...option });
  charts.push(c);
  return c;
}
window.addEventListener("resize", () => charts.forEach(c => c.resize()));
const axis = () => ({ axisLine: { lineStyle: { color: css("--line") } }, axisLabel: { color: css("--muted"), fontSize: 11 },
  splitLine: { lineStyle: { color: css("--line"), type: "dashed" } }, axisTick: { show: false } });
const tip = (trigger = "axis") => ({ trigger, confine: true, backgroundColor: css("--raised"), borderColor: css("--line"), textStyle: { color: css("--ink") } });

/* swipeable chart cards with page dots */
const carousel = (id, slides) => `<div class="carousel" id="${id}">${slides.map(s => `<section class="slide" aria-label="${esc(s.title)}">
  <h3>${esc(s.title)}</h3><p>${esc(s.sub || "")}</p>${s.html || `<div class="chart" id="${s.id}"></div>`}</section>`).join("")}</div>
  <div class="dots" id="${id}-dots" aria-hidden="true">${slides.map((_, i) => `<i class="${i ? "" : "on"}"></i>`).join("")}</div>`;
function wireCarousel(id) {
  const c = $("#" + id), dots = [...document.querySelectorAll(`#${id}-dots i`)];
  if (!c) return;
  c.addEventListener("scroll", () => {
    const i = Math.round(c.scrollLeft / (c.firstElementChild.offsetWidth + 12));
    dots.forEach((d, k) => d.classList.toggle("on", k === i));
  }, { passive: true });
}

/* ---------- views ---------- */
function overview() {
  const S = SMD.S(), o = (D.overview_by_win && D.overview_by_win[S.win]) || D.overview, k = o.kpis, bp = o.by_platform, ins = D.insights;
  const order = TOTAL;
  view.innerHTML = `
    <h1>Overview</h1>
    <p class="sub">${SMD.WINL[S.win]} · ${TOTAL.filter(p => o.coverage[p].status === "synced").length} of ${TOTAL.length} accounts fresh when published ${ago(D.generated_at)}</p>
    <div class="hero">
      <div>${o.rollups.map(r => rollLine(r, "big")).join("")}</div>
      <div class="ring" id="ring" role="img" aria-label="Exposure per account. Each account uses its own measure."></div>
    </div>
    <div class="kpis">
      ${kpi("Followers", fmt(k.followers.value), k.followers)}
      ${kpi("Outbound clicks", fmt(o.clicks_rollup.value), o.clicks_rollup)}
    </div>
    <p class="note">Only the same measure and the same period are added together.${[...o.rollups, o.clicks_rollup].flatMap(r => r.missing.map(x => ` No ${r.label.toLowerCase()} for ${P[x.p].name}.`)).join("")}</p>
    <h2>Engagement rate by account</h2><section class="acard">${order.map(p => { const e = bp[p].er;
      return `<div class="ae-row"><span>${esc(P[p].name)}</span><b>${pct(e.value)}</b><small>${e.value == null ? "Not available" : e.source === "platform" ? "Platform's own rate" : `${e.posts} of ${e.posts_total} posts, lifetime`}</small></div>`; }).join("")}</section>
    <h2>Data status</h2><section class="acard">${Object.entries(o.coverage).map(([p, c]) => `<div class="ae-row"><span>${esc(P[p].name)}</span><b>${STATUS[c.status]}</b><small>Signed-in read: ${c.signed_in ? new Date(c.signed_in).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : "never"}</small></div>`).join("")}</section>
    <h2>Attention &amp; Engagement</h2>${SMD.overviewAttention(o.attention, S.win, P)}
    <h2>Growth goals</h2>${SMD.goals(o.attention)}
    <h2>Platforms</h2>
    <div class="plist">${order.map(p => { const d = bp[p];
      return `<a class="pcard" href="#/${p}" style="--c:${P[p].color}"><div><h3>${P[p].name}</h3><span class="handle">${esc(d.handle)}</span></div>
        <div class="nums"><b>${fmt(d.followers.value)}</b><span>followers · ${fmt(d.reach.value)} ${P[p].reach.toLowerCase()}</span></div></a>`; }).join("")}</div>
    ${o.aetheria ? `<h2>Aetheria Sleep</h2><p class="sub">Separate brand, not in the totals above.</p>${SMD.aetheriaSummary(o.aetheria)}` : ""}
    <h2>Trends</h2>
    ${carousel("ovc", [
      { id: "trend", title: "Follower growth", sub: "One point per sync day." },
      { id: "share", title: "Exposure by account", sub: "Measures differ: views, reach or impressions." },
      { id: "topics", title: "Topics", sub: "Per day since publish, all accounts mixed. A rough guide only." },
    ])}`;
  wireCarousel("ovc");
  const max = Math.max(1, ...order.map(p => bp[p].reach.value || 0));
  chart($("#ring"), {
    polar: { radius: ["28%", "96%"] }, angleAxis: { max: max * 1.08, startAngle: 90, show: false },
    radiusAxis: { type: "category", data: order.map(p => P[p].name), show: false },
    series: [{ type: "bar", coordinateSystem: "polar", roundCap: true, barWidth: "64%", showBackground: true,
      backgroundStyle: { color: css("--sunk") }, silent: true,
      data: order.map(p => ({ value: bp[p].reach.value || 0, itemStyle: { color: P[p].color } })) }],
    animationDuration: 1200, animationEasing: "cubicOut",
  });
  const dates = [...new Set(Object.values(o.trend).flatMap(t => t.followers.map(x => x[0])))].sort();
  chart($("#trend"), {
    grid: { left: 40, right: 10, top: 34, bottom: 24 }, tooltip: tip(),
    legend: { top: 0, icon: "circle", itemWidth: 8, textStyle: { color: css("--muted"), fontSize: 11 } },
    xAxis: { type: "category", data: dates.map(d => d.slice(5)), ...axis(), splitLine: { show: false } },
    yAxis: { type: "value", ...axis() },
    series: order.map(p => { const m = Object.fromEntries(o.trend[p].followers);
      return { name: P[p].name, type: "line", symbolSize: 7, connectNulls: false, lineStyle: { width: 3 }, color: P[p].color, data: dates.map(d => m[d] ?? null) }; }),
  });
  chart($("#share"), {
    tooltip: { ...tip("item"), formatter: x => `${x.name}: ${fmt(x.value)}` },
    series: [{ type: "pie", radius: ["46%", "74%"], padAngle: 3, itemStyle: { borderRadius: 8 },
      label: { color: css("--ink"), fontSize: 11, formatter: x => `${x.name}\n${fmt(x.value)}` },
      data: order.filter(p => bp[p].reach.value).map(p => ({ name: P[p].name, value: bp[p].reach.value, itemStyle: { color: P[p].color } })) }],
  });
  const t = [...ins.topics].slice(0, 7).reverse();
  chart($("#topics"), {
    grid: { left: 6, right: 54, top: 6, bottom: 6, containLabel: true }, tooltip: tip("item"),
    xAxis: { type: "value", show: false }, yAxis: { type: "category", data: t.map(x => trim(x.topic, 16)), ...axis(), axisLine: { show: false } },
    series: [{ type: "bar", barWidth: "58%", itemStyle: { borderRadius: [0, 6, 6, 0], color: css("--pin") }, data: t.map(x => Math.round(x.avg_per_day)),
      label: { show: true, position: "right", color: css("--ink"), fontSize: 11, formatter: v => fmt(v.value) + "/d" } }],
  });
}
const STATUS = { synced: "Synced", stale: "Stale", manual: "Typed in", public: "Public only", missing: "No data" };
const rollLine = r => `<div class="label">${esc(r.label)} · ${r.parts.length} of ${r.parts.length + r.missing.length}</div><div class="vrow"><span class="big val">${fmt(r.value)}</span>${SMD.badge(r)}</div>`;
const kpi = (label, val, m, noBadge) => `<div class="kpi"><span class="label">${label}</span><span class="vrow"><span class="val">${val}</span>${noBadge ? "" : SMD.badge(m)}</span></div>`;

function platformView(p) {
  const d = D.platforms[p], S = SMD.S();
  const flat = SMD.flatFor(d.metrics, S.win);
  document.documentElement.style.setProperty("--accent", P[p].color);
  const wins = Object.keys(d.metrics);
  const cur = wins.includes(S.win) ? S.win : (wins.includes("28d") ? "28d" : wins[0]);
  const g2 = Object.keys(d.split.groups).filter(k => k !== "Unknown").length > 1;
  const subs = Object.keys(P).filter(k => P[k].brand === P[p].brand);
  const head = `<nav class="seg subnav" aria-label="${esc(P[p].brand)}">${subs.map(k => `<a href="#/${k}" ${k === p ? 'aria-current="page"' : ""}>${esc(P[k].short)}</a>`).join("")}</nav>
    <h1>${esc(P[p].brand)} · ${esc(P[p].short)}</h1><p class="sub">${esc(d.handle)}</p>`;
  if (!wins.length && !d.posts.length) {
    view.innerHTML = `${head}<div class="empty"><h3>No ${P[p].name} numbers yet</h3>Run <b>/analytics</b> in Claude on the laptop; the next sync publishes here.</div>`;
    return;
  }
  const shown = platformView.n || 10;
  view.innerHTML = `${head}
    <h2>Attention &amp; Engagement</h2>${SMD.attention(p, flat, S.win)}
    ${wins.length ? `<h2>All numbers</h2><div class="seg" role="group" aria-label="Time window">${wins.map(w => `<button data-w="${w}" aria-pressed="${w === cur}">${WIN[w] || w}</button>`).join("")}</div>
    <div class="tiles">${Object.entries(d.metrics[cur]).map(([k, m]) => `<div class="tile"><span class="label">${SMD.LAB[k] || LABELS[k] || k}</span>
      <span class="vrow"><span class="val">${k === "engagement_rate" ? pct(m.value) : fmt(m.value, 1)}</span>${SMD.badge(m)}</span></div>`).join("")}</div>` : ""}
    <h2>Audience Insights</h2>${SMD.audience(p, d, P)}
    ${Object.keys(d.top || {}).length ? `<h2>Top content</h2>${SMD.tops(d)}` : ""}
    ${d.posts.length ? `<h2>Charts</h2>${carousel("pc", [
      { id: "bars", title: "Top posts", sub: `${P[p].reach} per post.` },
      ...(g2 ? [{ id: "split", title: p === "linkedin_ropdi" ? "AI tips vs books" : "8-hour videos vs Shorts", sub: `${P[p].reach} per post, by group.` }] : []),
    ])}` : ""}
    <h2>Posts</h2>
    <div class="posts">${d.posts.slice(0, shown).map(postCard).join("") || `<div class="empty">No posts tracked yet.</div>`}</div>
    ${d.posts.length > shown ? `<button class="more" id="more">Show ${Math.min(10, d.posts.length - shown)} more</button>` : ""}`;
  view.querySelectorAll(".seg button").forEach(b => b.onclick = () => { S.win = b.dataset.w; SMD.save(); render(true); });
  const m = $("#more"); if (m) m.onclick = () => { platformView.n = shown + 10; render(true); };
  if (!d.posts.length) return;
  wireCarousel("pc");
  const top = d.posts.slice(0, 7).reverse();
  chart($("#bars"), {
    grid: { left: 6, right: 46, top: 6, bottom: 6, containLabel: true }, tooltip: { ...tip("item"), formatter: x => `${esc(cleanTitle(top[x.dataIndex].title))}<br><b>${fmt(x.value)}</b>` },
    xAxis: { type: "value", show: false }, yAxis: { type: "category", data: top.map(x => trim(cleanTitle(x.title), 18)), ...axis(), axisLine: { show: false } },
    series: [{ type: "bar", barWidth: "58%", color: P[p].color, itemStyle: { borderRadius: [0, 6, 6, 0] }, data: top.map(x => x.primary),
      label: { show: true, position: "right", color: css("--ink"), fontSize: 11, formatter: v => fmt(v.value) } }],
  });
  if (!g2) return;
  const g = Object.entries(d.split.groups);
  chart($("#split"), {
    grid: { left: 44, right: 10, top: 20, bottom: 26 }, tooltip: tip(),
    xAxis: { type: "category", data: g.map(x => SMD.tag(x[0])), ...axis(), splitLine: { show: false } },
    yAxis: { type: "value", ...axis() },
    series: [{ type: "bar", barWidth: "42%", itemStyle: { borderRadius: [8, 8, 0, 0] }, color: P[p].color,
      data: g.map(x => Math.round(x[1].views / Math.max(1, x[1].posts))),
      label: { show: true, position: "top", color: css("--ink"), formatter: v => fmt(v.value) } }],
  });
}
function postCard(r) {
  const when = r.published_at ? new Date(r.published_at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "";
  const title = esc(trim(cleanTitle(r.title), 90)), full = esc(r.title);
  return `<article class="post">${r.url ? `<a class="t" title="${full}" href="${esc(r.url)}" target="_blank" rel="noopener">${title}</a>` : `<span class="t" title="${full}">${title}</span>`}
    <div class="meta">${when}${r.category ? `<span class="tag">${esc(SMD.tag(r.category))}</span>` : ""}${r.topic ? `<span class="tag">${esc(r.topic)}</span>` : ""}</div>
    <dl><div><dt>${{ views: "Views", impressions: "Impressions", reach: "Reached" }[r.measure] || "Exposure"}</dt><dd>${fmt(r.primary)}</dd></div><div><dt>Per day</dt><dd>${r.per_day != null ? fmt(r.per_day) : "–"}</dd></div>
      <div><dt>Likes</dt><dd>${fmt(r.likes)}</dd></div><div><dt>Comments</dt><dd>${fmt(r.comments)}</dd></div></dl></article>`;
}

function insightsView() {
  const d = D.insights, t = d.topics.slice(0, 8);
  const max = Math.max(1, ...t.map(x => x.avg_per_day));
  view.innerHTML = `<h1>Growth insights</h1><p class="sub">${esc(d.notes.join(" "))}</p>
    <h2>What to Post</h2>${SMD.whatToPost(d.advice)}
    <h2>Winning topics</h2><section class="acard">${t.map(x => `<div class="brow"><span class="bl">${esc(x.topic)}</span><span class="bt"><i style="width:${Math.max(1.5, x.avg_per_day / max * 100)}%"></i></span><b>${fmt(x.avg_per_day)}/d</b></div>`).join("")}</section>
    <h2>Best posting windows</h2><section class="acard">${d.windows.slice(0, 8).map(w => `<div class="ae-row"><span>${esc(P[w.platform].name)} · ${w.slot} UK</span><b>${fmt(w.avg_per_day)}/d</b><small>${w.posts} posts</small></div>`).join("")}</section>`;
}

/* ---------- shell ---------- */
const ROUTES = { overview, insights: insightsView, ...Object.fromEntries(Object.keys(P).map(k => [k, () => platformView(k)])) };
function render(keepScroll) {
  if (!D) return;
  const key = location.hash.slice(2).split("?")[0] || "overview";
  const fn = ROUTES[key] || ROUTES.overview, fresh = !keepScroll && render.last !== key;
  if (!keepScroll && render.last !== key) { platformView.n = 0; window.scrollTo(0, 0); }
  render.last = key;
  charts.forEach(c => c.dispose()); charts = [];
  document.documentElement.style.removeProperty("--accent");
  const at = ROUTES[key] ? key : "overview";
  document.querySelectorAll("[data-route]").forEach(a => (a.dataset.brand ? P[at]?.brand === a.dataset.brand : a.dataset.route === at)
    ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"));
  try { fn(); if (fresh) SMD.animate(view); } catch (e) { view.innerHTML = `<div class="empty"><h3>This view could not load</h3>${esc(e.message)}</div>`; }
  const when = t => t ? new Date(t).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "never";
  const s = D.overview.sync || {};
  const at_ = s.last || D.generated_at;
  $("#synced").innerHTML = `<i class="live ${Date.now() - new Date(at_) < 864e5 ? "on" : ""}"></i>Last synced: ${when(at_)}`;
}
async function load() {
  try {
    const r = await fetch("mobile_data.json?t=" + Date.now(), { cache: "no-store" });
    if (!r.ok) throw new Error(r.statusText);
    D = await r.json();
  } catch (e) {
    if (!D) { view.innerHTML = `<div class="empty"><h3>No data yet</h3>Press Sync all platforms on the laptop to publish numbers here. (${esc(e.message)})</div>`; return; }
  }
  render(true);
}
function setTheme(t) {
  document.documentElement.dataset.theme = t; localStorage.setItem("theme", t);
  document.querySelector('meta[name="theme-color"]').content = t === "dark" ? "#0B0F19" : "#F3F4F8";
}
$("#themeBtn").onclick = () => { setTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark"); render(true); };
setTheme(localStorage.getItem("theme") || (matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark"));
window.addEventListener("hashchange", () => render());
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && D) load(); });

$("#setBtn").onclick = () => SMD.openSettings({
  extras: `<div class="smd-btns"><button type="button" data-act="pin">${localStorage.getItem("smd_pin") ? "Change or turn off PIN" : "Set a 4-digit PIN"}</button>
    <button type="button" data-act="refresh">Refresh data</button></div>
    <p class="note">New numbers arrive when you press Sync on the laptop. The PIN stays on this iPhone.</p>`,
  wire(m, close) { m.addEventListener("click", e => { const a = e.target.dataset.act; if (!a) return;
    close(); if (a === "pin") $("#lockBtn").click(); else { load(); toast("Refreshing…"); } }); },
  onChange: () => render(true),
});

/* ---------- PIN lock (local only; a privacy screen, not encryption) ---------- */
const PIN_KEY = "smd_pin", LOCK_AFTER = 60_000;
async function hash(pin) {
  let salt = localStorage.getItem("smd_salt");
  if (!salt) { salt = crypto.getRandomValues(new Uint32Array(4)).join("-"); localStorage.setItem("smd_salt", salt); }
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(salt + ":" + pin));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");
}
const Lock = {
  mode: null, buf: "", first: "", resolve: null,
  open(mode) {  // "unlock" | "set" | "confirm"
    this.mode = mode; this.buf = "";
    $("#lockTitle").textContent = mode === "unlock" ? "Enter PIN" : mode === "set" ? "Choose a 4-digit PIN" : "Confirm PIN";
    $("#lockHint").textContent = mode === "unlock" ? "Insights · Live Pulse" : "Stored only on this iPhone";
    $('[data-k="cancel"]').style.visibility = mode === "unlock" ? "hidden" : "visible";
    this.dots(); $("#lock").hidden = false;
  },
  dots() { document.querySelectorAll(".pin-dots i").forEach((d, i) => d.classList.toggle("on", i < this.buf.length)); },
  fail(msg) {
    const p = $(".pin-dots"); p.classList.remove("shake"); void p.offsetWidth; p.classList.add("shake");
    $("#lockHint").textContent = msg; this.buf = ""; setTimeout(() => this.dots(), 350);
    if (navigator.vibrate) navigator.vibrate(120);
  },
  async key(k) {
    if (k === "cancel") { $("#lock").hidden = true; return; }
    if (k === "del") { this.buf = this.buf.slice(0, -1); return this.dots(); }
    if (this.buf.length >= 4) return;
    this.buf += k; this.dots();
    if (this.buf.length < 4) return;
    const pin = this.buf;
    if (this.mode === "unlock") {
      if (await hash(pin) === localStorage.getItem(PIN_KEY)) { sessionStorage.setItem("smd_unlocked", Date.now()); $("#lock").hidden = true; }
      else this.fail("Wrong PIN, try again");
    } else if (this.mode === "set") { this.first = pin; setTimeout(() => this.open("confirm"), 150); }
    else if (this.mode === "confirm") {
      if (pin !== this.first) { this.fail("PINs did not match"); setTimeout(() => this.open("set"), 600); return; }
      localStorage.setItem(PIN_KEY, await hash(pin)); sessionStorage.setItem("smd_unlocked", Date.now());
      $("#lock").hidden = true; updateLockBtn(); toast("PIN lock is on");
    }
  },
};
document.querySelectorAll(".keypad button").forEach(b => b.onclick = () => Lock.key(b.dataset.k || b.textContent));
document.addEventListener("keydown", e => { if ($("#lock").hidden) return;
  if (/^\d$/.test(e.key)) Lock.key(e.key); else if (e.key === "Backspace") Lock.key("del"); });
function updateLockBtn() { $("#lockBtn").setAttribute("aria-pressed", String(!!localStorage.getItem(PIN_KEY))); }
$("#lockBtn").onclick = () => {
  const on = !!localStorage.getItem(PIN_KEY), s = $("#sheet");
  s.innerHTML = `<div role="dialog" aria-modal="true" aria-labelledby="shT"><h2 id="shT">PIN lock</h2>
    <p class="sub">${on ? "The app asks for your PIN when it opens and after a minute in the background." : "Add a 4-digit PIN so the app opens behind a lock screen on this iPhone."}
    The PIN never leaves this device.</p>
    <div class="btns">${on ? `<button class="primary" data-a="change">Change PIN</button><button data-a="off">Turn PIN off</button>`
      : `<button class="primary" data-a="set">Set a PIN</button>`}<button data-a="close">Close</button></div></div>`;
  s.hidden = false;
  s.onclick = e => {
    const a = e.target.dataset.a; if (!a && e.target !== s) return;
    s.hidden = true;
    if (a === "set" || a === "change") Lock.open("set");
    if (a === "off") { localStorage.removeItem(PIN_KEY); updateLockBtn(); toast("PIN lock is off"); }
  };
};
let hiddenAt = 0;
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") hiddenAt = Date.now();
  else if (localStorage.getItem(PIN_KEY) && hiddenAt && Date.now() - hiddenAt > LOCK_AFTER) Lock.open("unlock");
});
updateLockBtn();
if (localStorage.getItem(PIN_KEY) && !sessionStorage.getItem("smd_unlocked")) Lock.open("unlock");

/* ---------- boot ---------- */
window.addEventListener("load", () => render(true));  // re-render once ECharts (deferred) is in
load();
if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js");
