const $ = (id) => document.getElementById(id);
const grid = $("grid");
const sortSelect = $("sort");

const state = { phones: [], editing: false, editingKey: null };

const CURRENCY = "EUR";
const money = new Intl.NumberFormat(undefined, { style: "currency", currency: CURRENCY });
const hasPrice = (p) => typeof p.price === "number" && !Number.isNaN(p.price);
const formatPrice = (p) => (!hasPrice(p) ? "" : p.price === 0 ? "Free" : money.format(p.price));

// Theme
// "auto" follows the device's theme / the button cycles auto > light > dark
const THEMES = {
  auto:  { icon: "🌓", label: "Theme: automatic" },
  light: { icon: "☀️", label: "Theme: light" },
  dark:  { icon: "🌙", label: "Theme: dark" },
};
const themeOrder = ["auto", "light", "dark"];

function applyTheme(mode) {
  if (mode === "auto") {
    delete document.documentElement.dataset.theme;
    localStorage.removeItem("theme");
  } else {
    document.documentElement.dataset.theme = mode;
    localStorage.setItem("theme", mode);
  }
  const btn = $("theme-toggle");
  btn.textContent = THEMES[mode].icon;
  btn.title = THEMES[mode].label;
  btn.setAttribute("aria-label", THEMES[mode].label);
}

let themeMode = THEMES[localStorage.getItem("theme")] ? localStorage.getItem("theme") : "auto";
applyTheme(themeMode);
$("theme-toggle").addEventListener("click", () => {
  themeMode = themeOrder[(themeOrder.indexOf(themeMode) + 1) % themeOrder.length];
  applyTheme(themeMode);
});


// helper
const escape = (s = "") =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const keyOf = (p) => p.id || `${p.brand}|${p.model}|${p.year}`;
const findPhone = (key) => state.phones.find((p) => keyOf(p) === key);
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const newId = (p) => `${slug(`${p.brand}-${p.model}`)}-${Date.now().toString(36)}`;

function imageHTML(phone) {
  if (!phone.image) return "📱";
  return `<img src="${escape(phone.image)}" alt="${escape(phone.brand + " " + phone.model)}" loading="lazy"
            onerror="this.replaceWith(document.createTextNode('📱'))">`;
}

let toastTimer;
function toast(msg, isError = false, sticky = false) {
  const el = $("toast");
  el.textContent = msg;
  el.classList.toggle("error", isError);
  el.hidden = false;
  clearTimeout(toastTimer);
  if (!sticky) toastTimer = setTimeout(() => (el.hidden = true), isError ? 7000 : 4000);
}

// close buttons / backdrop clicks for all dialogs
document.querySelectorAll("dialog").forEach((d) => {
  d.querySelectorAll(".close, .cancel").forEach((b) => b.addEventListener("click", () => d.close()));
  d.addEventListener("click", (e) => { if (e.target === d) d.close(); });
});

// rendering~ :3
function sortPhones(list, mode) {
  const sorted = [...list];
  const byName = (a, b) => `${a.brand} ${a.model}`.localeCompare(`${b.brand} ${b.model}`);
  // sort phones without prices to the bottom incase sorted by price :3
  const byPrice = (dir) => (a, b) =>
    (hasPrice(b) - hasPrice(a)) || dir * ((a.price ?? 0) - (b.price ?? 0)) || byName(a, b);
  switch (mode) {
    case "year-asc":   return sorted.sort((a, b) => a.year - b.year || byName(a, b));
    case "brand-asc":  return sorted.sort((a, b) => byName(a, b) || a.year - b.year);
    case "brand-desc": return sorted.sort((a, b) => byName(b, a) || a.year - b.year);
    case "price-asc":  return sorted.sort(byPrice(1));
    case "price-desc": return sorted.sort(byPrice(-1));
    default:           return sorted.sort((a, b) => b.year - a.year || byName(a, b));
  }
}

function specsListHTML(p) {
  const entries = Object.entries(p.specs || {});
  if (!entries.length) return "";
  return `<dl class="card-specs">${entries
    .map(([k, v]) => `<dt>${escape(k)}</dt><dd>${escape(v)}</dd>`)
    .join("")}</dl>`;
}

