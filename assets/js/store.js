/**
 * Estado da demo, salvo no localStorage do navegador.
 * Numa versão real, os dados ficariam num banco compartilhado entre o
 * caixa, o celular da live e o computador do escritório.
 */
import { CATALOG, CHANNELS, PAYS, SAMPLE_CHAT } from './data.js';

const KEY = 'estoque-hrk-v1';
const DAY = 86_400_000;
const HOUR = 3_600_000;

/** Gerador pseudoaleatório com semente: a demo sempre nasce igual. */
function rng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pickW = (r, list, w) => {
  let x = r() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < list.length; i++) if ((x -= w[i]) < 0) return list[i];
  return list.at(-1);
};

const HANDLES = ['rafa_retro', 'ju.collector', 'leo_8bit', 'pedro.games', 'ana_fase1', 'biazinha', 'caio.arcade', 'marina.play', 'tati.pixel', 'gu_cartucho'];

/**
 * Loja de exemplo com 30 dias de vendas. O saldo de hoje é o do
 * catálogo; o estoque inicial é calculado para fechar com as vendas.
 */
export function seed(now = Date.now()) {
  const r = rng(20261221);
  let seq = 0;
  const products = CATALOG.map(({ pop, ...p }) => ({ id: ++seq, ...p }));
  const weights = CATALOG.map((p) => p.pop);
  const sold = new Map();
  const sales = [];

  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  for (let d = 29; d >= 0; d--) {
    const day = new Date(today);
    day.setDate(day.getDate() - d);
    const dow = day.getDay();
    const liveNight = dow === 4; // live toda quinta, das 20h às 22h
    const n = Math.round(3 + r() * 4 + (dow === 6 ? 4 : 0) + (dow === 0 ? -2 : 0));
    const slots = [];
    for (let i = 0; i < n; i++) slots.push({ t: day.getTime() + (10 + r() * 9) * HOUR, ch: r() < 0.25 ? 'whats' : 'loja' });
    if (liveNight) for (let i = 0; i < 6 + Math.round(r() * 5); i++) slots.push({ t: day.getTime() + (20 + r() * 2) * HOUR, ch: 'live' });

    for (const s of slots.sort((a, b) => a.t - b.t)) {
      if (s.t > now) continue;
      const lines = 1 + (r() < 0.35 ? 1 : 0) + (r() < 0.1 ? 1 : 0);
      const items = [];
      for (let k = 0; k < lines; k++) {
        const p = pickW(r, products, weights);
        if (items.some((it) => it.pid === p.id)) continue;
        const qty = p.price < 4000 && r() < 0.4 ? 2 : 1;
        items.push({ pid: p.id, name: p.name, qty, price: p.price, cost: p.cost });
        sold.set(p.id, (sold.get(p.id) || 0) + qty);
      }
      const sub = items.reduce((a, it) => a + it.price * it.qty, 0);
      const cost = items.reduce((a, it) => a + it.cost * it.qty, 0);
      const disc = sub > 20000 && r() < 0.3 ? Math.round((sub * 0.05) / 100) * 100 : 0;
      const pay = s.ch === 'live' ? pickW(r, ['pix', 'credito'], [7, 3]) : pickW(r, PAYS, [45, 30, 15, 10]);
      const sale = {
        id: 0, t: Math.round(s.t), items, sub, disc, total: sub - disc, cost, profit: sub - disc - cost,
        pay, ch: CHANNELS.includes(s.ch) ? s.ch : 'loja',
        cust: s.ch === 'loja' ? '' : `@${HANDLES[Math.floor(r() * HANDLES.length)]}`, canceled: false,
      };
      if (pay === 'dinheiro') {
        sale.paid = Math.ceil(sale.total / 5000) * 5000;
        sale.change = sale.paid - sale.total;
      }
      sales.push(sale);
    }
  }

  // Estoque inicial = saldo de hoje + o que foi vendido no período.
  const moves = [];
  const t0 = today.getTime() - 31 * DAY + 9 * HOUR;
  for (const p of products) {
    moves.push({ id: 0, t: t0, pid: p.id, kind: 'entrada', qty: p.qty + (sold.get(p.id) || 0), ref: null, note: 'Estoque inicial' });
  }
  sales.forEach((s, i) => { s.id = i + 1; });
  for (const s of sales) {
    for (const it of s.items) moves.push({ id: 0, t: s.t, pid: it.pid, kind: 'venda', qty: -it.qty, ref: s.id, note: '' });
  }
  moves.sort((a, b) => a.t - b.t).forEach((m) => { m.id = ++seq; });

  return {
    v: 1, seq, products, sales, moves,
    live: { orders: [], waitlist: [], log: [], chat: SAMPLE_CHAT.join('\n') },
    cart: [], cartOpts: { ch: 'loja', pay: 'pix', disc: '', paid: '', cust: '' }, lastSale: null,
    ui: { cat: 'Todos', q: '', sel: null, filter: 'todos', period: '7d', stockQ: '' },
  };
}

export function load() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY));
    return d && d.v === 1 ? d : null;
  } catch {
    return null;
  }
}

export function save(state) {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* modo privado */ }
}
