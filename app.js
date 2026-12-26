// WorkRadar app: routing, screens and actions.
// Screens: #dashboard, #feed, #search, #item-<id>. Each screen is a function that
// returns HTML; render() picks one based on the URL hash.
{
  const S = window.WR_STORE;
  const AI = window.WR_AI;
  const $ = sel => document.querySelector(sel);
  const view = $("#view");

  // ---------- small helpers ----------
  const esc = v => String(v == null ? "" : v).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  function ago(ts) {
    const m = Math.round((Date.now() - ts) / 60000);
    if (m < 1) return "just now";
    if (m < 60) return m + " min ago";
    const h = Math.round(m / 60);
    if (h < 24) return h + " h ago";
    const d = Math.round(h / 24);
    return d === 1 ? "yesterday" : d + " days ago";
  }
  function when(ts) {
    return new Date(ts).toLocaleString([], { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  }
  function initials(name) { return name.split(" ").map(w => w[0]).join("").slice(0, 2); }
  function avatar(p, lg) {
    if (!p) return '<span class="avatar' + (lg ? " lg" : "") + '" style="background:#8aa0b5">?</span>';
    return '<span class="avatar' + (lg ? " lg" : "") + '" style="background:' + esc(p.color) + '" aria-hidden="true">' + esc(initials(p.name)) + "</span>";
  }
  function prioBadge(it) { return '<span class="badge b-p' + it.priority + '">' + AI.PRIO_LABEL[it.priority] + "</span>"; }
  function srcBadge(it) { return '<span class="badge b-' + it.source + '">' + esc(S.label(it.source)) + "</span>"; }
  function statusBadge(it) {
    if (S.isSnoozed(it)) return '<span class="badge b-snoozed">Snoozed</span>';
    const map = { open: ["b-status", "Open"], in_progress: ["b-progress", "In progress"], blocked: ["b-blocked", "Blocked"], done: ["b-done", "Done"] };
    const m = map[it.status];
    return '<span class="badge ' + m[0] + '">' + m[1] + "</span>";
  }

  // ---------- UI state (not saved) ----------
  const ui = {
    feed: { source: "all", status: "active", assignee: "all" },
    query: "",
    summaryVariant: 0,
    summaryLoading: false,
    syncError: false
  };

  // ---------- shared row ----------
  function row(it) {
    const p = S.person(it.assignee);
    const extra = it.status === "blocked" && it.blockedReason && !S.isSnoozed(it)
      ? '<span class="blocked-note">Blocked: ' + esc(it.blockedReason) + "</span>" : "";
    const snz = S.isSnoozed(it) ? '<span>Snoozed until ' + esc(when(it.snoozedUntil)) + "</span>" : "";
    return '<a class="row' + (it.status === "done" ? " done" : "") + '" href="#item-' + it.id + '">' +
      '<span class="prio p' + it.priority + '" aria-hidden="true"></span>' +
      '<span><span class="rt">' + esc(it.title) + '</span><span class="rsub">' +
      prioBadge(it) + srcBadge(it) + statusBadge(it) + "<span>" + esc(it.ref) + "</span><span>" + ago(it.createdAt) + "</span>" + extra + snz +
      "</span></span>" +
      '<span class="who">' + avatar(p) + '<span class="small-note">' + esc(p ? p.name.split(" ")[0] : "Unassigned") + "</span></span></a>";
  }

  function emptyState(title, text, btn) {
    return '<div class="state"><svg width="56" height="56" viewBox="0 0 56 56" fill="none" aria-hidden="true"><circle cx="28" cy="28" r="26" stroke="#4fb3e8" stroke-width="3"/><path d="m18 29 7 7 13-15" stroke="#4fb3e8" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
      "<h2>" + esc(title) + "</h2><p>" + esc(text) + "</p>" + (btn || "") + "</div>";
  }
  function errorState(title, text, btn) {
    return '<div class="state error"><svg width="56" height="56" viewBox="0 0 56 56" fill="none" aria-hidden="true"><circle cx="28" cy="28" r="26" stroke="#ff7a1a" stroke-width="3"/><path d="M28 16v15M28 38v2" stroke="#ff7a1a" stroke-width="4" stroke-linecap="round"/></svg>' +
      "<h2>" + esc(title) + "</h2><p>" + esc(text) + "</p>" + (btn || "") + "</div>";
  }

  // ---------- Dashboard ----------
  function dashboard() {
    const all = S.all();
    const act = AI.active();
    const stats = [
      { n: act.length, l: "Open items", href: "#feed" },
      { n: act.filter(i => i.priority === 0).length, l: "Critical", hot: true, href: "#feed" },
      { n: act.filter(i => i.status === "blocked").length, l: "Blocked", href: "#feed" },
      { n: all.filter(i => i.status === "done" && AI.isToday(i.doneAt)).length, l: "Done today", href: "#feed" }
    ];
    const hour = new Date().getHours();
    const greet = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

    let html = '<div class="page-head"><div><h1>' + greet + '</h1><p>Here is your team\'s work across Slack, Jira, GitHub and Email.</p></div></div>';

    if (S.loadError()) {
      html += '<div class="banner" role="alert"><p><b>Couldn\'t connect to Supabase.</b> Showing the built-in sample data instead. Check the URL and anon key in config.js. Details: ' + esc(S.loadError()) + '</p><button class="btn small" data-act="reload">Try again</button></div>';
    }
    if (ui.syncError) {
      html += '<div class="banner" role="alert"><p><b>Jira didn\'t refresh.</b> You\'re seeing Jira items from the last sync. Slack, GitHub and Email are up to date.</p><button class="btn small" data-act="retry">Retry</button></div>';
    }

    html += '<div class="stats">' + stats.map(s =>
      '<a class="stat' + (s.hot ? " hot" : "") + '" href="' + s.href + '"><div class="n">' + s.n + '</div><div class="l">' + s.l + "</div></a>").join("") + "</div>";

    html += summaryCard();

    // Top of the feed + team load
    const top = AI.ranked(act).slice(0, 5);
    const load = S.team.map(p => {
      const mine = act.filter(i => i.assignee === p.id);
      return { p, n: mine.length, b: mine.filter(i => i.status === "blocked").length };
    });
    const max = Math.max(1, ...load.map(l => l.n));

    html += '<div class="two"><section><div class="section-title"><h2>Top of your priority feed</h2><a href="#feed">See all ' + act.length + "</a></div>" +
      (top.length ? '<div class="list">' + top.map(row).join("") + "</div>" : emptyState("All caught up", "Nothing is open. New work from your tools will show up here.")) +
      '</section><section class="card"><div class="section-title"><h2>Team load</h2></div><div class="team">' +
      load.map(l => '<div class="mate">' + avatar(l.p) + '<span class="nm">' + esc(l.p.name.split(" ")[0]) + '</span><span class="bar"><i style="width:' + (l.n / max * 100) + '%"></i></span><span class="num">' + l.n + " open" + (l.b ? ", " + l.b + " blocked" : "") + "</span></div>").join("") +
      '</div><p class="small-note" style="margin:14px 0 0">Unassigned: ' + act.filter(i => !i.assignee).length + " items</p></section></div>";
    return html;
  }

  function summaryCard() {
    if (ui.syncError) {
      return '<section class="summary" aria-live="polite"><div class="summary-head"><span class="ai-tag">AI summary</span></div>' +
        '<p class="headline">The summary couldn\'t be generated because Jira data is out of date.</p>' +
        '<button class="btn primary" data-act="retry">Try again</button></section>';
    }
    const sum = AI.generateSummary(ui.summaryVariant);
    return '<section class="summary' + (ui.summaryLoading ? " loading" : "") + '" aria-live="polite" aria-busy="' + ui.summaryLoading + '">' +
      '<div class="summary-head"><span class="ai-tag"><svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M8 0l1.8 5.2L15 7l-5.2 1.8L8 14l-1.8-5.2L1 7l5.2-1.8z"/></svg>AI summary</span>' +
      '<span class="meta">Generated ' + (ui.summaryLoading ? "now…" : "from " + sum.itemCount + " items across 4 sources, " + ago(sum.generatedAt)) + "</span>" +
      '<button class="btn-ghost-dark" data-act="regen">' + (ui.summaryLoading ? "Generating…" : "Regenerate") + "</button></div>" +
      '<p class="headline">' + esc(sum.headline) + "</p>" +
      '<div class="summary-grid">' + sum.sections.map(sec =>
        '<div class="sbox' + (sec.alert ? " alert" : "") + '"><h3>' + esc(sec.title) + "</h3>" +
        (sec.items.length ? "<ul>" + sec.items.map(x => "<li>" + (x.id ? '<a href="#item-' + x.id + '">' + esc(x.text) + "</a>" : esc(x.text)) + "</li>").join("") + "</ul>"
          : '<p class="none">' + esc(sec.empty) + "</p>") + "</div>").join("") +
      "</div></section>";
  }

  // ---------- Priority feed ----------
  function feedList() {
    const f = ui.feed;
    let list = S.all().filter(it => {
      if (f.source !== "all" && it.source !== f.source) return false;
      if (f.assignee !== "all" && (it.assignee || "none") !== f.assignee) return false;
      const snz = S.isSnoozed(it);
      switch (f.status) {
        case "active": return it.status !== "done" && !snz;
        case "snoozed": return snz;
        case "done": return it.status === "done";
        case "all": return true;
        default: return it.status === f.status && !snz;
      }
    });
    return f.status === "done" ? list.sort((a, b) => b.doneAt - a.doneAt) : AI.ranked(list);
  }

  function feed() {
    const f = ui.feed;
    const sources = ["all", "slack", "jira", "github", "email"];
    const list = feedList();
    const filtered = f.source !== "all" || f.status !== "active" || f.assignee !== "all";
    return '<div class="page-head"><div><h1>Priority feed</h1><p>Everything from your tools in one list, most important first.</p></div></div>' +
      '<div class="filters"><div class="chips" role="group" aria-label="Filter by source">' +
      sources.map(s => '<button class="chip" data-act="src" data-v="' + s + '" aria-pressed="' + (f.source === s) + '">' + (s === "all" ? "All sources" : S.label(s)) + "</button>").join("") +
      '</div><label class="small-note" for="fStatus">Status</label><select id="fStatus" data-act="status">' +
      [["active", "Active"], ["open", "Open"], ["in_progress", "In progress"], ["blocked", "Blocked"], ["snoozed", "Snoozed"], ["done", "Done"], ["all", "Everything"]]
        .map(o => '<option value="' + o[0] + '"' + (f.status === o[0] ? " selected" : "") + ">" + o[1] + "</option>").join("") +
      '</select><label class="small-note" for="fWho">Assignee</label><select id="fWho" data-act="who"><option value="all">Anyone</option><option value="none"' + (f.assignee === "none" ? " selected" : "") + ">Unassigned</option>" +
      S.team.map(p => '<option value="' + p.id + '"' + (f.assignee === p.id ? " selected" : "") + ">" + esc(p.name) + "</option>").join("") + "</select>" +
      (filtered ? '<button class="btn small" data-act="clear">Clear filters</button>' : "") + "</div>" +
      '<p class="count-line">' + list.length + (list.length === 1 ? " item" : " items") + "</p>" +
      (list.length ? '<div class="list">' + list.map(row).join("") + "</div>"
        : emptyState(filtered ? "No items match these filters" : "All caught up", filtered ? "Try another source, status or person, or clear the filters." : "Nothing is open right now.",
          filtered ? '<button class="btn primary" data-act="clear">Clear filters</button>' : ""));
  }

  // ---------- Search ----------
  function matches(it, q) {
    const p = S.person(it.assignee);
    const hay = [it.title, it.description, it.ref, S.label(it.source), p ? p.name : "unassigned", it.blockedReason, it.status === "blocked" ? "blocked" : ""].join(" ").toLowerCase();
    return q.split(/\s+/).every(w => hay.includes(w));
  }
  function search() {
    const q = ui.query.trim().toLowerCase();
    const results = q ? AI.ranked(S.all().filter(it => matches(it, q))).concat([]) : [];
    const tips = ["Priya", "Jira", "blocked", "payment", "Acme"];
    let body;
    if (!q) {
      body = '<div class="state"><h2>Search across every tool</h2><p>Look up an item by its title, a person or a source.</p><div class="chips" style="justify-content:center">' +
        tips.map(t => '<button class="chip" data-act="tip" data-v="' + t + '">' + t + "</button>").join("") + "</div></div>";
    } else if (!results.length) {
      body = emptyState("No results for \u201c" + ui.query.trim() + "\u201d", "Check the spelling, or search for a person's name, a source like Jira, or a word from the title.",
        '<button class="btn" data-act="tip" data-v="">Clear search</button>');
    } else {
      body = '<p class="count-line">' + results.length + (results.length === 1 ? " result" : " results") + "</p><div class=\"list\">" + results.map(row).join("") + "</div>";
    }
    return '<div class="page-head"><div><h1>Search</h1><p>Find any item by title, person or source.</p></div></div>' +
      '<form class="filters" data-form="search" role="search"><input id="searchPage" type="search" value="' + esc(ui.query) + '" placeholder="Try \u201cPriya\u201d or \u201cpayment\u201d" aria-label="Search work items" style="flex:1;min-height:44px;border:1px solid var(--line);border-radius:10px;padding:0 14px;background:var(--panel);font-size:16px"><button class="btn primary">Search</button></form>' + body;
  }

  // ---------- Item detail ----------
  function nextMonday9() {
    const d = new Date(); d.setDate(d.getDate() + ((8 - d.getDay()) % 7 || 7)); d.setHours(9, 0, 0, 0); return d.getTime();
  }
  function tomorrow9() { const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(9, 0, 0, 0); return d.getTime(); }

  function detail(id) {
    const it = S.get(id);
    if (!it) {
      return errorState("We couldn't find that item", "It may have been removed from its source tool, or the link is wrong.", '<a class="btn primary" href="#feed">Back to the feed</a>');
    }
    const p = S.person(it.assignee);
    const snz = S.isSnoozed(it);
    const done = it.status === "done";
    return '<a class="back" href="#feed">\u2190 Priority feed</a><div class="detail"><article class="card">' +
      '<div class="rsub" style="margin:0">' + prioBadge(it) + srcBadge(it) + statusBadge(it) + "<span>" + esc(it.ref) + "</span></div>" +
      "<h1>" + esc(it.title) + "</h1>" +
      (it.status === "blocked" && it.blockedReason ? '<div class="callout"><b>Blocked:</b> ' + esc(it.blockedReason) + "</div>" : "") +
      (snz ? '<div class="callout snz"><b>Snoozed</b> until ' + esc(when(it.snoozedUntil)) + '. It\'s hidden from the feed and the summary until then. <button class="btn small" data-act="unsnooze">Unsnooze</button></div>' : "") +
      '<p class="desc">' + esc(it.description) + "</p>" +
      '<dl class="facts"><dt>Source</dt><dd>' + esc(S.label(it.source)) + " \u00b7 " + esc(it.ref) + "</dd>" +
      "<dt>Owner</dt><dd>" + (p ? '<span class="who">' + avatar(p) + esc(p.name) + ' <span class="small-note">' + esc(p.role) + "</span></span>" : "Unassigned") + "</dd>" +
      "<dt>Created</dt><dd>" + esc(when(it.createdAt)) + " (" + ago(it.createdAt) + ")</dd>" +
      "<dt>Priority score</dt><dd>" + AI.score(it) + ' <span class="small-note">(used to sort the feed)</span></dd></dl>' +
      '<h2 style="margin:24px 0 12px">Activity</h2><ul class="timeline">' +
      it.log.slice().sort((a, b) => b.at - a.at).map(l => "<li><span>" + esc(l.text) + "<time>" + esc(when(l.at)) + "</time></span></li>").join("") +
      '</ul></article><aside class="card actions" aria-label="Actions"><h2>Actions</h2>' +
      '<div><label for="assignSel">Assign</label><div class="assign-row"><select id="assignSel"><option value="">Unassigned</option>' +
      S.team.map(m => '<option value="' + m.id + '"' + (m.id === it.assignee ? " selected" : "") + ">" + esc(m.name) + "</option>").join("") +
      '</select><button class="btn primary" data-act="assign">Assign</button></div></div>' +
      "<div><label>Status</label>" + (done
        ? '<button class="btn" data-act="reopen" style="width:100%">Reopen</button>'
        : '<button class="btn primary" data-act="done" style="width:100%">\u2713 Mark done</button>') + "</div>" +
      (done ? "" : '<div><label>Snooze</label><div class="snooze-opts">' +
        '<button class="btn small" data-act="snooze" data-v="hour">1 hour</button>' +
        '<button class="btn small" data-act="snooze" data-v="tomorrow">Tomorrow 9 AM</button>' +
        '<button class="btn small" data-act="snooze" data-v="week">Next week</button></div></div>') +
      '<p class="small-note" style="margin:0">Changes are saved in this browser. In production they would sync back to ' + esc(S.label(it.source)) + ".</p>" +
      "</aside></div>";
  }

  // ---------- routing ----------
  function route() {
    const h = location.hash.slice(1) || "dashboard";
    if (h.startsWith("item-")) return { name: "item", id: parseInt(h.slice(5), 10) };
    if (["dashboard", "feed", "search"].includes(h)) return { name: h };
    return { name: "notfound" };
  }

  function render() {
    const r = route();
    document.querySelectorAll(".nav a").forEach(a => a.setAttribute("aria-current", a.dataset.page === (r.name === "item" ? "feed" : r.name) ? "page" : "false"));
    $("#feedCount").textContent = AI.active().length;
    $("#jiraDot").className = "dot" + (ui.syncError ? " bad" : "");
    $("#jiraState").textContent = ui.syncError ? "sync failed" : "synced";
    $("#dataMode").textContent = S.mode() === "supabase" ? "Data: Supabase database (live)" : "Data: sample data in this browser";
    $("#resetBtn").textContent = S.mode() === "supabase" ? "Reload from Supabase" : "Reset demo data";
    try {
      if (r.name === "dashboard") view.innerHTML = dashboard();
      else if (r.name === "feed") view.innerHTML = feed();
      else if (r.name === "search") view.innerHTML = search();
      else if (r.name === "item") view.innerHTML = detail(r.id);
      else view.innerHTML = errorState("Page not found", "That page doesn't exist in WorkRadar.", '<a class="btn primary" href="#dashboard">Go to the dashboard</a>');
    } catch (e) {
      console.error(e);
      view.innerHTML = errorState("Something went wrong", "WorkRadar couldn't show this page. Reloading usually fixes it.", '<button class="btn primary" data-act="reload">Reload</button>');
    }
  }

  // ---------- toast with undo ----------
  let toastTimer, undoFn;
  function toast(text, undo) {
    const t = $("#toast");
    $("#toastText").textContent = text;
    undoFn = undo || null;
    $("#toastUndo").hidden = !undo;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.hidden = true; }, 5000);
  }
  $("#toastUndo").addEventListener("click", () => {
    if (undoFn) { undoFn(); undoFn = null; render(); }
    $("#toast").hidden = true;
  });

  function snap(it) { return { status: it.status, assignee: it.assignee, snoozedUntil: it.snoozedUntil, doneAt: it.doneAt }; }

  // ---------- events ----------
  document.addEventListener("click", e => {
    const b = e.target.closest("[data-act]");
    if (!b || b.tagName === "SELECT") return;
    const act = b.dataset.act;
    const r = route();
    const it = r.name === "item" ? S.get(r.id) : null;
    const before = it ? snap(it) : null;
    const undo = it ? () => S.restore(it.id, before) : null;

    if (act === "src") { ui.feed.source = b.dataset.v; render(); }
    else if (act === "clear") { ui.feed = { source: "all", status: "active", assignee: "all" }; render(); }
    else if (act === "tip") { ui.query = b.dataset.v; render(); }
    else if (act === "regen") {
      ui.summaryLoading = true; render();
      setTimeout(() => { ui.summaryVariant++; ui.summaryLoading = false; render(); }, 700);
    }
    else if (act === "retry") {
      ui.summaryLoading = true; ui.syncError = false; render();
      setTimeout(() => { ui.summaryLoading = false; render(); toast("Jira synced. The summary is up to date."); }, 700);
    }
    else if (act === "simulate") { ui.syncError = !ui.syncError; location.hash = "#dashboard"; render(); }
    else if (act === "reset") {
      S.reset().then(() => { render(); toast(S.mode() === "supabase" ? "Reloaded from Supabase." : "Demo data reset."); })
        .catch(err => toast("Couldn't reload: " + err.message));
    }
    else if (act === "reload") location.reload();
    else if (it && act === "assign") {
      const v = $("#assignSel").value || null;
      if (v === it.assignee) { toast("Already assigned to " + (v ? S.person(v).name : "nobody") + "."); return; }
      S.assign(it.id, v); render();
      toast(v ? "Assigned to " + S.person(v).name + "." : "Unassigned.", undo);
    }
    else if (it && act === "done") { S.markDone(it.id); render(); toast("Marked done.", undo); }
    else if (it && act === "reopen") { S.reopen(it.id); render(); toast("Reopened.", undo); }
    else if (it && act === "snooze") {
      const v = b.dataset.v;
      const until = v === "hour" ? Date.now() + 3600000 : v === "tomorrow" ? tomorrow9() : nextMonday9();
      S.snooze(it.id, until, when(until)); render();
      toast("Snoozed until " + when(until) + ".", undo);
    }
    else if (it && act === "unsnooze") { S.unsnooze(it.id); render(); toast("Snooze removed.", undo); }
  });

  document.addEventListener("change", e => {
    const a = e.target.dataset.act;
    if (a === "status") { ui.feed.status = e.target.value; render(); }
    if (a === "who") { ui.feed.assignee = e.target.value; render(); }
  });

  // Top bar search and search page form both go to #search.
  document.addEventListener("submit", e => {
    e.preventDefault();
    const input = e.target.querySelector("input");
    ui.query = input ? input.value : "";
    if (e.target.id === "topSearch") input.value = "";
    if (location.hash !== "#search") location.hash = "#search"; else render();
  });

  // Search results update as you type on the Search page.
  document.addEventListener("input", e => {
    if (e.target.id !== "searchPage") return;
    ui.query = e.target.value;
    render();
    const box = $("#searchPage");
    box.focus();
    box.setSelectionRange(box.value.length, box.value.length);
  });

  window.addEventListener("hashchange", () => { if (ready) { render(); window.scrollTo(0, 0); } });

  // Start: load the data (from Supabase or the sample data), then draw the first screen.
  let ready = false;
  S.setSaveErrorHandler(msg => toast(msg));
  S.init().then(() => { ready = true; render(); });
}
