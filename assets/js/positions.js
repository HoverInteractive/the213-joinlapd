/* Open positions: the list, and one position with its application form.
   Loaded after join.js, which has HIRING and applicationForm(). */
(async () => {
  const $ = (s) => document.querySelector(s);
  const listView = $("#list-view");
  const jobView = $("#job-view");
  const list = $(".jobs");
  const note = $(".jobs-note");
  const metaOf = (unit, who) => [unit, who].filter(Boolean).join(" · ");
  const OFFICERS = "LAPD officers only";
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
  const rows = positions.map((p) => ({ title: p.title, meta: metaOf(p.unit, OFFICERS), href: `positions.html?position=${encodeURIComponent(p.id)}` }));
  if (HIRING) rows.unshift({ title: "Police Officer", meta: metaOf("Patrol", "Open to everyone"), href: "./#apply" });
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
    part("meta").textContent = metaOf(p.unit, OFFICERS);
    part("description").textContent = p.description;
    const needs = p.requirements || [];
    part("needs").hidden = !needs.length;
    for (const r of needs) {
      const li = document.createElement("li");
      li.textContent = r;
      part("requirements").append(li);
    }
    applicationForm($("#position-form"), { type: "position", position: p.id }, {
      login: "Your login expired. Copy your answers, reload the page and log in again.",
      not_in_server: "You're not in our Discord anymore. Join it again first.",
      not_officer: "This position is only open to LAPD officers.",
      pending: "You already have an application for this position waiting for review. You'll hear back on Discord.",
      position_closed: "This position is no longer open.",
    });
    listView.hidden = true;
    jobView.hidden = false;
    if (location.hash) $(location.hash)?.scrollIntoView({ behavior: "instant" }); // back from the Discord login
    checkLogin(p);
  }

  // Shows the form to logged-in LAPD officers, and a login button or the reason why not to everyone else.
  async function checkLogin(p) {
    const form = $("#position-form");
    const button = $("[data-gate] [data-login]");
    const gate = (text, label) => {
      $(".gate-text").textContent = text;
      button.hidden = !label;
      button.textContent = label || "";
    };
    document.querySelectorAll("[data-login]").forEach((a) => (a.href = `${APPLY_ENDPOINT}/login?position=${encodeURIComponent(p.id)}`));

    let res, me;
    try {
      res = await fetch(`${APPLY_ENDPOINT}/me`, { credentials: "include" });
      me = await res.json();
    } catch {
      return gate("Couldn't reach our server. Try again in a few minutes.");
    }
    if (res.status === 401) {
      return gate(new URLSearchParams(location.search).get("login") ? "The Discord login didn't work. Try again." : "Log in to fill in the application.", "Log in with Discord");
    }
    if (!res.ok) return gate("Something went wrong on our side. Try again in a few minutes.");
    if (!me.officer) return gate(`You're logged in as ${me.name}, but that account doesn't have the LAPD role. This position is only open to LAPD officers.`, "Use another account");

    const img = form.querySelector(".signed-in img");
    if (me.avatar) { img.src = me.avatar; img.hidden = false; }
    form.querySelector(".signed-in b").textContent = me.name;
    $("[data-gate]").hidden = true;
    form.hidden = false;
  }
})();
