import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/+esm";

const supabase = createClient(
  "https://vroiobaxpjknutlmupgy.supabase.co",
  "sb_publishable_2XKyAklmgJYZBpjCph1VCg_z_zMx1IU",
  {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
      storageKey: "oto-xavega-publico"
    }
  }
);

const COLS = "id, created_at, onde_compra, sabe_xavega, ja_assistiu, tradicao, nome";
const PAGE = 9;
const RING = 263.9;

const ONDE = [
  ["supermercado", "Supermercado", "no supermercado"],
  ["peixaria", "Peixaria", "na peixaria"],
  ["mercado", "Mercado", "no mercado"],
  ["praia", "Na praia", "na praia"]
];

const TOPICS = [
  ["Arte Xávega", /xavega|xabega|pesca (artesanal|tradicional)/],
  ["Entrudo e mascarados", /entrudo|carnaval|careto|mascarad/],
  ["Transumância", /transum|pastor|rebanho/],
  ["Fado", /\bfado\b/],
  ["Folclore e ranchos", /folclore|rancho|cantares|\bvira\b|danca/],
  ["Gastronomia", /gastronom|culinari|docaria|receita|bacalhau/],
  ["Artesanato", /artesan|olaria|ceramic|barro|\brendas?\b|tecelag|cestaria/],
  ["Festas e romarias", /romaria|procissao|\bfestas?\b/],
  ["Língua e dialetos", /\blingua\b|dialet|mirandes/]
];

const $ = (selector) => document.querySelector(selector);
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

const el = {
  form: $("#form-inquerito"),
  status: $("#form-status"),
  card: $("#survey-card"),
  thanks: $("#thanks"),
  compare: $("#compare"),
  again: $("#outra"),
  stepLabel: $("#step-label"),
  stepBar: $("#step-bar"),
  back: $("#voltar"),
  next: $("#seguinte"),
  send: $("#enviar"),
  tradicao: $("#tradicao"),
  conta: $("#conta"),
  totalNum: $("#total-num"),
  totalTxt: $("#total-txt"),
  pctSabe: $("#pct-sabe"),
  pctViu: $("#pct-viu"),
  ringSabe: $("#ring-sabe"),
  ringViu: $("#ring-viu"),
  bars: $("#bars"),
  temas: $("#temas"),
  temasEmpty: $("#temas-empty"),
  chips: $("#chips"),
  voices: $("#voices"),
  more: $("#mais")
};

let rows = [];
let step = 1;
let filter = { type: "all", value: "" };
let shown = PAGE;
let shownTotal = 0;
const seen = new Set();

/* ------------------------------------------------------------------ ajudas */

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));
}

function norm(text) {
  return [...String(text)].map((c) => c.normalize("NFD").replace(/[\u0300-\u036f]/g, "")).join("").toLowerCase();
}

function pct(part, whole) {
  return whole ? Math.round((part / whole) * 100) : 0;
}

function capital(text) {
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : text;
}

function topicOf(text) {
  const n = norm(text);
  for (const [label, re] of TOPICS) {
    if (re.test(n)) return { key: label, label };
  }
  const clean = n.replace(/[^\p{L}\p{N}\s]/gu, "").replace(/^(a|o|as|os|um|uma)\s+/, "").replace(/\s+/g, " ").trim();
  const base = String(text).trim().replace(/\s+/g, " ");
  const label = capital(base.length > 34 ? `${base.slice(0, 32).trimEnd()}…` : base);
  return { key: clean.slice(0, 40) || n.slice(0, 40), label };
}

const rtf = new Intl.RelativeTimeFormat("pt-PT", { numeric: "auto" });
function ago(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const s = Math.round((date.getTime() - Date.now()) / 1000);
  const abs = Math.abs(s);
  if (s > -45) return "agora mesmo";
  if (abs < 3600) return rtf.format(Math.round(s / 60), "minute");
  if (abs < 86400) return rtf.format(Math.round(s / 3600), "hour");
  if (abs < 86400 * 7) return rtf.format(Math.round(s / 86400), "day");
  return new Intl.DateTimeFormat("pt-PT", { dateStyle: "medium" }).format(date);
}

