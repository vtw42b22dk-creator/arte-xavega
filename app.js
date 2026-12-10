import { initSurvey } from "./inquerito.js";

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const pad = (n) => String(n).padStart(2, "0");

/* ---------------------------------------------------------------- topo e menu */

const topbar = $("#topbar");
const bar = $("#progress");
const toggle = $("#menu-toggle");

function onScroll() {
  const y = window.scrollY;
  topbar.classList.toggle("is-solid", y > 40 || topbar.classList.contains("menu-open"));
  const max = document.documentElement.scrollHeight - window.innerHeight;
  bar.style.transform = `scaleX(${max > 0 ? Math.min(1, y / max) : 0})`;
}

function setMenu(open) {
  topbar.classList.toggle("menu-open", open);
  toggle.setAttribute("aria-expanded", String(open));
  toggle.setAttribute("aria-label", open ? "Fechar menu" : "Abrir menu");
  onScroll();
}

toggle.addEventListener("click", () => setMenu(!topbar.classList.contains("menu-open")));
$$("#menu a").forEach((a) => a.addEventListener("click", () => setMenu(false)));
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && topbar.classList.contains("menu-open")) setMenu(false);
});
window.addEventListener("scroll", onScroll, { passive: true });
window.addEventListener("resize", onScroll);
onScroll();

const links = new Map($$("#menu a").map((a) => [a.getAttribute("href").slice(1), a]));
const sectionObserver = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (!entry.isIntersecting) return;
    links.forEach((a) => a.removeAttribute("aria-current"));
    links.get(entry.target.id)?.setAttribute("aria-current", "true");
  });
}, { rootMargin: "-45% 0px -50% 0px" });
links.forEach((_, id) => {
  const section = document.getElementById(id);
  if (section) sectionObserver.observe(section);
});

/* ---------------------------------------------------------------- revelar ao rolar */

const revealObserver = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (!entry.isIntersecting) return;
    entry.target.classList.add("is-in");
    revealObserver.unobserve(entry.target);
  });
}, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
$$(".reveal").forEach((node) => revealObserver.observe(node));

const countObserver = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (!entry.isIntersecting) return;
    countObserver.unobserve(entry.target);
    const node = entry.target;
    const target = Number(node.dataset.count);
    const suffix = node.dataset.suffix || "";
    if (reduce) return;
    const t0 = performance.now();
    const tick = (now) => {
      const k = Math.min(1, (now - t0) / 1400);
      node.textContent = `${Math.round(target * (1 - Math.pow(1 - k, 3)))}${suffix}`;
      if (k < 1) requestAnimationFrame(tick);
    };
    node.textContent = `0${suffix}`;
    requestAnimationFrame(tick);
  });
}, { threshold: 0.6 });
$$("[data-count]").forEach((node) => countObserver.observe(node));

/* ---------------------------------------------------------------- separadores (genérico) */

function rovingTabs(tabs, onSelect) {
  tabs.forEach((tab, i) => {
    tab.addEventListener("click", () => onSelect(tab));
    tab.addEventListener("keydown", (e) => {
      const keys = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
      if (e.key === "Home" || e.key === "End") {
        e.preventDefault();
        const t = tabs[e.key === "Home" ? 0 : tabs.length - 1];
        t.focus();
        onSelect(t);
      } else if (keys[e.key]) {
        e.preventDefault();
        const t = tabs[(i + keys[e.key] + tabs.length) % tabs.length];
        t.focus();
        onSelect(t);
      }
    });
  });
}

/* ---------------------------------------------------------------- 01 · tema */

const temaTabs = $$(".tema-tab");
rovingTabs(temaTabs, (tab) => {
  temaTabs.forEach((t) => {
    const on = t === tab;
    t.setAttribute("aria-selected", String(on));
    t.tabIndex = on ? 0 : -1;
    $(`#${t.getAttribute("aria-controls")}`).hidden = !on;
  });
});

