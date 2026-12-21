/**
 * Regras de estoque e de venda, sem interface.
 *
 * Valores em centavos (inteiros) para nunca errar o troco por causa de
 * ponto flutuante. As funções recebem o estado da loja e o alteram só
 * depois de validar tudo, então uma venda com problema não deixa o
 * estoque pela metade.
 *
 * Estado: { products, sales, moves, live: { orders }, seq }
 */

const DAY = 86_400_000;

const nextId = (S) => (S.seq = (S.seq || 0) + 1);
const byId = (S, pid) => S.products.find((p) => p.id === pid);

/** Quantidade separada para pedidos da live que ainda não foram fechados. */
export function reserved(S, pid, exceptOrder = null) {
  let n = 0;
  for (const o of S.live?.orders || []) {
    if (o.id === exceptOrder) continue;
    for (const it of o.items) if (it.pid === pid) n += it.qty;
  }
  return n;
}

/** O que dá para vender agora: saldo físico menos o que está separado. */
export const available = (S, p, exceptOrder = null) => p.qty - reserved(S, p.id, exceptOrder);

/** zero, low (no mínimo ou abaixo) ou ok. */
export function status(S, p) {
  const a = available(S, p);
  if (a <= 0) return 'zero';
  if (a <= p.min) return 'low';
  return 'ok';
}

/** Subtotal, desconto, total, custo e lucro bruto de uma lista de itens. */
export function totals(items, disc = 0) {
  const sub = items.reduce((s, it) => s + it.price * it.qty, 0);
  const cost = items.reduce((s, it) => s + it.cost * it.qty, 0);
  const d = Math.max(0, Math.min(Math.round(disc) || 0, sub));
  const total = sub - d;
  return { sub, disc: d, total, cost, profit: total - cost };
}

/**
 * Registra uma venda e dá baixa no estoque.
 * cart: [{ pid, qty }]. opts: { disc, pay, ch, cust, t, order }.
 * `order` é o id do pedido da live que está sendo fechado (as peças
 * separadas para ele contam como disponíveis).
 */
export function checkout(S, cart, opts = {}) {
  const lines = cart.filter((c) => c.qty > 0);
  if (!lines.length) throw new Error('Carrinho vazio.');
  const merged = new Map();
  for (const c of lines) merged.set(c.pid, (merged.get(c.pid) || 0) + c.qty);

  const items = [];
  for (const [pid, qty] of merged) {
    const p = byId(S, pid);
    if (!p) throw new Error('Produto não encontrado.');
    const a = available(S, p, opts.order ?? null);
    if (qty > a) throw new Error(`Estoque insuficiente: ${p.name} (disponível ${Math.max(0, a)}).`);
    items.push({ pid, name: p.name, qty, price: p.price, cost: p.cost });
  }

  const t = opts.t ?? Date.now();
  const tot = totals(items, opts.disc);
  const sale = {
    id: S.sales.reduce((m, s) => Math.max(m, s.id), 0) + 1, t, items, ...tot,
    pay: opts.pay || 'pix', ch: opts.ch || 'loja', cust: opts.cust || '', canceled: false,
  };
  if (opts.paid != null && sale.pay === 'dinheiro') {
    if (opts.paid < sale.total) throw new Error('Valor recebido menor que o total.');
    sale.paid = opts.paid;
    sale.change = opts.paid - sale.total;
  }

  if (opts.order != null && S.live) S.live.orders = S.live.orders.filter((o) => o.id !== opts.order);
  for (const it of items) {
    byId(S, it.pid).qty -= it.qty;
    S.moves.push({ id: nextId(S), t, pid: it.pid, kind: 'venda', qty: -it.qty, ref: sale.id, note: '' });
  }
  S.sales.push(sale);
  return sale;
}

/** Cancela uma venda e devolve as peças ao estoque. */
export function cancelSale(S, saleId, t = Date.now()) {
  const sale = S.sales.find((s) => s.id === saleId);
  if (!sale) throw new Error('Venda não encontrada.');
  if (sale.canceled) throw new Error('Essa venda já foi cancelada.');
  sale.canceled = true;
  sale.canceledAt = t;
  for (const it of sale.items) {
    const p = byId(S, it.pid);
    if (p) p.qty += it.qty;
    S.moves.push({ id: nextId(S), t, pid: it.pid, kind: 'estorno', qty: it.qty, ref: sale.id, note: '' });
  }
  return sale;
}