function render() {
  $("count").textContent = state.phones.length;
  const priced = state.phones.filter(hasPrice);
  $("total").textContent = priced.length
    ? ` · ${money.format(priced.reduce((sum, p) => sum + p.price, 0))} was spent on all this. Please give me money ;w;`
    : "";
  if (!state.phones.length) {
    grid.innerHTML = `<p class="empty">No phones yet.${state.editing ? " Click <b>＋ Add phone</b> to add your first one!" : ""}</p>`;
    return;
  }
  grid.innerHTML = sortPhones(state.phones, sortSelect.value)
    .map((p) => {
      const key = escape(keyOf(p));
      return `
      <article class="card">
        <div class="card-main">
          <div class="card-img">${imageHTML(p)}</div>
          <div class="card-body">
            <h2>${escape(p.brand)} ${escape(p.model)}</h2>
            <div class="meta">
              <span>${escape(p.year)}</span>
              ${p.os ? `<span class="tag">${escape(p.os)}</span>` : ""}
            </div>
            ${p.condition ? `<div class="condition">${escape(p.condition)}</div>` : ""}
            ${hasPrice(p) ? `<div class="price">${escape(formatPrice(p))}</div>` : ""}
            ${specsListHTML(p)}
          </div>
        </div>
        <div class="card-actions edit-only">
          <button class="btn small" data-action="edit" data-key="${key}">✏️ Edit</button>
          <button class="btn small danger" data-action="remove" data-key="${key}">🗑️ Remove</button>
        </div>
      </article>`;
    })
    .join("");
}

grid.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-action]");
  if (!btn) return;
  const phone = findPhone(btn.dataset.key);
  if (!phone) return;
  if (btn.dataset.action === "edit") openPhoneForm(phone);
  if (btn.dataset.action === "remove") removePhone(phone);
});

sortSelect.value = localStorage.getItem("sort") || "year-desc";
sortSelect.addEventListener("change", () => {
  localStorage.setItem("sort", sortSelect.value);
  render();
});

// github keys :3
const CFG_KEY = "github-config";
function detectRepo() {
  // https://vivonix.github.io/phone-collection/ ! :3
  const host = location.hostname;
  if (!host.endsWith(".github.io")) return {};
  const owner = host.replace(/\.github\.io$/, "");
  const first = location.pathname.split("/").filter(Boolean)[0];
  return { owner, repo: first && !first.includes(".") ? first : host };
}

function getConfig() {
  const stored = JSON.parse(localStorage.getItem(CFG_KEY) || "{}");
  return { branch: "main", path: "phones.json", ...detectRepo(), ...stored };
}
const isConfigured = (c = getConfig()) => Boolean(c.owner && c.repo && c.token);

const b64encode = (str) => {
  let bin = "";
  new TextEncoder().encode(str).forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin);
};
const b64decode = (b64) =>
  new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\s/g, "")), (c) => c.charCodeAt(0)));