/* ---------------------------------------------------------------- 02 · o lance */

(function lance() {
  const svg = $("#lance-svg");
  if (!svg) return;

  const A0 = 250;
  const B0 = 550;
  const Y = 372;
  const netLine = $("#net-line");
  const netBody = $("#net-body");
  const boat = $("#boat");
  const ptB = $("#pt-b");
  const tractors = $("#tractors");
  const fish = $("#fish");
  const ropeA = $("#rope-a");
  const ropeB = $("#rope-b");
  const trA = $("#tr-a");
  const trB = $("#tr-b");
  const labels = { a: $("#lb-a"), b: $("#lb-b"), l: $("#lb-l"), s: $("#lb-s") };
  const buttons = $$(".lance-step");

  const STEPS = [
    { s: 0.5, h: 0 },
    { s: 1, h: 0 },
    { s: 1, h: 0.55 },
    { s: 1, h: 1 }
  ];

  const geom = (h) => {
    const ax = A0 + 122 * h;
    const bx = B0 - 122 * h;
    const top = 70 + 270 * h;
    return [{ x: ax, y: Y }, { x: ax - 50, y: top }, { x: bx + 50, y: top }, { x: bx, y: Y }];
  };

  const at = (p, t) => {
    const u = 1 - t;
    return {
      x: u * u * u * p[0].x + 3 * u * u * t * p[1].x + 3 * u * t * t * p[2].x + t * t * t * p[3].x,
      y: u * u * u * p[0].y + 3 * u * u * t * p[1].y + 3 * u * t * t * p[2].y + t * t * t * p[3].y
    };
  };

  const slope = (p, t) => {
    const u = 1 - t;
    return {
      x: 3 * u * u * (p[1].x - p[0].x) + 6 * u * t * (p[2].x - p[1].x) + 3 * t * t * (p[3].x - p[2].x),
      y: 3 * u * u * (p[1].y - p[0].y) + 6 * u * t * (p[2].y - p[1].y) + 3 * t * t * (p[3].y - p[2].y)
    };
  };

  const onOff = (node, on) => node.classList.toggle("is-off", !on);

  function draw(s, h) {
    const p = geom(h);
    const n = Math.max(2, Math.round(80 * s));
    let d = "";
    for (let i = 0; i <= n; i += 1) {
      const pt = at(p, (s * i) / n);
      d += `${i ? "L" : "M"}${pt.x.toFixed(1)} ${pt.y.toFixed(1)} `;
    }
    netLine.setAttribute("d", d);
    netBody.setAttribute("d", d);

    const p0 = geom(0);
    const bp = at(p0, s);
    const sl = slope(p0, Math.min(Math.max(s, 0.001), 0.999));
    const angle = (Math.atan2(sl.y, sl.x) * 180) / Math.PI;
    boat.setAttribute("transform", `translate(${bp.x.toFixed(1)} ${bp.y.toFixed(1)}) rotate(${angle.toFixed(1)})`);

    onOff(ptB, s > 0.97);

    const ax = p[0].x;
    const bx = p[3].x;
    ropeA.setAttribute("x1", ax); ropeA.setAttribute("x2", ax);
    ropeB.setAttribute("x1", bx); ropeB.setAttribute("x2", bx);
    trA.setAttribute("transform", `translate(${ax.toFixed(1)} 426)`);
    trB.setAttribute("transform", `translate(${bx.toFixed(1)} 426)`);
    tractors.setAttribute("opacity", Math.min(1, h * 3).toFixed(2));
  }

  function labelsFor(step) {
    onOff(labels.a, step <= 2);
    onOff(labels.b, step === 2);
    onOff(labels.l, step <= 2);
    onOff(labels.s, step >= 4);
    onOff(fish, step >= 4);
  }

  let current = { s: 0, h: 0 };
  let frame = 0;
  let token = 0;

  function tween(target, duration = 1700) {
    cancelAnimationFrame(frame);
    if (reduce) {
      current = { ...target };
      draw(current.s, current.h);
      return Promise.resolve();
    }
    const from = { ...current };
    const t0 = performance.now();
    return new Promise((resolve) => {
      const tick = (now) => {
        const k = Math.min(1, (now - t0) / duration);
        const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        current = { s: from.s + (target.s - from.s) * e, h: from.h + (target.h - from.h) * e };
        draw(current.s, current.h);
        if (k < 1) frame = requestAnimationFrame(tick);
        else resolve();
      };
      frame = requestAnimationFrame(tick);
    });
  }

  function goStep(n) {
    buttons.forEach((b) => b.setAttribute("aria-expanded", String(Number(b.dataset.step) === n)));
    labelsFor(n);
    return tween(STEPS[n - 1]);
  }

  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  async function play() {
    const mine = ++token;
    current = { s: 0, h: 0 };
    draw(0, 0);
    for (let i = 1; i <= 4; i += 1) {
      if (mine !== token) return;
      await goStep(i);
      await wait(2200);
    }
  }

  buttons.forEach((b) => b.addEventListener("click", () => {
    token += 1;
    goStep(Number(b.dataset.step));
  }));
  $("#lance-replay").addEventListener("click", play);

  draw(0, 0);
  labelsFor(1);

  new IntersectionObserver((entries, obs) => {
    if (entries.some((e) => e.isIntersecting)) {
      obs.disconnect();
      if (reduce) goStep(1);
      else play();
    }
  }, { threshold: 0.45 }).observe(svg);
})();

