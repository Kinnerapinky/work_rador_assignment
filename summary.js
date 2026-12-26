// WorkRadar "AI" layer: priority scoring and the daily summary.
//
// For the MVP the summary is generated in the browser from the mock data with
// simple rules and sentence templates, so the app needs no API key and always works.
// In production, generateSummary() would send the same item list to an LLM
// (for example Claude through a Supabase Edge Function) with a prompt like:
//   "You are a chief of staff for an engineering manager. From these work items,
//    write 4 short sections: Top work today, What happened today,
//    Needs attention now, Who is blocked. Name people and items. Max 3 bullets each."
// and show the model's answer in the same card.

window.WR_AI = (function () {
  const S = window.WR_STORE;
  const HOUR = 3600 * 1000;
  const PRIO_LABEL = ["Critical", "High", "Medium", "Low"];

  // Higher score = shows higher in the Priority Feed.
  // Priority matters most, then blocked work, unassigned work and fresh items.
  function score(it) {
    if (it.status === "done") return -1;
    let s = [100, 60, 30, 10][it.priority];
    if (it.status === "blocked") s += 25;
    if (!it.assignee) s += 15;
    const ageH = (Date.now() - it.createdAt) / HOUR;
    if (ageH < 2) s += 10;          // brand new
    if (ageH > 24) s += 8;          // getting old
    if (it.status === "in_progress") s -= 5; // someone is already on it
    return s;
  }

  function active() {
    return S.all().filter(i => i.status !== "done" && !S.isSnoozed(i));
  }

  function ranked(list) {
    return list.slice().sort((a, b) => score(b) - score(a) || b.createdAt - a.createdAt);
  }

  function isToday(ts) {
    if (!ts) return false;
    const d = new Date(ts), n = new Date();
    return d.getFullYear() === n.getFullYear() && d.getMonth() === n.getMonth() && d.getDate() === n.getDate();
  }

  function first(name) { return name ? name.split(" ")[0] : "nobody"; }
  function who(it) { const p = S.person(it.assignee); return p ? first(p.name) : "unassigned"; }

  // Build the 4-section summary. `variant` lets the Regenerate button reword it.
  function generateSummary(variant) {
    const act = active();
    const all = S.all();
    const critical = act.filter(i => i.priority === 0);
    const blocked = act.filter(i => i.status === "blocked");
    const unassigned = act.filter(i => !i.assignee && i.priority <= 2);
    const doneToday = all.filter(i => i.status === "done" && isToday(i.doneAt));
    const newToday = all.filter(i => Date.now() - i.createdAt < 12 * HOUR);

    // Section 3 is built first so Section 1 can skip anything it already lists.
    // Section 3: needs attention now (critical first, then work with no owner)
    const attention = [];
    critical.slice(0, 3).forEach(i => attention.push({ id: i.id, text: i.title + (i.assignee ? " (" + who(i) + ")" : " (no owner yet)") }));
    unassigned.slice(0, 2).forEach(i => attention.push({ id: i.id, text: "Needs an owner: " + i.title }));
    const shown = attention.map(a => a.id);

    // Section 1: top work for the day (the next most important items)
    const top = ranked(act).filter(i => !shown.includes(i.id)).slice(0, 3);
    const topWork = top.map(i => ({ id: i.id, text: i.title + " (" + PRIO_LABEL[i.priority] + ", " + who(i) + ")" }));

    // Section 2: what happened
    const bySource = {};
    newToday.forEach(i => { bySource[i.source] = (bySource[i.source] || 0) + 1; });
    const srcText = Object.keys(bySource).map(k => bySource[k] + " from " + S.label(k)).join(", ");
    const happened = [];
    if (newToday.length) happened.push({ text: newToday.length + " new items came in (" + srcText + ")" });
    doneToday.slice(0, 3).forEach(i => happened.push({ id: i.id, text: who(i) + " finished: " + i.title }));
    if (doneToday.length > 3) happened.push({ text: "and " + (doneToday.length - 3) + " more finished" });

    // Section 4: who is blocked, grouped by person
    const blockedPeople = {};
    blocked.forEach(i => { (blockedPeople[i.assignee || "none"] = blockedPeople[i.assignee || "none"] || []).push(i); });
    const blockedList = Object.keys(blockedPeople).map(pid => {
      const its = blockedPeople[pid];
      const p = S.person(pid);
      return { id: its[0].id, text: (p ? first(p.name) : "Unassigned") + ": " + its.map(i => i.blockedReason ? i.blockedReason.charAt(0).toLowerCase() + i.blockedReason.slice(1) : i.title).join("; ") };
    });

    // Headline: one sentence the manager can read in 3 seconds.
    const names = Object.keys(blockedPeople).filter(k => k !== "none").map(k => first(S.person(k).name));
    const heads = [
      critical.length + " critical " + (critical.length === 1 ? "issue needs" : "issues need") + " you today" +
        (names.length ? ", and " + names.length + (names.length === 1 ? " person is" : " people are") + " blocked (" + names.join(", ") + ")." : ", and nobody is blocked."),
      "Start with \u201c" + (ranked(act)[0] ? ranked(act)[0].title : "your inbox") + "\u201d. " +
        (unassigned.length ? unassigned.length + " items still have no owner." : "Every item has an owner."),
      doneToday.length + " items closed so far today. " + blocked.length + " blocked " + (blocked.length === 1 ? "item is" : "items are") + " slowing the team down."
    ];
    const headline = act.length ? heads[(variant || 0) % heads.length] : "Nothing open right now. The team is all caught up.";

    return {
      headline,
      generatedAt: Date.now(),
      itemCount: all.length,
      sections: [
        { key: "top", title: "Top work today", items: topWork, empty: "Nothing urgent on the list." },
        { key: "happened", title: "What happened today", items: happened, empty: "No activity yet today." },
        { key: "attention", title: "Needs attention now", items: attention, empty: "Nothing needs you right now.", alert: true },
        { key: "blocked", title: "Who is blocked", items: blockedList, empty: "Nobody is blocked." }
      ]
    };
  }

  return { score, ranked, active, isToday, generateSummary, PRIO_LABEL };
})();