async function ghContents(cfg, method = "GET", body) {
  const path = cfg.path.split("/").map(encodeURIComponent).join("/");
  let url = `https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/contents/${path}`;
  if (method === "GET") url += `?ref=${encodeURIComponent(cfg.branch)}`;

  const res = await fetch(url, {
    method,
    cache: "no-store",
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${cfg.token}`,
      "X-GitHub-Api-Version": "2022-11-28",
      ...(body && { "Content-Type": "application/json" }),
    },
    body: body && JSON.stringify(body),
  });
  if (!res.ok) {
    let detail = "";
    try { detail = (await res.json()).message; } catch {}
    const hints = {
      401: "Token is invalid or expired.",
      403: "Token doesn't have Contents: write permission for this repo.",
      404: "Repo, branch or file not found (or the token can't see this repo).",
      409: "Someone else changed the file at the same time. Try again.",
    };
    throw new Error(hints[res.status] || `GitHub error ${res.status}: ${detail}`);
  }
  return res.json();
}

async function fetchRemote(cfg = getConfig()) {
  const file = await ghContents(cfg);
  return { sha: file.sha, phones: JSON.parse(b64decode(file.content)) };
}

let busy = false;

// fetches the latest phones.json from github repo
// will mutate and becomes up to date :3

async function commitChange(message, mutate) {
  if (busy) return false;
  busy = true;
  document.body.classList.add("busy");
  toast("Saving to GitHub…", false, true);
  try {
    const cfg = getConfig();
    const { sha, phones } = await fetchRemote(cfg);
    const updated = mutate(phones);
    await ghContents(cfg, "PUT", {
      message,
      content: b64encode(JSON.stringify(updated, null, 2) + "\n"),
      sha,
      branch: cfg.branch,
    });
    state.phones = updated;
    render();
    toast("Saved! Update will be public in a minute or two~");
    return true;
  } catch (err) {
    toast("❌ " + err.message, true);
    return false;
  } finally {
    busy = false;
    document.body.classList.remove("busy");
  }
}

// =====================================================================
// Edit mode
// =====================================================================
async function setEditing(on) {
  if (on && !isConfigured()) return openSettings();
  state.editing = on;
  document.body.classList.toggle("editing", on);
  $("edit-toggle").textContent = on ? "✔️" : "✏️";
  $("edit-toggle").title = on ? "Done editing" : "Edit collection";
  if (on) {
    // loads straight from github so we always edit the latest version
    try {
      toast("Loading latest data from GitHub…", false, true);
      state.phones = (await fetchRemote()).phones;
      toast("✏️ Edit mode on");
    } catch (err) {
      toast("❌ " + err.message, true);
    }
  }
  render();
}
$("edit-toggle").addEventListener("click", () => setEditing(!state.editing));

// ---------- Settings ----------
function openSettings() {
  const form = $("settings-form");
  const cfg = getConfig();
  for (const name of ["owner", "repo", "branch", "path", "token"]) form.elements[name].value = cfg[name] || "";
  $("settings-dialog").showModal();
}
$("settings-btn").addEventListener("click", openSettings);

$("settings-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const f = e.target.elements;
  const cfg = {
    owner: f.owner.value.trim(),
    repo: f.repo.value.trim(),
    branch: f.branch.value.trim() || "main",
    path: f.path.value.trim() || "phones.json",
    token: f.token.value.trim(),
  };
  localStorage.setItem(CFG_KEY, JSON.stringify(cfg));
  $("settings-dialog").close();
  setEditing(true);
});

$("forget-btn").addEventListener("click", () => {
  localStorage.removeItem(CFG_KEY);
  $("settings-dialog").close();
  setEditing(false);
  toast("token removed from this browser");
});

// ---------- Add / edit ----------
function openPhoneForm(phone = null) {
  const form = $("phone-form");
  form.reset();
  state.editingKey = phone ? keyOf(phone) : null;
  $("phone-form-title").textContent = phone ? `Edit ${phone.brand} ${phone.model}` : "Add phone";
  if (phone) {
    for (const name of ["brand", "model", "year", "os", "condition", "price", "image"])
      form.elements[name].value = phone[name] ?? "";
    form.elements.specs.value = Object.entries(phone.specs || {}).map(([k, v]) => `${k}: ${v}`).join("\n");
  }
  $("phone-dialog").showModal();
}
$("add-btn").addEventListener("click", () => openPhoneForm());

function readPhoneForm(form) {
  const f = form.elements;
  const phone = {
    brand: f.brand.value.trim(),
    model: f.model.value.trim(),
    year: Number(f.year.value),
  };
  if (f.price.value !== "") phone.price = Number(f.price.value);
  for (const name of ["os", "condition", "image"]) {
    const v = f[name].value.trim();
    if (v) phone[name] = v;
  }
  const specs = {};
  f.specs.value.split("\n").forEach((line) => {
    const i = line.indexOf(":");
    if (i > 0) specs[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  });
  if (Object.keys(specs).length) phone.specs = specs;
  return phone;
}

$("phone-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const phone = readPhoneForm(e.target);
  const key = state.editingKey;
  const name = `${phone.brand} ${phone.model}`;
  let ok;

  if (key) {
    const original = findPhone(key);
    phone.id = original?.id || newId(phone);
    ok = await commitChange(`Edit ${name}`, (list) => {
      const i = list.findIndex((p) => keyOf(p) === key);
      if (i === -1) return [...list, phone];
      const copy = [...list];
      copy[i] = phone;
      return copy;
    });
  } else {
    phone.id = newId(phone);
    ok = await commitChange(`Add ${name}`, (list) => [...list, phone]);
  }
  if (ok) $("phone-dialog").close();
});

// ---------- Remove ----------
async function removePhone(phone) {
  const name = `${phone.brand} ${phone.model}`;
  if (!confirm(`Remove ${name} from your collection?`)) return;
  const key = keyOf(phone);
  await commitChange(`Remove ${name}`, (list) => list.filter((p) => keyOf(p) !== key));
}

// =====================================================================
// Initial load (public, no token needed)
// =====================================================================
fetch("phones.json", { cache: "no-cache" })
  .then((r) => {
    if (!r.ok) throw new Error(r.status);
    return r.json();
  })
  .then((data) => {
    state.phones = data;
    render();
  })
  .catch(() => {
    grid.innerHTML = `<p class="error">Couldn't load phones.json. If you opened the file directly,
      run a local server instead (e.g. <code>python3 -m http.server</code>).</p>`;
  });
