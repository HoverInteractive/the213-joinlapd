/* Open positions: the list, and one position with its application form.
   Loaded after join.js, which has HIRING, applicationForm() and loginGate(). */
(async () => {
  const $ = (s) => document.querySelector(s);
  const listView = $("#list-view");
  const jobView = $("#job-view");
  const list = $(".jobs");
  const note = $(".jobs-note");
  const metaOf = (unit, who) => [unit, who].filter(Boolean).join(" · ");
  const EVERYONE = "Open to everyone";
  const say = (text) => { note.textContent = text; note.hidden = !text; };

  let positions;
  try {
    const res = await fetch("assets/data/positions.json", { cache: "no-cache" });
    if (!res.ok) throw new Error(res.status);
    positions = await res.json();
  } catch {
    say("The positions couldn't be loaded. Try again in a few minutes.");
    return;
  }

  const id = new URLSearchParams(location.search).get("position");
  const job = positions.find((p) => p.id === id);
  if (job) return showJob(job);

  // The normal police officer application is on the front page and follows the LAPD open/closed switch.
  const rows = positions.map((p) => ({ title: p.title, meta: metaOf(p.unit, EVERYONE), href: `positions.html?position=${encodeURIComponent(p.id)}` }));
  if (HIRING) rows.unshift({ title: "Police Officer", meta: metaOf("Patrol", EVERYONE), href: "./#apply" });
  say(id ? "That position is no longer open." : rows.length ? "" : "There are no open positions right now. We announce new ones in our Discord.");
  for (const r of rows) {
    const a = document.createElement("a");
    a.className = "job";
    a.href = r.href;
    const text = document.createElement("span");
    const title = document.createElement("b");
    title.textContent = r.title;
    const meta = document.createElement("small");
    meta.textContent = r.meta;
    text.append(title, meta);
    a.append(text);
    a.insertAdjacentHTML("beforeend", '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>');
    const li = document.createElement("li");
    li.append(a);
    list.append(li);
  }

  function showJob(p) {
    const part = (name) => jobView.querySelector(`[data-job="${name}"]`);
    document.title = `${p.title} · Join the LAPD · THE 213`;
    part("title").textContent = p.title;
    part("meta").textContent = metaOf(p.unit, EVERYONE);
    part("description").textContent = p.description;
    const needs = p.requirements || [];
    part("needs").hidden = !needs.length;
    for (const r of needs) {
      const li = document.createElement("li");
      li.textContent = r;
      part("requirements").append(li);
    }
    applicationForm($("#position-form"), { type: "open", position: p.id }, {
      pending: "You already have an application for this position waiting for review. You'll hear back on Discord.",
      position_closed: "This position is no longer open.",
    });
    listView.hidden = true;
    jobView.hidden = false;
    if (location.hash) $(location.hash)?.scrollIntoView({ behavior: "instant" }); // back from the Discord login
    loginGate($("#position-form"), `position=${encodeURIComponent(p.id)}`);
  }
})();
