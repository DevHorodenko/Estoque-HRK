/**
 * Relatórios de vendas e de estoque, a partir das vendas registradas.
 * Vendas canceladas ficam de fora de tudo.
 */
import { soldSince } from './stock.js';

const DAY = 86_400_000;

/** Meia-noite (hora local) do dia de `t`. */
export const startOfDay = (t) => {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
};

/** Intervalo de um período: 'hoje', '7d' ou '30d', terminando em `now`. */
export function period(key, now = Date.now()) {
  const today = startOfDay(now);
  const days = key === '7d' ? 7 : key === '30d' ? 30 : 1;
  return { from: today - (days - 1) * DAY, to: now, days };
}

export const inRange = (sales, { from, to }) => sales.filter((s) => !s.canceled && s.t >= from && s.t <= to);

/** Faturamento, lucro bruto, número de vendas, ticket médio e peças. */
export function summary(sales) {
  let revenue = 0, profit = 0, units = 0, disc = 0;
  for (const s of sales) {
    revenue += s.total;
    profit += s.profit;
    disc += s.disc;
    for (const it of s.items) units += it.qty;
  }
  const count = sales.length;
  return {
    revenue, profit, units, disc, count,
    ticket: count ? Math.round(revenue / count) : 0,
    margin: revenue ? profit / revenue : 0,
  };
}

/** Faturamento por dia (um ponto por dia, inclusive dias sem venda). */
export function byDay(sales, { from, days }) {
  const out = Array.from({ length: days }, (_, i) => {
    const d = new Date(from);
    d.setDate(d.getDate() + i);
    return { t: d.getTime(), revenue: 0, count: 0 };
  });
  for (const s of sales) {
    const i = out.findIndex((d, k) => s.t >= d.t && (k === days - 1 || s.t < out[k + 1].t));
    if (i >= 0) { out[i].revenue += s.total; out[i].count++; }
  }
  return out;
}

/** Faturamento por hora do dia (0 a 23). */
export function byHour(sales) {
  const out = Array.from({ length: 24 }, (_, h) => ({ h, revenue: 0, count: 0 }));
  for (const s of sales) {
    const h = new Date(s.t).getHours();
    out[h].revenue += s.total;
    out[h].count++;
  }
  return out;
}

/**
 * Produtos mais vendidos por faturamento. O desconto da venda é rateado
 * entre os itens, proporcional ao valor de cada um.
 */
export function topProducts(sales, n = 5) {
  const m = new Map();
  for (const s of sales) {
    const k = s.sub ? s.total / s.sub : 1;
    for (const it of s.items) {
      const r = m.get(it.pid) || { pid: it.pid, name: it.name, qty: 0, revenue: 0, profit: 0 };
      const rev = it.price * it.qty * k;
      r.qty += it.qty;
      r.revenue += rev;
      r.profit += rev - it.cost * it.qty;
      m.set(it.pid, r);
    }
  }
  return [...m.values()]
    .map((r) => ({ ...r, revenue: Math.round(r.revenue), profit: Math.round(r.profit) }))
    .sort((a, b) => b.revenue - a.revenue || b.qty - a.qty)
    .slice(0, n);
}

/** Faturamento e número de vendas agrupados por um campo (pay ou ch). */
export function breakdown(sales, key) {
  const m = new Map();
  for (const s of sales) {
    const r = m.get(s[key]) || { key: s[key], revenue: 0, count: 0 };
    r.revenue += s.total;
    r.count++;
    m.set(s[key], r);
  }
  return [...m.values()].sort((a, b) => b.revenue - a.revenue);
}

/** Valor do estoque a preço de custo e a preço de venda. */
export function stockValue(products) {
  let cost = 0, retail = 0, units = 0;
  for (const p of products) {
    const q = Math.max(0, p.qty);
    cost += q * p.cost;
    retail += q * p.price;
    units += q;
  }
  return { cost, retail, units };
}

/** Produtos com estoque e nenhuma venda nos últimos `days` dias (dinheiro parado). */
export function stale(S, now = Date.now(), days = 30) {
  const sold = soldSince(S, now, days);
  return S.products
    .filter((p) => p.qty > 0 && !sold.get(p.id))
    .map((p) => ({ p, tied: p.qty * p.cost }))
    .sort((a, b) => b.tied - a.tied);
}

const csvCell = (v) => {
  const s = String(v ?? '');
  return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const money = (c) => (c / 100).toFixed(2).replace('.', ',');

/**
 * Vendas em CSV no formato que o Excel brasileiro abre direto
 * (ponto e vírgula e vírgula decimal). Uma linha por item vendido.
 */
export function toCSV(sales, labels = {}) {
  const head = ['venda', 'data', 'hora', 'canal', 'pagamento', 'cliente', 'produto', 'qtd', 'preco_unit', 'desconto_venda', 'total_venda', 'situacao'];
  const rows = [head];
  for (const s of [...sales].sort((a, b) => a.t - b.t)) {
    const d = new Date(s.t);
    const date = d.toLocaleDateString('pt-BR');
    const time = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    for (const it of s.items) {
      rows.push([s.id, date, time, labels[s.ch] || s.ch, labels[s.pay] || s.pay, s.cust, it.name, it.qty,
        money(it.price), money(s.disc), money(s.total), s.canceled ? 'cancelada' : 'ok']);
    }
  }
  return rows.map((r) => r.map(csvCell).join(';')).join('\n');
}