/* ---------------------------------------------------------------- glossário */

(function glossario() {
  const TERMS = [
    ["Arte", "O conjunto da rede: os cabos, as mangas e o saco."],
    ["Arrais", "O mestre que comanda a companha e decide quando e onde se faz o lance."],
    ["Companha", "O grupo de pescadores que trabalha junto, com o mesmo barco e a mesma rede."],
    ["Barco do mar", "A embarcação de fundo chato e proa alta e curva, feita para passar a rebentação."],
    ["Lance", "Cada vez que a rede é lançada ao mar e puxada de volta para a praia."],
    ["Largadouro", "O ponto no mar onde o barco larga a rede."],
    ["Reçeiro", "A ponta do cabo que fica presa na praia quando o barco sai."],
    ["Mão de barca", "A outra ponta do cabo, que o barco traz para terra quando regressa."],
    ["Mangas", "Os dois braços compridos da rede, que cercam o cardume."],
    ["Saco", "A parte do fundo da rede, onde o peixe fica preso."],
    ["Alagem", "O momento de puxar os cabos e a rede para o areal."],
    ["Vareira", "A mulher que escolhe, carrega e vende o peixe acabado de chegar à praia."]
  ];
  const list = $("#gloss-list");
  const input = $("#gloss-search");
  const empty = $("#gloss-empty");

  const plain = (text) => [...text].map((c) => c.normalize("NFD").replace(/[\u0300-\u036f]/g, "")).join("").toLowerCase();
  const esc = (text) => text.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  function mark(text, query) {
    if (!query) return esc(text);
    const i = plain(text).indexOf(query);
    if (i < 0) return esc(text);
    return `${esc(text.slice(0, i))}<mark>${esc(text.slice(i, i + query.length))}</mark>${esc(text.slice(i + query.length))}`;
  }

  function render() {
    const q = plain(input.value.trim());
    const found = TERMS.filter(([t, d]) => !q || plain(t).includes(q) || plain(d).includes(q));
    list.innerHTML = found.map(([t, d]) => `
      <div class="gloss-item"><dt>${mark(t, q)}</dt><dd>${mark(d, q)}</dd></div>`).join("");
    empty.hidden = found.length > 0;
  }

  input.addEventListener("input", render);
  render();
})();

/* ---------------------------------------------------------------- lightbox */

