/* Asah Pro site: shared script for every page */

/* ====== Settings ====== */
// Sign-ups are emailed to this address through FormSubmit (formsubmit.co).
// The first sign-up sends a one-time "Activate form" email there; click it once and sign-ups start arriving.
// FORM_CODE: the random code from FormSubmit's activation email. Once it's here, the address is no longer in
// the form's code. Leave it empty to keep using the address.
const FORM_CODE = "";
const SIGNUP_ENDPOINT = "https://formsubmit.co/ajax/" + (FORM_CODE || "feedback@asahpro.com");
// Launch moment for the countdown. Change it here if the date moves. Empty hides the countdown.
const LAUNCH_DATE = "2027-05-01T09:00:00+01:00";
// Address for "Contact us" links.
const CONTACT_EMAIL = "feedback@asahpro.com";
/* ====================== */

document.querySelectorAll("[data-year]").forEach(el => el.textContent = new Date().getFullYear());
document.querySelectorAll("[data-contact]").forEach(a => {
  if (CONTACT_EMAIL) { a.href = "mailto:" + CONTACT_EMAIL; if (a.hasAttribute("data-show-address")) a.textContent = CONTACT_EMAIL; }
  else a.hidden = true;
});

// Launch date in words, e.g. "1 May 2027"
(function () {
  const t = LAUNCH_DATE ? new Date(LAUNCH_DATE) : null;
  const words = t && !isNaN(t) ? t.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/London" }) : "";
  document.querySelectorAll("[data-launch]").forEach(el => { if (words) el.textContent = words; });
})();

// Countdown
(function () {
  const box = document.getElementById("countdown");
  const target = LAUNCH_DATE ? new Date(LAUNCH_DATE).getTime() : NaN;
  if (!box || !target || target <= Date.now()) return;
  box.hidden = false;
  const u = {}; box.querySelectorAll("b").forEach(b => u[b.dataset.u] = b);
  const pad = n => String(n).padStart(2, "0");
  function tick() {
    let s = Math.max(0, Math.floor((target - Date.now()) / 1000));
    u.d.textContent = String(Math.floor(s / 86400)); s %= 86400;
    u.h.textContent = pad(Math.floor(s / 3600)); s %= 3600;
    u.m.textContent = pad(Math.floor(s / 60));
    u.s.textContent = pad(s % 60);
  }
  tick(); setInterval(tick, 1000);
})();

// Sign-up form (home page)
(function () {
  const form = document.getElementById("form");
  if (!form) return;
  const status = document.getElementById("status");
  const submit = document.getElementById("submit");
  const label = submit.textContent;
  const emailOk = v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);

  // ?app=edit or ?app=stage (from the product pages) ticks that app
  const want = new URLSearchParams(location.search).get("app");
  if (want) form.querySelectorAll('input[name="apps"]').forEach(c => c.checked = c.value.toLowerCase().includes(want));

  function setErr(name, text) {
    const el = document.getElementById("err-" + name);
    el.textContent = text;
    const field = form.elements[name];
    if (field && field.setAttribute) field.setAttribute("aria-invalid", text ? "true" : "false");
    return !text;
  }

  const openedAt = Date.now();
  form.addEventListener("submit", async e => {
    e.preventDefault();
    status.textContent = ""; status.className = "status";
    const f = form.elements;
    const apps = [...form.querySelectorAll('input[name="apps"]:checked')].map(c => c.value);
    const ok = [
      setErr("name", f.name.value.trim() ? "" : "Please enter your name."),
      setErr("email", emailOk(f.email.value.trim()) ? "" : "Please enter a valid email address."),
      setErr("apps", apps.length ? "" : "Pick at least one app."),
      setErr("consent", f.consent.checked ? "" : "Please tick the box so we can email you."),
    ].every(Boolean);
    if (!ok) { const bad = form.querySelector('[aria-invalid="true"]') || form.querySelector('input[name="apps"]'); bad && bad.focus(); return; }
    if (f.website.value) return; // a bot filled the hidden field
    if (Date.now() - openedAt < 3000) return; // filled in faster than a person can

    const data = new FormData();
    data.append("Name", f.name.value.trim());
    data.append("Email", f.email.value.trim());
    data.append("Church or organisation", f.church.value.trim());
    data.append("Role", f.role.value);
    data.append("Interested in", apps.join(", "));
    data.append("Computer", (form.querySelector('input[name="platform"]:checked') || {}).value || "");
    data.append("Agreed to emails", "Yes");
    data.append("_subject", "New sign-up: " + f.name.value.trim() + " (" + apps.join(" + ") + ")");
    data.append("_replyto", f.email.value.trim());
    data.append("_template", "table");
    data.append("_captcha", "false");
    data.append("_honey", f.website.value);   // FormSubmit drops it too if this is ever filled

    submit.disabled = true; submit.textContent = "Joining…";
    try {
      const res = await fetch(SIGNUP_ENDPOINT, { method: "POST", body: data, headers: { Accept: "application/json" } });
      const j = await res.json().catch(() => ({}));
      if (!res.ok || String(j.success) !== "true") throw new Error(j.message || res.status);
      form.hidden = true;
      const done = document.getElementById("done");
      done.hidden = false; done.focus();
    } catch (err) {
      console.warn("Sign-up failed:", err.message);
      status.className = "status bad";
      status.textContent = "Something went wrong. Please try again in a moment" + (CONTACT_EMAIL ? ", or email " + CONTACT_EMAIL + "." : ".");
      submit.disabled = false; submit.textContent = label;
    }
  });

  // Share links after signing up
  const url = "https://asahpro.com/";
  const msg = "Asah Pro: presentation, live streaming and editing apps for church media teams. Join the early access list:";
  const wa = document.getElementById("share-wa"), x = document.getElementById("share-x"), copy = document.getElementById("share-copy");
  if (wa) wa.href = "https://wa.me/?text=" + encodeURIComponent(msg + " " + url);
  if (x) x.href = "https://twitter.com/intent/tweet?text=" + encodeURIComponent(msg) + "&url=" + encodeURIComponent(url);
  if (copy) copy.addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(url); copy.textContent = "Link copied"; }
    catch { copy.textContent = url; }
  });
})();
