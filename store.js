// WorkRadar store: holds the work items and saves the manager's actions.
//
// It works in one of two modes:
// 1. Supabase mode: when config.js has a Project URL and anon key, items, team members
//    and the activity history are read from the Supabase database, and every action
//    (assign, done, snooze) is written back to it.
// 2. Sample-data mode: when config.js is empty, or Supabase can't be reached, it uses
//    the mock data in data.js and saves actions in the browser's localStorage.

window.WR_STORE = (function () {
  const KEY = "workradar.v1";
  const MIN = 60 * 1000;
  const base = window.WR_DATA;
  const cfg = window.WR_CONFIG || {};
  const SUPABASE_JS = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/dist/umd/supabase.js";

  let mode = "sample";        // "sample" or "supabase"
  let loadError = null;       // set if Supabase was configured but failed
  let db = null;              // Supabase client
  let onSaveError = () => {}; // the app sets this to show a message
  const team = [];            // filled by init()
  let items = [];

  // ---------- sample-data mode (localStorage) ----------
  function readSaved() {
    try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; }
  }
  function writeSaved(s) {
    try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* storage blocked: changes last until reload */ }
  }
  let saved = readSaved();
  saved.overrides = saved.overrides || {};

  function buildSampleItems() {
    const now = Date.now();
    return base.items.map(raw => {
      const it = Object.assign({}, raw);
      it.createdAt = now - raw.createdAgo * MIN;
      it.doneAt = raw.doneAgo != null ? now - raw.doneAgo * MIN : null;
      it.snoozedUntil = null;
      it.log = [{ at: it.createdAt, text: "Created in " + label(raw.source) + " (" + raw.ref + ")" }];
      if (it.doneAt) it.log.push({ at: it.doneAt, text: "Marked done" });
      const o = saved.overrides[it.id];
      if (o) {
        ["status", "assignee", "snoozedUntil", "doneAt"].forEach(k => { if (k in o) it[k] = o[k]; });
        if (o.log) it.log = it.log.concat(o.log);
      }
      return it;
    });
  }

  // ---------- Supabase mode ----------
  function loadScript(src) {
    return new Promise((ok, fail) => {
      const s = document.createElement("script");
      s.src = src; s.onload = ok; s.onerror = () => fail(new Error("Couldn't load the Supabase library"));
      document.head.appendChild(s);
    });
  }
  const ms = v => (v ? new Date(v).getTime() : null);
  const iso = v => (v ? new Date(v).toISOString() : null);

  async function loadFromSupabase() {
    if (!window.supabase) await loadScript(SUPABASE_JS);
    db = window.supabase.createClient(cfg.supabaseUrl.trim(), cfg.supabaseAnonKey.trim());
    const [t, w, a] = await Promise.all([
      db.from("team_members").select("*").order("name"),
      db.from("work_items").select("*").order("id"),
      db.from("item_activity").select("*").order("at")
    ]);
    const err = t.error || w.error || a.error;
    if (err) throw new Error(err.message);
    if (!w.data.length) throw new Error("The work_items table is empty. Run supabase.sql again.");
    team.splice(0, team.length, ...t.data.map(r => ({ id: r.id, name: r.name, role: r.role || "", color: r.color || "#4d6178" })));
    items = w.data.map(r => {
      const it = {
        id: r.id, title: r.title, description: r.description || "", source: r.source, ref: r.ref || "",
        priority: r.priority, status: r.status, assignee: r.assignee, blockedReason: r.blocked_reason,
        createdAt: ms(r.created_at), doneAt: ms(r.done_at), snoozedUntil: ms(r.snoozed_until)
      };
      it.log = [{ at: it.createdAt, text: "Created in " + label(it.source) + " (" + it.ref + ")" }];
      if (it.doneAt) it.log.push({ at: it.doneAt, text: "Marked done" });
      a.data.filter(x => x.item_id === r.id).forEach(x => it.log.push({ at: ms(x.at), text: x.text }));
      return it;
    });
  }

  // Write one item's changes and a history line to Supabase.
  async function saveToSupabase(it, logText) {
    const u = await db.from("work_items").update({
      status: it.status, assignee: it.assignee, done_at: iso(it.doneAt), snoozed_until: iso(it.snoozedUntil)
    }).eq("id", it.id);
    if (u.error) throw new Error(u.error.message);
    const l = await db.from("item_activity").insert({ item_id: it.id, text: logText });
    if (l.error) throw new Error(l.error.message);
  }

  // ---------- start-up ----------
  async function init() {
    const configured = cfg.supabaseUrl && cfg.supabaseAnonKey;
    if (configured) {
      try {
        await loadFromSupabase();
        mode = "supabase";
        return;
      } catch (e) {
        console.error(e);
        loadError = e.message || String(e);
      }
    }
    mode = "sample";
    team.splice(0, team.length, ...base.team);
    items = buildSampleItems();
  }

  // ---------- shared ----------
  function label(src) {
    return { slack: "Slack", jira: "Jira", github: "GitHub", email: "Email" }[src] || src;
  }
  function person(id) { return team.find(p => p.id === id) || null; }

  function update(id, changes, logText) {
    const it = items.find(i => i.id === id);
    if (!it) return null;
    Object.assign(it, changes);
    const entry = { at: Date.now(), text: logText };
    it.log.push(entry);
    if (mode === "supabase") {
      saveToSupabase(it, logText).catch(e => onSaveError("Couldn't save to Supabase: " + e.message));
    } else {
      const o = saved.overrides[id] || (saved.overrides[id] = {});
      Object.assign(o, changes);
      (o.log = o.log || []).push(entry);
      writeSaved(saved);
    }
    return it;
  }

  return {
    init,
    team,
    label,
    person,
    mode: () => mode,
    loadError: () => loadError,
    setSaveErrorHandler: fn => { onSaveError = fn; },
    all: () => items,
    get: id => items.find(i => i.id === id) || null,
    isSnoozed: it => !!(it.snoozedUntil && it.snoozedUntil > Date.now()),

    assign(id, personId) {
      const p = person(personId);
      return update(id, { assignee: personId || null }, p ? "Assigned to " + p.name : "Unassigned");
    },
    markDone(id) { return update(id, { status: "done", doneAt: Date.now(), snoozedUntil: null }, "Marked done"); },
    reopen(id) { return update(id, { status: "open", doneAt: null }, "Reopened"); },
    snooze(id, until, text) { return update(id, { snoozedUntil: until }, "Snoozed until " + text); },
    unsnooze(id) { return update(id, { snoozedUntil: null }, "Snooze removed"); },

    // Put an item back to how it was before a change (used by the Undo button).
    restore(id, snap) { return update(id, snap, "Undid the last change"); },

    // Sample mode: forget saved changes. Supabase mode: read the database again.
    async reset() {
      if (mode === "supabase") { await loadFromSupabase(); return; }
      saved = { overrides: {} };
      writeSaved(saved);
      items = buildSampleItems();
    }
  };
})();