const lb = $("#lightbox");
const lbImg = $("#lb-img");
const lbCap = $("#lb-cap");
const lbPrev = $("#lb-prev");
const lbNext = $("#lb-next");
let lbItems = [];
let lbIndex = 0;

function lbShow() {
  const item = lbItems[lbIndex];
  lbImg.src = item.src;
  lbImg.alt = item.alt || "";
  lbCap.textContent = item.cap || "";
  lbPrev.hidden = lbNext.hidden = lbItems.length < 2;
}

function lbOpen(items, index) {
  lbItems = items;
  lbIndex = index;
  lbShow();
  lb.showModal();
}

function lbMove(delta) {
  if (lbItems.length < 2) return;
  lbIndex = (lbIndex + delta + lbItems.length) % lbItems.length;
  lbShow();
}

lbPrev.addEventListener("click", () => lbMove(-1));
lbNext.addEventListener("click", () => lbMove(1));
$("#lb-close").addEventListener("click", () => lb.close());
lb.addEventListener("click", (e) => {
  if (e.target === lb || e.target.classList.contains("lb-stage")) lb.close();
});
lb.addEventListener("keydown", (e) => {
  if (e.key === "ArrowLeft") lbMove(-1);
  if (e.key === "ArrowRight") lbMove(1);
});

const shots = $$("#galeria .shot");
const shotItems = shots.map((b) => {
  const img = $("img", b);
  return { src: img.currentSrc || img.src, alt: img.alt, cap: b.dataset.cap };
});
shots.forEach((b, i) => b.addEventListener("click", () => {
  shotItems[i].src = $("img", b).currentSrc || $("img", b).src;
  lbOpen(shotItems, i);
}));

/* ---------------------------------------------------------------- 05 · trabalhos */

