/**
 * Casca da demo: estado, abas com rota por hash (#caixa, #live,
 * #estoque, #relatorios), avisos e animações da landing page.
 * Cada tela vive em assets/js/views/ e expõe { render, actions, input, change }.
 */
import { seed, load, save as persist } from './store.js';
import { STORE } from './data.js';
import { status } from './core/stock.js';
import { summary, inRange, period } from './core/reports.js';
import caixa from './views/caixa.js';
import live from './views/live.js';
import estoque from './views/estoque.js';
import relatorios from './views/relatorios.js';

const VIEWS = { caixa, live, estoque, relatorios };
const TABS = Object.keys(VIEWS);
const $ = (s, r = document) => r.querySelector(s);

let S = load() || seed();
let cur = 'caixa';

/** Contexto compartilhado com as telas. */
const ctx = {
  get S() { return S; },
  save: () => persist(S),
  render: (name = cur) => { VIEWS[name].render($(`#v-${name}`), ctx); badges(); },
  /** Salva e redesenha a tela atual; as outras se redesenham ao abrir. */
  commit: () => { persist(S); ctx.render(); },
  go: (name, scroll = false) => go(name, scroll),
  toast,
  get cur() { return cur; },
};

function badge(id, n, title = '') {
  const b = $(id);
  b.hidden = !n;
  b.textContent = n;
  b.title = title;
}

function badges() {
  badge('#cartcount', S.cart.reduce((a, c) => a + c.qty, 0), 'peças no carrinho');
  badge('#livecount', S.live.orders.length, 'pedidos da live em aberto');
  const alerts = S.products.filter((p) => status(S, p) !== 'ok').length;
  badge('#alertcount', alerts, 'produtos no mínimo ou zerados');
}

function go(name, scroll) {
  if (!TABS.includes(name)) return;
  const swap = () => {
    cur = name;
    TABS.forEach((t) => {
      $(`#t-${t}`).setAttribute('aria-selected', t === name);
      $(`#v-${t}`).classList.toggle('on', t === name);
    });
    VIEWS[name].render($(`#v-${name}`), ctx);
    badges();
  };
  const animate = cur !== name && document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (animate) {
    const vt = document.startViewTransition(swap);
    vt.ready.catch(() => {}); // transição abortada não é erro
  } else swap();
  if (location.hash.slice(1) !== name) history.replaceState(null, '', `#${name}`);
  if (scroll) $('#demo').scrollIntoView({ behavior: 'smooth' });
}

function toast(msg, kind = '') {
  const el = document.createElement('div');
  el.className = `toast ${kind}`;
  el.textContent = msg;
  $('#toasts').append(el);
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 300); }, 3800);
}

/** Executa uma ação da tela; erros de regra viram aviso, não quebram a demo. */
function run(fn, ...args) {
  try { fn(...args); } catch (err) { toast(err.message, 'w'); }
}

/* ---------- eventos (delegação) ---------- */
document.addEventListener('click', (e) => {
  const tab = e.target.closest('[data-go]');
  if (tab) { go(tab.dataset.go); return; }
  const b = e.target.closest('[data-a]');
  if (!b || b.disabled) return;
  const a = b.dataset.a;
  if (a === 'reset') {
    S = seed();
    persist(S);
    go(cur);
    ctx.render();
    toast('Demo reiniciada com os dados de exemplo.');
    return;
  }
  const v = VIEWS[cur];
  if (v.actions?.[a]) run(v.actions[a], b, ctx, e);
});
document.addEventListener('input', (e) => { if (e.target.closest('.view')) VIEWS[cur].input?.(e.target, ctx); });
document.addEventListener('change', (e) => { if (e.target.closest('.view')) VIEWS[cur].change?.(e.target, ctx); });
document.addEventListener('submit', (e) => {
  const f = e.target.closest('form[data-f]');
  if (!f) return;
  e.preventDefault();
  const fn = VIEWS[cur].forms?.[f.dataset.f];
  if (fn) run(fn, f, ctx);
});

const fromHash = () => {
  const h = location.hash.slice(1);
  if (TABS.includes(h)) go(h, true);
};
window.addEventListener('hashchange', fromHash);

/* ---------- landing ---------- */
$('#storename').textContent = `${STORE} (fictícia)`;
const month = summary(inRange(S.sales, period('30d')));
const nums = [
  [S.products.length, '', '', 'produtos na loja de exemplo'],
  [month.count, '', '', 'vendas nos últimos 30 dias'],
  [Math.round(month.margin * 100), '', '%', 'de margem bruta'],
];
$('#nums').innerHTML = nums.map(([n, pre, suf, l]) => `<li><b data-n="${n}" data-pre="${pre}" data-suf="${suf}">0</b><span>${l}</span></li>`).join('');
document.querySelectorAll('#nums b').forEach((el) => {
  const n = +el.dataset.n;
  const t0 = performance.now();
  const step = (t) => {
    const k = Math.min(1, (t - t0) / 1100);
    el.textContent = `${el.dataset.pre}${Math.round(n * (1 - (1 - k) ** 3))}${el.dataset.suf}`;
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
});

// Revela as seções ao rolar (só com JS ativo, para nunca esconder conteúdo).
document.documentElement.classList.add('js');
const io = new IntersectionObserver((es) => es.forEach((en) => {
  if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
}), { threshold: 0.12 });
document.querySelectorAll('.reveal').forEach((el) => io.observe(el));

// Luz que segue o mouse nos cards de recursos.
document.querySelectorAll('.spot').forEach((el) => el.addEventListener('pointermove', (e) => {
  const r = el.getBoundingClientRect();
  el.style.setProperty('--mx', `${e.clientX - r.left}px`);
  el.style.setProperty('--my', `${e.clientY - r.top}px`);
}));

if (TABS.includes(location.hash.slice(1))) fromHash();
else go('caixa');
