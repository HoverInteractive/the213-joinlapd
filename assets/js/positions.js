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
  const NO_CHARACTER = "We have no record of an officer with that name and date of birth. Fill them in exactly as they are on your driver's license.";
  const WRONG_SERIAL = "That serial number doesn't match this officer. You can find it on your LAPD ID card.";
  const CHECK_DOWN = "We can't check your details right now. Try again in a few minutes.";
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
      no_character: NO_CHARACTER,
      wrong_serial: WRONG_SERIAL,
      check_down: CHECK_DOWN,
    });
    officerCheck($("#position-form"));
    listView.hidden = true;
    jobView.hidden = false;
    if (location.hash) $(location.hash)?.scrollIntoView({ behavior: "instant" }); // back from the Discord login
    checkLogin(p);
  }

  // Checks the name, date of birth and serial number against the server while they're filled in, and fills in the address.
  // The bot checks them again when the application is sent.
  function officerCheck(form) {
    const { character, dob, serial, address } = form.elements;
    const status = form.querySelector(".record");
    let timer, latest = 0;

    const show = (text, kind) => {
      status.textContent = text;
      status.dataset.kind = kind || "";
      status.hidden = !text;
    };

    // 01021990 becomes 01/02/1990 while typing
    dob.addEventListener("input", (e) => {
      if (e.inputType?.startsWith("delete") || dob.selectionStart !== dob.value.length) return;
      const [, m, d, y] = dob.value.replace(/^(\d)\//, "0$1/").replace(/^(\d\d\/)(\d)\//, (_, a, b) => `${a}0${b}/`)
        .replace(/\D/g, "").match(/^(\d{0,2})(\d{0,2})(\d{0,4})/);
      dob.value = m + (m.length === 2 ? "/" : "") + d + (d.length === 2 ? "/" : "") + y;
    });

    async function check(turn) {
      let res, out;
      try {
        res = await fetch(`${APPLY_ENDPOINT}/officer`, {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ character: character.value, dob: dob.value, serial: serial.value }),
        });
        out = await res.json();
      } catch { /* shown below */ }
      if (turn !== latest) return; // something was changed in the meantime
      if (!res?.ok || !out) return show(res?.status === 401 ? "Your login expired. Copy your answers, reload the page and log in again." : CHECK_DOWN, "error");

      address.value = out.address || "";
      if (!out.character) {
        dob.setCustomValidity(NO_CHARACTER);
        return show(NO_CHARACTER, "error");
      }
      if (!serial.value.trim()) return show("");
      serial.setCustomValidity(out.serial ? "" : WRONG_SERIAL);
      show(out.serial ? "Your details match our records." : WRONG_SERIAL, out.serial ? "ok" : "error");
    }

    for (const field of [character, dob, serial]) {
      field.addEventListener("input", () => {
        clearTimeout(timer);
        const turn = ++latest;
        dob.setCustomValidity("");
        serial.setCustomValidity("");
        show("");
        if (field !== serial) address.value = "";
        if (character.value.trim() && dob.value && dob.checkValidity()) timer = setTimeout(check, 500, turn);
      });
    }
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