function store(key, value) {
  try {
    if (value === undefined) return JSON.parse(localStorage.getItem(key) || "null");
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    return null;
  }
  return null;
}

const mine = () => new Set(store("oto-minhas") || []);

function countTo(node, target) {
  const from = Number(node.dataset.v || 0);
  node.dataset.v = target;
  if (reduce || from === target) {
    node.textContent = target;
    return;
  }
  const t0 = performance.now();
  const tick = (now) => {
    const k = Math.min(1, (now - t0) / 700);
    node.textContent = Math.round(from + (target - from) * (1 - Math.pow(1 - k, 3)));
    if (k < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

/* ------------------------------------------------------------------ estado */

function stats() {
  const n = rows.length;
  const sabem = rows.filter((r) => r.sabe_xavega).length;
  const viram = rows.filter((r) => r.ja_assistiu).length;
  const porOnde = Object.fromEntries(ONDE.map(([k]) => [k, rows.filter((r) => r.onde_compra === k).length]));
  const temas = new Map();
  for (const r of rows) {
    const t = topicOf(r.tradicao);
    const prev = temas.get(t.key);
    if (prev) prev.count += 1;
    else temas.set(t.key, { ...t, count: 1 });
  }
  const ranking = [...temas.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, "pt"));
  return { n, sabem, viram, porOnde, ranking };
}

function buildBars() {
  el.bars.innerHTML = ONDE.map(([key, label]) => `
    <div class="hbar" data-k="${key}">
      <span>${label}</span>
      <div class="track"><i></i></div>
      <em>0%</em>
    </div>`).join("");
}

function renderLive(s) {
  countTo(el.totalNum, s.n);
  el.totalTxt.textContent = s.n === 1 ? "resposta" : "respostas";

  const pSabe = pct(s.sabem, s.n);
  const pViu = pct(s.viram, s.n);
  el.pctSabe.textContent = s.n ? `${pSabe}%` : "–";
  el.pctViu.textContent = s.n ? `${pViu}%` : "–";
  el.ringSabe.style.strokeDashoffset = RING * (1 - (s.n ? pSabe : 0) / 100);
  el.ringViu.style.strokeDashoffset = RING * (1 - (s.n ? pViu : 0) / 100);

  const max = Math.max(0, ...Object.values(s.porOnde));
  el.bars.querySelectorAll(".hbar").forEach((bar) => {
    const count = s.porOnde[bar.dataset.k] || 0;
    const p = pct(count, s.n);
    bar.classList.toggle("top", max > 0 && count === max);
    bar.querySelector("i").style.width = `${p}%`;
    bar.querySelector("em").textContent = `${p}%`;
  });

  const top = s.ranking.slice(0, 5);
  el.temas.innerHTML = top.map((t) => `
    <li><span class="nm">${esc(t.label)}</span><span class="ct">${t.count} ${t.count === 1 ? "menção" : "menções"}</span></li>`).join("");
  el.temasEmpty.hidden = top.length > 0;
}

function matches(row) {
  switch (filter.type) {
    case "sabe": return row.sabe_xavega === true;
    case "nao": return row.sabe_xavega === false;
    case "viu": return row.ja_assistiu === true;
    case "tema": return topicOf(row.tradicao).key === filter.value;
    default: return true;
  }
}

function renderChips(s) {
  const base = [
    ["all", "", "Todas"],
    ["sabe", "", "Sabem o que é"],
    ["nao", "", "Ainda não sabiam"],
    ["viu", "", "Já viram um lance"]
  ];
  const temas = s.ranking.filter((t) => t.count >= 2).slice(0, 3).map((t) => ["tema", t.key, t.label]);
  const all = [...base, ...temas];
  if (!all.some(([type, value]) => type === filter.type && value === filter.value)) filter = { type: "all", value: "" };
  el.chips.innerHTML = all.map(([type, value, label]) => {
    const on = type === filter.type && value === filter.value;
    return `<button class="chip" type="button" data-type="${type}" data-value="${esc(value)}" aria-pressed="${on}">${esc(label)}</button>`;
  }).join("");
}

function renderVoices() {
  const own = mine();
  const list = rows.filter(matches);
  const visible = list.slice(0, shown);

  if (!rows.length) {
    el.voices.innerHTML = `<div class="mural-empty"><b>O mural ainda está vazio.</b>As opiniões aparecem aqui assim que alguém responder.</div>`;
  } else if (!list.length) {
    el.voices.innerHTML = `<div class="mural-empty"><b>Nenhuma opinião neste filtro.</b>Escolhe outro, ou volta a Todas.</div>`;
  } else {
    el.voices.innerHTML = visible.map((r) => {
      const isNew = !seen.has(r.id);
      const name = r.nome?.trim() ? esc(r.nome.trim()) : "Anónimo";
      const you = own.has(r.id);
      return `
        <article class="voice${you ? " is-mine" : ""}${isNew ? "" : " seen"}">
          <blockquote>${esc(r.tradicao)}</blockquote>
          <footer><span><b>${name}</b> · ${esc(ago(r.created_at))}</span>${you ? '<span class="mine">A tua</span>' : ""}</footer>
        </article>`;
    }).join("");
    visible.forEach((r) => seen.add(r.id));
  }
  el.more.hidden = list.length <= shown;
}

function render() {
  const s = stats();
  renderLive(s);
  renderChips(s);
  renderVoices();
  document.dispatchEvent(new CustomEvent("oto:rows", { detail: { n: s.n, pSabe: pct(s.sabem, s.n) } }));
}

function upsert(row) {
  if (!row?.id) return;
  if (row.oculto) {
    remove(row.id);
    return;
  }
  const i = rows.findIndex((r) => r.id === row.id);
  if (i >= 0) rows[i] = { ...rows[i], ...row };
  else rows.push(row);
  rows.sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
  render();
}

function remove(id) {
  const before = rows.length;
  rows = rows.filter((r) => r.id !== id);
  if (rows.length !== before) render();
}

async function load() {
  const { data, error } = await supabase
    .from("oto_inquerito")
    .select(COLS)
    .order("created_at", { ascending: false })
    .limit(1000);
  if (error) {
    el.totalTxt.textContent = "não foi possível carregar";
    return;
  }
  rows = data ?? [];
  render();
}

/* ------------------------------------------------------------------ formulário */

function setStatus(message, kind = "") {
  el.status.textContent = message;
  el.status.className = `status${kind ? ` ${kind}` : ""}`;
}

function showStep(n, focus = true) {
  step = n;
  el.form.querySelectorAll(".step").forEach((node) => {
    node.classList.toggle("is-active", Number(node.dataset.step) === n);
  });
  el.stepLabel.textContent = `${n} de 5`;
  el.stepBar.style.width = `${(n / 5) * 100}%`;
  el.back.hidden = n === 1;
  el.next.hidden = n === 5;
  el.send.hidden = n !== 5;
  setStatus("");
  if (!focus) return;
  const active = el.form.querySelector(".step.is-active");
  const target = active.querySelector("textarea, input[type=text], input:checked, input");
  target?.focus({ preventScroll: true });
}

function validate(n) {
  const data = new FormData(el.form);
  if (n === 1 && String(data.get("tradicao") || "").trim().length < 3) {
    setStatus("Escreve a tradição com pelo menos 3 letras.", "err");
    return false;
  }
  if (n === 2 && !data.get("onde")) {
    setStatus("Escolhe uma opção para continuar.", "err");
    return false;
  }
  if (n === 3 && !data.get("sabe")) {
    setStatus("Escolhe uma opção para continuar.", "err");
    return false;
  }
  if (n === 4 && !data.get("assistiu")) {
    setStatus("Escolhe uma opção para continuar.", "err");
    return false;
  }
  return true;
}

function showThanks(row) {
  const s = stats();
  const place = ONDE.find(([k]) => k === row.onde_compra);
  const same = s.porOnde[row.onde_compra] || 0;
  const topic = topicOf(row.tradicao);
  const others = rows.filter((r) => r.id !== row.id && topicOf(r.tradicao).key === topic.key).length;

  const items = [];
  items.push(`<li><b>${pct(same, s.n)}%</b><span>das pessoas também compram peixe ${esc(place?.[2] || "")}.</span></li>`);
  items.push(row.sabe_xavega
    ? `<li><b>${pct(s.sabem, s.n)}%</b><span>das pessoas também sabiam o que é a Arte Xávega.</span></li>`
    : `<li><b>${pct(s.n - s.sabem, s.n)}%</b><span>das pessoas, como tu, ainda não conheciam a Arte Xávega. Agora já a conheces.</span></li>`);
  items.push(row.ja_assistiu
    ? `<li><b>${pct(s.viram, s.n)}%</b><span>das pessoas já viram um lance ou compraram esse peixe, tal como tu.</span></li>`
    : `<li><b>${pct(s.n - s.viram, s.n)}%</b><span>das pessoas nunca viram um lance nem compraram esse peixe. Fica o convite para ver o filme.</span></li>`);
  items.push(others === 0
    ? `<li><b>1.ª</b><span>pessoa a falar de «${esc(topic.label)}». Foste a primeira.</span></li>`
    : `<li><b>${others}</b><span>${others === 1 ? "outra pessoa também falou" : "outras pessoas também falaram"} de «${esc(topic.label)}».</span></li>`);

  el.compare.innerHTML = items.join("");
  el.form.hidden = true;
  el.thanks.hidden = false;
  el.card.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "nearest" });
}