/**
 * Entrada de mercadoria. Atualiza o custo pelo custo médio ponderado,
 * para o lucro dos relatórios refletir o que a peça custou de verdade.
 */
export function receive(S, pid, qty, unitCost, note = '', t = Date.now()) {
  const p = byId(S, pid);
  if (!p) throw new Error('Produto não encontrado.');
  qty = Math.round(qty);
  if (!(qty > 0)) throw new Error('Informe uma quantidade maior que zero.');
  if (unitCost != null && unitCost >= 0) {
    const base = Math.max(0, p.qty);
    p.cost = Math.round((p.cost * base + unitCost * qty) / (base + qty));
  }
  p.qty += qty;
  S.moves.push({ id: nextId(S), t, pid, kind: 'entrada', qty, ref: null, note });
  return p;
}

/** Ajuste de inventário: define o saldo contado (perda, avaria, contagem). */
export function adjust(S, pid, counted, reason = 'contagem', t = Date.now()) {
  const p = byId(S, pid);
  if (!p) throw new Error('Produto não encontrado.');
  counted = Math.round(counted);
  if (!(counted >= 0)) throw new Error('O saldo contado não pode ser negativo.');
  const delta = counted - p.qty;
  if (!delta) return null;
  p.qty = counted;
  const kind = reason === 'perda' || reason === 'avaria' ? 'perda' : 'ajuste';
  S.moves.push({ id: nextId(S), t, pid, kind, qty: delta, ref: null, note: reason });
  return delta;
}

/** Cadastra um produto com código curto único (usado no caixa e na live). */
export function addProduct(S, d, t = Date.now()) {
  const name = String(d.name || '').trim();
  if (!name) throw new Error('Dê um nome ao produto.');
  if (!(d.price > 0)) throw new Error('Informe o preço de venda.');
  const code = d.code ? String(d.code) : String(Math.max(0, ...S.products.map((p) => +p.code || 0)) + 1);
  if (S.products.some((p) => p.code === code)) throw new Error(`O código ${code} já está em uso.`);
  const p = {
    id: nextId(S), code, name, cat: d.cat || 'Outros',
    cost: Math.max(0, Math.round(d.cost || 0)), price: Math.round(d.price),
    qty: 0, min: Math.max(0, Math.round(d.min ?? 2)),
  };
  S.products.push(p);
  if (d.qty > 0) receive(S, p.id, d.qty, null, 'Estoque inicial', t);
  return p;
}

/** Unidades vendidas de cada produto nos últimos `days` dias. */
export function soldSince(S, now, days) {
  const from = now - days * DAY;
  const m = new Map();
  for (const s of S.sales) {
    if (s.canceled || s.t < from || s.t > now) continue;
    for (const it of s.items) m.set(it.pid, (m.get(it.pid) || 0) + it.qty);
  }
  return m;
}

/**
 * Lista de compras: produtos no mínimo ou que acabam em menos de uma
 * semana no ritmo dos últimos 30 dias. A sugestão cobre 3 semanas de
 * venda mais o estoque mínimo.
 */
export function reorder(S, now = Date.now(), { days = 30, coverDays = 21, warnDays = 7 } = {}) {
  const sold = soldSince(S, now, days);
  const out = [];
  for (const p of S.products) {
    const a = available(S, p);
    const perDay = (sold.get(p.id) || 0) / days;
    const cover = perDay > 0 ? Math.max(0, a) / perDay : Infinity;
    if (a > p.min && cover >= warnDays) continue;
    const target = Math.ceil(perDay * coverDays) + p.min;
    const suggest = Math.max(target - Math.max(0, a), p.min - Math.max(0, a) + 1, 1);
    out.push({ p, avail: a, perDay, cover, suggest, costTotal: suggest * p.cost });
  }
  return out.sort((x, y) => x.cover - y.cover || x.avail - y.avail);
}
