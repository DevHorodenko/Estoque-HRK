import test from 'node:test';
import assert from 'node:assert/strict';
import { checkout, cancelSale } from '../assets/js/core/stock.js';
import { summary, period, inRange, byDay, topProducts, breakdown, stockValue, stale, toCSV, startOfDay } from '../assets/js/core/reports.js';
import { shop, DAY } from './helpers.js';

function withSales() {
  const S = shop();
  const now = startOfDay(Date.now()) + 15 * 3_600_000; // hoje, 15h
  checkout(S, [{ pid: 2, qty: 2 }], { t: now - 2 * DAY, pay: 'pix', ch: 'loja' });
  checkout(S, [{ pid: 1, qty: 1 }], { t: now - DAY, pay: 'credito', ch: 'live', disc: 5000 });
  checkout(S, [{ pid: 4, qty: 3 }], { t: now - 3_600_000, pay: 'pix', ch: 'whats' });
  const c = checkout(S, [{ pid: 4, qty: 1 }], { t: now - 60_000, pay: 'dinheiro' });
  cancelSale(S, c.id, now);
  return { S, now };
}

test('resumo ignora vendas canceladas', () => {
  const { S, now } = withSales();
  const s = summary(inRange(S.sales, period('7d', now)));
  assert.equal(s.count, 3);
  assert.equal(s.revenue, 14000 + 45000 + 12000);
  assert.equal(s.profit, (14000 - 6000) + (45000 - 30000) + (12000 - 3000));
  assert.equal(s.ticket, Math.round(71000 / 3));
  assert.equal(s.units, 6);
});

test('período "hoje" começa à meia-noite', () => {
  const { S, now } = withSales();
  const r = inRange(S.sales, period('hoje', now));
  assert.equal(r.length, 1);
  assert.equal(r[0].ch, 'whats');
});

test('faturamento por dia inclui dias sem venda', () => {
  const { S, now } = withSales();
  const p = period('7d', now);
  const days = byDay(inRange(S.sales, p), p);
  assert.equal(days.length, 7);
  assert.deepEqual(days.slice(-3).map((d) => d.revenue), [14000, 45000, 12000]);
  assert.equal(days[0].revenue, 0);
});

test('mais vendidos rateiam o desconto da venda', () => {
  const { S, now } = withSales();
  const top = topProducts(inRange(S.sales, period('30d', now)));
  assert.equal(top[0].name, 'Console retrô');
  assert.equal(top[0].revenue, 45000);
});

test('agrupa por forma de pagamento e por canal', () => {
  const { S, now } = withSales();
  const sales = inRange(S.sales, period('30d', now));
  assert.deepEqual(breakdown(sales, 'pay').map((r) => [r.key, r.count]), [['credito', 1], ['pix', 2]]);
  assert.equal(breakdown(sales, 'ch').length, 3);
});

test('valor do estoque e produtos parados', () => {
  const { S, now } = withSales();
  const v = stockValue(S.products);
  assert.equal(v.units, 2 + 8 + 1 + 3);
  const st = stale(S, now, 30).map((r) => r.p.id);
  assert.deepEqual(st, [3]); // o cartucho não vendeu
});

test('CSV abre no Excel brasileiro e escapa texto', () => {
  const { S } = withSales();
  S.sales[0].cust = 'Ana; "VIP"';
  const csv = toCSV(S.sales, { pix: 'Pix' }).split('\n');
  assert.equal(csv[0].split(';')[0], 'venda');
  assert.equal(csv.length, 1 + 4);
  assert.match(csv[1], /"Ana; ""VIP"""/);
  assert.match(csv[1], /;Pix;/);
  assert.match(csv[1], /;70,00;/);
  assert.match(csv.at(-1), /cancelada$/);
});
