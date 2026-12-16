"use strict";
/* Insights · Live Pulse — shared UI core (desktop app + iPhone PWA). Source of truth: _Analytics\_src\insights-core.js,
   copied to app\static\ and mobile\ by app\sync_core.py. */
const SMD = (() => {
  const WINL = { "7d": "7 days", "28d": "28 days", "90d": "90 days", lifetime: "Lifetime" };
  const DEF = { win: "28d", mask: false, goals: { yt_hours: 4000, yt_subs: 1000, ig_followers: 1000, clicks: 100 } };
  const GOALS = [["yt_hours", "YouTube watch hours", "Watch hours"], ["yt_subs", "YouTube subscribers", "Subscribers"],
    ["ig_followers", "Instagram followers", "Followers"], ["clicks", "Outbound clicks (all platforms)", "Clicks"]];
  const PCT = new Set(["engagement_rate", "save_rate", "ctr"]);
  const LAB = { followers: "Followers", views: "Views", reach: "Accounts reached", impressions: "Impressions", watch_hours: "Watch time (h)",
    likes: "Likes", comments: "Comments", shares: "Shares", saves: "Saves", outbound_clicks: "Outbound clicks", engagements: "Engagements",
    engagement_rate: "Engagement rate", subs_gained: "Subscribers gained", interactions: "Interactions", accounts_engaged: "Accounts engaged",
    profile_visits: "Profile visits", save_rate: "Save rate", ctr: "Click-through rate" };
  const ATTN = {
    youtube: [["watch_hours", "Watch time (h)"], ["subs_gained", "Subscribers gained"], ["views", "Views"], ["followers", "Subscribers"]],
    instagram: [["views", "Views"], ["reach", "Accounts reached"], ["interactions", "Interactions"], ["accounts_engaged", "Accounts engaged"], ["profile_visits", "Profile visits"], ["followers", "Followers"]],
    pinterest: [["outbound_clicks", "Outbound clicks"], ["impressions", "Impressions"], ["saves", "Saves"], ["save_rate", "Save rate"]],
    linkedin: [["impressions", "Impressions"], ["ctr", "Click-through rate"], ["engagements", "Reactions & engagement"], ["followers", "Followers"]],
  };
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fmt = (v, d = 0) => v == null ? "–" : Math.abs(v) >= 1e6 ? (v / 1e6).toFixed(1) + "M" : Math.abs(v) >= 1e4 ? (v / 1e3).toFixed(1) + "K"
    : Number(v).toLocaleString("en-GB", { maximumFractionDigits: d });
  const pct = v => v == null ? "–" : v.toFixed(1) + "%";

  let S = JSON.parse(JSON.stringify(DEF));
  try { const x = JSON.parse(localStorage.getItem("smd_settings") || "{}"); S = { ...S, ...x, goals: { ...DEF.goals, ...(x.goals || {}) } }; } catch { }
  const save = () => { localStorage.setItem("smd_settings", JSON.stringify(S)); document.body.classList.toggle("mask", !!S.mask); };
  document.body.classList.toggle("mask", !!S.mask);

  /* delta badge: green up / red down, % when known, bare arrow when only the platform's native direction is known */
  function badge(m) {
    if (!m || (m.delta == null && (m.dir == null))) return `<span class="badge none" title="Not enough history yet">–</span>`;
    const d = m.dir ?? (m.delta > 0 ? 1 : m.delta < 0 ? -1 : 0);
    const cls = d > 0 ? "up" : d < 0 ? "down" : "flat", arrow = d > 0 ? "↑" : d < 0 ? "↓" : "→";
    const txt = m.delta != null ? ` ${Math.abs(m.delta * 100) < 10 ? Math.abs(m.delta * 100).toFixed(1) : Math.round(Math.abs(m.delta * 100))}%` : "";
    const why = m.src === "native" ? "Trend arrow from the platform's own analytics" : "Change vs the previous snapshot";
    return `<span class="badge ${cls}" title="${why}">${arrow}${txt}</span>`;
  }
  /* pick a metric for the chosen window, falling back to the nearest window that has it */
  function flatFor(metrics, win) {
    const order = [win, "28d", "7d", "90d", "lifetime"], out = {};
    const keys = new Set(Object.values(metrics || {}).flatMap(o => Object.keys(o)));
    keys.forEach(k => { for (const w of order) { const m = metrics[w]?.[k]; if (m && m.value != null) { out[k] = { ...m, win: w }; break; } } });
    return out;
  }
  function derive(flat) {  // ratios the platforms do not always report
    const o = { ...flat };
    if (!o.save_rate && o.saves && o.impressions?.value) o.save_rate = { value: o.saves.value / o.impressions.value * 100, win: o.saves.win };
    if (!o.ctr && o.outbound_clicks && o.impressions?.value) o.ctr = { value: o.outbound_clicks.value / o.impressions.value * 100, win: o.outbound_clicks.win };
    if (!o.engagements && (o.likes || o.comments || o.shares)) o.engagements = { value: ["likes", "comments", "shares"].reduce((a, k) => a + (o[k]?.value || 0), 0), win: (o.likes || o.comments || o.shares).win };
    return o;
  }
  const vrow = (v, m) => `<span class="vrow"><span class="val">${v}</span>${m ? badge(m) : ""}</span>`;
  const tile = (p, k, label, m, win) => {
    const v = m ? (PCT.has(k) ? pct(m.value) : fmt(m.value, 1)) : "–";
    const off = m && m.win && m.win !== win ? `<span class="wtag">${WINL[m.win] || m.win}</span>` : "";
    return `<div class="tile"><span class="label">${esc(label)}${off}</span>${vrow(v, m)}</div>`;
  };
  function attention(p, flat, win) {
    const f = derive(flat);
    return `<div class="tiles attn">${ATTN[p].map(([k, l]) => tile(p, k, l, f[k], win)).join("")}</div>`;
  }
  function overviewAttention(attn, win, P) {
    const pick = [["youtube", "watch_hours", "Watch time (h)"], ["instagram", "interactions", "Interactions"],
      ["pinterest", "outbound_clicks", "Outbound clicks"], ["linkedin", "ctr", "LinkedIn CTR"]];
    return `<div class="tiles attn">${pick.map(([p, k, l]) => { const f = derive(attn?.[p] || {}); const m = f[k];
      return `<div class="tile" style="--accent:${P[p].color}"><span class="label"><i class="dot ${P[p].cls}"></i>${esc(P[p].name)} · ${esc(l.replace("LinkedIn ", ""))}${m && m.win !== win ? `<span class="wtag">${WINL[m.win] || m.win}</span>` : ""}</span>
        ${vrow(m ? (PCT.has(k) ? pct(m.value) : fmt(m.value, 1)) : "–", m)}</div>`; }).join("")}</div>`;
  }
  const bars = (items, unit, max) => { const mx = max || Math.max(1, ...items.map(i => i.value || 0));
    return items.map(i => `<div class="brow"><span class="bl" title="${esc(i.label)}" tabindex="0"><span class="bn">${esc(i.label)}</span>${i.extra ? `<small>${esc(i.extra)}</small>` : ""}</span>
      <span class="bt"><i style="width:${Math.max(1.5, (i.value || 0) / mx * 100)}%"></i></span><b>${unit === "%" ? pct(i.value) : fmt(i.value)}</b></div>`).join(""); };
  function audience(p, d, P) {
    const groups = Object.entries(d.audience || {});
    const hint = { youtube: "YouTube Studio → Audience", instagram: "Meta Business Suite → Insights → Audience", pinterest: "Pinterest Analytics → Audience insights",
      linkedin: "LinkedIn Page → Analytics → Followers & Visitors" }[p];
    if (!groups.length) return `<div class="empty"><h3>No audience data yet</h3>Run <b>/analytics</b> in Claude on the laptop: it reads ${hint} and the next sync shows it here.</div>`;
    return `<div class="aud">${groups.map(([g, items]) => `<section class="acard"><h3>${esc(g)}</h3>${bars(items, "%", 100)}</section>`).join("")}</div>`;
  }
  function tops(d) {
    const groups = Object.entries(d.top || {});
    if (!groups.length) return "";
    return `<div class="aud tops">${groups.map(([g, items]) => `<section class="acard"><h3>${esc(g)}</h3>${bars(items, "n")}</section>`).join("")}</div>`;
  }
  function goals(attn) {
    const g = S.goals, a = attn || {};
    const cur = { yt_hours: a.youtube?.watch_hours?.value, yt_subs: a.youtube?.followers?.value, ig_followers: a.instagram?.followers?.value,
      clicks: Object.values(a).reduce((s, x) => s + (x.outbound_clicks?.value || 0), 0) };
    return `<div class="goals">${GOALS.map(([k, name]) => { const c = cur[k] || 0, t = Math.max(1, +g[k] || 1), p = Math.min(100, c / t * 100);
      return `<div class="goal"><div class="gh"><span>${esc(name)}</span><b>${fmt(c, 1)} / ${fmt(t)}</b></div><div class="gbar"><i style="width:${Math.max(p > 0 ? 1.5 : 0, p)}%"></i></div><small>${p < 10 ? p.toFixed(1) : Math.round(p)}%</small></div>`; }).join("")}</div>`;
  }
  /* ---------- Aetheria Sleep (second brand, one block per content format) ---------- */
  const AE_COLOR = "#8B7CF6";
  const aeTile = (label, m, v) => `<div class="tile" style="--accent:${AE_COLOR}"><span class="label">${esc(label)}</span>${vrow(v ?? (m ? fmt(m.value, 1) : "–"), m)}</div>`;
  /* compact overview strip: one tile per format, linking to the Aetheria page */
  function aetheriaSummary(a) {
    if (!a) return "";
    return `<a class="ae-link" href="#/aetheria"><div class="tiles attn">${a.formats.map(f => `<div class="tile" style="--accent:${AE_COLOR}">
      <span class="label"><i class="dot ae"></i>${esc(f.name)}</span><span class="val">${fmt(f.totals.views)}</span>
      <span class="ae-sub">views · ${f.posts.length} ${f.posts.length === 1 ? "post" : "posts"}</span></div>`).join("")}</div></a>`;
  }
  function aetheria(a, win) {
    if (!a) return `<div class="empty"><h3>No Aetheria Sleep data yet</h3>Run <b>/analytics</b> in Claude on the laptop.</div>`;
    const ch = flatFor(a.channel.metrics, win), ig = flatFor(a.formats.find(f => f.key === "aetheria_reels")?.metrics, win);
    const date = t => t ? new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : "";
    const post = p => { const t = esc(p.title || "Untitled");
      return `<div class="ae-row">${p.url ? `<a href="${esc(p.url)}" target="_blank" rel="noopener">${t}</a>` : `<span>${t}</span>`}
        <b>${fmt(p.views)}</b><small>${date(p.published_at)}${p.likes != null ? ` · ${fmt(p.likes)} likes` : ""}${p.reach != null ? ` · ${fmt(p.reach)} reached` : ""}${p.watch_hours != null ? ` · ${fmt(p.watch_hours, 1)} watch h` : ""}${p.views == null ? " · no numbers yet" : ""}</small></div>`; };
    const block = f => { const m = flatFor(f.metrics, win), t = f.totals;
      return `<section class="acard ae-card"><h3>${esc(f.name)}</h3><p class="ae-sub">${esc(f.network)} ${esc(f.handle)} · ${esc(f.command)}</p>
        <div class="ae-stats"><span><b class="val">${f.posts.length}</b>posts</span><span><b class="val">${fmt(t.views)}</b>views</span>
          ${f.key === "aetheria_reels" ? `<span><b class="val">${fmt(m.reach?.value ?? t.reach)}</b>reached</span>` : `<span><b class="val">${fmt(m.watch_hours?.value ?? t.watch_hours, 1)}</b>watch h</span>`}
          <span><b class="val">${fmt(t.likes)}</b>likes</span></div>
        ${f.posts.map(post).join("") || `<p class="ae-sub">Nothing published yet.</p>`}</section>`; };
    return `<div class="tiles attn">${aeTile("YouTube subscribers", ch.followers)}${aeTile("YouTube views", ch.views)}${aeTile("Watch time (h)", ch.watch_hours)}${aeTile("Instagram followers", ig.followers)}</div>
      <h2>Views by format</h2><section class="acard ae-chart">${bars(a.formats.map(f => ({ label: f.name, value: f.totals.views ?? null })), "n")}</section>
      <h2>By format</h2><div class="aud ae-formats">${a.formats.map(block).join("")}</div>`;
  }
  /* ---------- Wellness: owner's personal LinkedIn, outside every brand total ---------- */
  function wellness(w, win) {
    if (!w || !w.posts.length && !Object.keys(w.metrics).length) return `<div class="empty"><h3>No LinkedIn Wellness Posts data yet</h3>Run <b>/analytics</b> in Claude on the laptop.</div>`;
    const m = flatFor(w.metrics, win);
    const t = (k, l) => `<div class="tile" style="--accent:#D9668F"><span class="label">${l}${m[k] && m[k].win !== win && m[k].win !== "lifetime" ? `<span class="wtag">${WINL[m[k].win] || m[k].win}</span>` : ""}</span>${vrow(m[k] ? fmt(m[k].value, 1) : "–", m[k])}</div>`;
    const date = x => x ? new Date(x).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : "";
    const post = p => `<div class="ae-row">${p.url ? `<a href="${esc(p.url)}" target="_blank" rel="noopener">${esc(p.title)}</a>` : `<span>${esc(p.title)}</span>`}
      <b>${fmt(p.impressions)}</b><small>${date(p.published_at)} · ${fmt(p.likes)} reactions · ${fmt(p.comments)} comments</small></div>`;
    const aud = Object.entries(w.audience || {});
    return `<div class="tiles attn">${t("followers", "Followers")}${t("impressions", "Impressions")}${t("reach", "Members reached")}${t("engagements", "Engagements")}${t("likes", "Reactions")}${t("comments", "Comments")}</div>
      <h2>Posts</h2><section class="acard well-card"><p class="ae-sub">Impressions per post</p>${w.posts.map(post).join("")}</section>
      ${aud.length ? `<h2>Audience</h2><div class="aud">${aud.map(([g, items]) => `<section class="acard"><h3>${esc(g)}</h3>${bars(items, "%", 100)}</section>`).join("")}</div>` : ""}`;
  }
  /* Growth insights: Claude's strategy notes, one card per platform */
  const ADV_COLOR = { youtube: "#E8452C", instagram: "#F5A524", pinterest: "#18A999", linkedin: "#3B4FC4", aetheria_youtube: AE_COLOR, aetheria_reels: AE_COLOR, wellness_linkedin: "#D9668F" };
  function whatToPost(list) {
    if (!list?.length) return `<div class="empty"><h3>No strategy yet</h3>Run <b>/analytics</b> in Claude on the laptop.</div>`;
    return `<div class="aud advice">${list.map(a => `<section class="acard" style="border-top:3px solid ${ADV_COLOR[a.platform] || "var(--line)"}"><h3>${esc(a.name)}</h3><ul>${a.items.map(i => `<li>${esc(i)}</li>`).join("")}</ul></section>`).join("")}</div>`;
  }

  /* settings modal; host = { extras: html, wire(el), onChange() } */
  function openSettings(host) {
    document.getElementById("smd-modal")?.remove();
    const m = document.createElement("div");
    m.id = "smd-modal"; m.className = "smd-modal";
    const seg = (name, opts, cur) => `<div class="seg" data-seg="${name}" role="group">${opts.map(([v, l]) => `<button type="button" data-v="${v}" aria-pressed="${v === cur}">${l}</button>`).join("")}</div>`;
    m.innerHTML = `<div class="smd-card" role="dialog" aria-modal="true" aria-labelledby="smT">
      <div class="smd-head"><h2 id="smT">Settings</h2><button type="button" class="smd-x" data-close aria-label="Close">✕</button></div>
      <h3>Timeframe</h3>${seg("win", [["7d", "7 Days"], ["28d", "28 Days"], ["90d", "90 Days"]], S.win)}
      <p class="note">If a platform has not captured the chosen window yet, the nearest one is shown and tagged on the card.</p>
      <h3>Growth goals</h3><div class="gform">${GOALS.map(([k, , s]) => `<label>${s}<input inputmode="decimal" data-goal="${k}" value="${S.goals[k]}"></label>`).join("")}</div>
      <h3>Privacy</h3>
      <label class="sw"><input type="checkbox" id="smMask" ${S.mask ? "checked" : ""}><span>Screenshot privacy mode <small>Blurs numbers until you turn it off</small></span></label>
      ${host.extras || ""}
    </div>`;
    document.body.appendChild(m);
    const close = () => { m.remove(); };
    m.addEventListener("click", e => {
      if (e.target === m || e.target.closest("[data-close]")) return close();
      const b = e.target.closest(".seg button");
      if (b) { const n = b.parentElement.dataset.seg; S[n] = b.dataset.v; save(); b.parentElement.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", String(x === b))); host.onChange(n); }
    });
    m.querySelectorAll("[data-goal]").forEach(i => i.addEventListener("change", () => { const v = parseFloat(i.value); if (v > 0) { S.goals[i.dataset.goal] = v; save(); host.onChange("goals"); } else i.value = S.goals[i.dataset.goal]; }));
    m.querySelector("#smMask").addEventListener("change", e => { S.mask = e.target.checked; save(); });
    host.wire?.(m, close);
    m.querySelector("button, input").focus();
  }
  return { S: () => S, save, badge, flatFor, derive, attention, overviewAttention, audience, tops, goals, aetheria, aetheriaSummary, wellness, whatToPost, openSettings, esc, fmt, pct, WINL, LAB, PCT };
})();
