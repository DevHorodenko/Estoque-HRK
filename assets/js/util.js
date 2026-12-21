/** Utilitários de interface. */
const MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => MAP[c]);

const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
/** Centavos para "R$ 1.234,56". */
export const brl = (c) => BRL.format((c || 0) / 100);
/** Centavos para "R$ 1,2 mil" (eixos e números grandes). */
export const brlShort = (c) => {
  const v = (c || 0) / 100;
  if (v >= 1000) return `R$ ${(v / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil`;
  return `R$ ${Math.round(v)}`;
};
/** "12,50" ou "12.5" para centavos; vazio ou inválido vira null. */
export const parseMoney = (s) => {
  const t = String(s ?? '').trim().replace(/[R$\s]/g, '');
  if (!t) return null;
  const n = Number(t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : null;
};
/** Centavos para o texto de um campo ("12,50"). */
export const moneyInput = (c) => (c / 100).toFixed(2).replace('.', ',');

export const pct = (x) => `${Math.round(x * 100)}%`;
export const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
export const hhmm = (t) => new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
export const ddmm = (t) => new Date(t).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
export const when = (t) => {
  const d = new Date(t);
  const today = new Date();
  const y = new Date(); y.setDate(y.getDate() - 1);
  const same = (a, b) => a.toDateString() === b.toDateString();
  return `${same(d, today) ? 'Hoje' : same(d, y) ? 'Ontem' : ddmm(t)}, ${hhmm(t)}`;
};