async function submit() {
  const last = Number(store("oto-ultima") || 0);
  if (Date.now() - last < 20000) {
    setStatus("Espera uns segundos antes de enviar outra resposta.", "err");
    return;
  }

  const data = new FormData(el.form);
  const payload = {
    onde_compra: data.get("onde"),
    sabe_xavega: data.get("sabe") === "sim",
    ja_assistiu: data.get("assistiu") === "sim",
    tradicao: String(data.get("tradicao") || "").trim(),
    nome: String(data.get("nome") || "").trim().slice(0, 40),
    empresa: ""
  };

  el.send.disabled = true;
  setStatus("A publicar…");

  const { data: created, error } = await supabase
    .from("oto_inquerito")
    .insert(payload)
    .select(COLS)
    .single();

  el.send.disabled = false;

  if (error || !created) {
    setStatus("A resposta não ficou registada. Tenta outra vez daqui a pouco.", "err");
    return;
  }

  store("oto-ultima", Date.now());
  store("oto-minhas", [...mine(), created.id]);
  upsert(created);
  showThanks(created);
}

function resetForm() {
  el.form.reset();
  el.conta.textContent = "0 / 180";
  el.form.hidden = false;
  el.thanks.hidden = true;
  showStep(1, false);
}

function bindForm() {
  el.tradicao.addEventListener("input", () => {
    el.conta.textContent = `${el.tradicao.value.length} / 180`;
  });

  el.next.addEventListener("click", () => {
    if (validate(step)) showStep(step + 1);
  });

  el.back.addEventListener("click", () => showStep(step - 1));

  el.form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (step < 5) {
      if (validate(step)) showStep(step + 1);
      return;
    }
    for (const n of [1, 2, 3, 4]) {
      if (!validate(n)) {
        showStep(n);
        validate(n);
        return;
      }
    }
    submit();
  });

  el.again.addEventListener("click", resetForm);

  el.chips.addEventListener("click", (event) => {
    const chip = event.target.closest(".chip");
    if (!chip) return;
    filter = { type: chip.dataset.type, value: chip.dataset.value };
    shown = PAGE;
    renderChips(stats());
    renderVoices();
  });

  el.more.addEventListener("click", () => {
    shown += PAGE;
    renderVoices();
  });
}

/* ------------------------------------------------------------------ arranque */

export function initSurvey() {
  if (!el.form) return;
  buildBars();
  showStep(1, false);
  bindForm();
  render();
  load();

  supabase
    .channel("oto-inquerito-publico")
    .on("postgres_changes", { event: "*", schema: "public", table: "oto_inquerito" }, (payload) => {
      if (payload.eventType === "DELETE") remove(payload.old?.id);
      else upsert(payload.new);
    })
    .subscribe();

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) load();
  });
  setInterval(() => {
    if (!document.hidden) load();
  }, 60000);
}