(function dossier() {
  const DOCS = {
    pitch: {
      title: "Pitch",
      desc: "Como o projeto começou: os objetivos, o plano de cartazes, teaser e documentário, e o cronograma das aulas.",
      pages: 9,
      file: (i) => `pages/pitch-${pad(i)}.jpg`,
      pdf: "https://vroiobaxpjknutlmupgy.storage.supabase.co/storage/v1/object/public/oto-xavega/pitch.pdf",
      action: "Abrir o PDF"
    },
    portefolio: {
      title: "Portefólio",
      desc: "O percurso inteiro: as ideias iniciais, a faina explicada, o glossário, os números, a conclusão e as fontes.",
      pages: 11,
      file: (i) => `pages/portefolio-${pad(i)}.jpg`,
      pdf: "https://vroiobaxpjknutlmupgy.storage.supabase.co/storage/v1/object/public/oto-xavega/portefolio.pdf",
      action: "Abrir o PDF"
    },
    cartaz: {
      title: "Cartaz",
      desc: "Feito para afixar na escola e na comunidade, com a pergunta bem visível e o essencial da arte. O desenho mostra a companha a tratar da rede junto ao barco.",
      pages: 1,
      file: () => "assets/cartaz.png",
      pdf: "assets/cartaz.png",
      action: "Abrir o cartaz"
    },
    apresentacao: {
      title: "Apresentação",
      desc: "A apresentação à turma: a pergunta, o trabalho feito e a resposta do grupo.",
      pages: 11,
      file: (i) => `pages/apresentacao-${pad(i)}.jpg`,
      pdf: "https://vroiobaxpjknutlmupgy.storage.supabase.co/storage/v1/object/public/oto-xavega/apresentacao.pdf",
      action: "Abrir o PDF"
    }
  };

  const tabs = $$(".dossier-tab");
  const panel = $("#dossier-panel");
  const title = $("#doc-title");
  const desc = $("#doc-desc");
  const link = $("#doc-link");
  const pager = $("#doc-pager");
  const img = $("#stage-img");
  const prev = $("#stage-prev");
  const next = $("#stage-next");
  const count = $("#stage-count");
  const stage = $("#stage");

  let key = "pitch";
  let page = 1;

  function show(n) {
    const doc = DOCS[key];
    page = Math.min(Math.max(1, n), doc.pages);
    const src = doc.file(page);
    img.classList.add("is-loading");
    const probe = new Image();
    probe.onload = probe.onerror = () => {
      img.src = src;
      img.alt = doc.pages > 1 ? `${doc.title}, página ${page} de ${doc.pages}.` : `${doc.title} do grupo.`;
      img.classList.remove("is-loading");
    };
    probe.src = src;
    if (page < doc.pages) new Image().src = doc.file(page + 1);

    count.textContent = doc.pages > 1 ? `${page} / ${doc.pages}` : "";
    prev.disabled = page <= 1;
    next.disabled = page >= doc.pages;
    prev.hidden = next.hidden = doc.pages === 1;
    $$("button", pager).forEach((b, i) => {
      if (i + 1 === page) b.setAttribute("aria-current", "true");
      else b.removeAttribute("aria-current");
    });
  }

  function select(tab) {
    key = tab.dataset.doc;
    const doc = DOCS[key];
    tabs.forEach((t) => {
      const on = t === tab;
      t.setAttribute("aria-selected", String(on));
      t.tabIndex = on ? 0 : -1;
    });
    panel.setAttribute("aria-labelledby", tab.id);
    title.textContent = doc.title;
    desc.textContent = doc.desc;
    link.href = doc.pdf;
    link.textContent = doc.action;
    pager.innerHTML = doc.pages > 1
      ? Array.from({ length: doc.pages }, (_, i) => `<li><button type="button" aria-label="Página ${i + 1}">${i + 1}</button></li>`).join("")
      : "";
    show(1);
  }

  rovingTabs(tabs, select);
  prev.addEventListener("click", () => show(page - 1));
  next.addEventListener("click", () => show(page + 1));
  pager.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    show($$("button", pager).indexOf(b) + 1);
  });
  stage.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft") show(page - 1);
    if (e.key === "ArrowRight") show(page + 1);
  });

  let startX = 0;
  stage.addEventListener("touchstart", (e) => { startX = e.changedTouches[0].clientX; }, { passive: true });
  stage.addEventListener("touchend", (e) => {
    const dx = e.changedTouches[0].clientX - startX;
    if (Math.abs(dx) > 50) show(page + (dx < 0 ? 1 : -1));
  }, { passive: true });

  img.addEventListener("click", () => {
    const doc = DOCS[key];
    const items = Array.from({ length: doc.pages }, (_, i) => ({
      src: doc.file(i + 1),
      alt: doc.pages > 1 ? `${doc.title}, página ${i + 1} de ${doc.pages}.` : `${doc.title} do grupo.`,
      cap: doc.pages > 1 ? `${doc.title} · ${i + 1} / ${doc.pages}` : doc.title
    }));
    lbOpen(items, page - 1);
  });

  select(tabs[0]);
})();

/* ---------------------------------------------------------------- 07 · eco do inquérito */

document.addEventListener("oto:rows", (e) => {
  const { n, pSabe } = e.detail;
  const node = $("#eco-txt");
  if (!node) return;
  node.innerHTML = n
    ? `No inquérito deste site, <strong>${n}</strong> ${n === 1 ? "pessoa já respondeu" : "pessoas já responderam"}. <strong>${pSabe}%</strong> ${n === 1 ? "sabe" : "sabem"} o que é a Arte Xávega.`
    : "O inquérito deste site ainda não tem respostas. Dá-lhe a primeira.";
});

/* ---------------------------------------------------------------- 08 · filme */

(function filme() {
  const player = $("#player");
  const cover = $("#player-cover");
  const video = $("#filme-video");
  if (!player) return;

  cover.addEventListener("click", () => {
    player.classList.add("is-playing");
    video.play().catch(() => {});
    video.focus({ preventScroll: true });
  });
})();

/* ---------------------------------------------------------------- inquérito */

initSurvey();
