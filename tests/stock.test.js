import test from 'node:test';
import assert from 'node:assert/strict';
import { checkout, cancelSale, receive, adjust, addProduct, available, status, totals, reorder } from '../assets/js/core/stock.js';
import { shop, DAY } from './helpers.js';

test('venda dá baixa no estoque e registra o movimento', () => {
  const S = shop();
  const sale = checkout(S, [{ pid: 2, qty: 3 }, { pid: 4, qty: 1 }], { pay: 'pix' });
  assert.equal(S.products[1].qty, 7);
  assert.equal(S.products[3].qty, 5);
  assert.equal(sale.total, 3 * 7000 + 4000);
  assert.equal(sale.profit, sale.total - (3 * 3000 + 1000));
  assert.deepEqual(S.moves.map((m) => [m.pid, m.kind, m.qty]), [[2, 'venda', -3], [4, 'venda', -1]]);
});

test('itens repetidos no carrinho são somados', () => {
  const S = shop();
  const sale = checkout(S, [{ pid: 2, qty: 1 }, { pid: 2, qty: 2 }]);
  assert.equal(sale.items.length, 1);
  assert.equal(sale.items[0].qty, 3);
});

test('venda sem estoque é recusada e não altera nada', () => {
  const S = shop();
  assert.throws(() => checkout(S, [{ pid: 2, qty: 1 }, { pid: 1, qty: 4 }]), /Estoque insuficiente: Console retrô/);
  assert.equal(S.products[1].qty, 10);
  assert.equal(S.sales.length, 0);
  assert.equal(S.moves.length, 0);
});

test('desconto nunca passa do subtotal', () => {
  assert.equal(totals([{ price: 1000, cost: 500, qty: 1 }], 5000).total, 0);
  assert.equal(totals([{ price: 1000, cost: 500, qty: 2 }], 300).total, 1700);
});

test('dinheiro calcula o troco e recusa valor menor que o total', () => {
  const S = shop();
  const sale = checkout(S, [{ pid: 4, qty: 1 }], { pay: 'dinheiro', paid: 5000 });
  assert.equal(sale.change, 1000);
  assert.throws(() => checkout(S, [{ pid: 4, qty: 1 }], { pay: 'dinheiro', paid: 3000 }), /menor que o total/);
});

test('cancelar a venda devolve as peças', () => {
  const S = shop();
  const sale = checkout(S, [{ pid: 1, qty: 2 }]);
  cancelSale(S, sale.id);
  assert.equal(S.products[0].qty, 3);
  assert.equal(sale.canceled, true);
  assert.throws(() => cancelSale(S, sale.id), /já foi cancelada/);
});

test('entrada soma ao saldo e atualiza o custo médio', () => {
  const S = shop();
  receive(S, 1, 1, 34000, 'Fornecedor');
  assert.equal(S.products[0].qty, 4);
  assert.equal(S.products[0].cost, 31000); // (3 x 300 + 1 x 340) / 4
  assert.throws(() => receive(S, 1, 0, 100), /maior que zero/);
});

test('ajuste registra a diferença como perda ou ajuste', () => {
  const S = shop();
  assert.equal(adjust(S, 4, 5, 'avaria'), -1);
  assert.equal(S.moves.at(-1).kind, 'perda');
  assert.equal(adjust(S, 4, 8, 'contagem'), 3);
  assert.equal(S.moves.at(-1).kind, 'ajuste');
  assert.equal(adjust(S, 4, 8), null);
});

test('peças separadas na live não ficam disponíveis no caixa', () => {
  const S = shop();
  S.live.orders.push({ id: 50, handle: 'ana', items: [{ pid: 3, qty: 1 }] });
  assert.equal(available(S, S.products[2]), 0);
  assert.equal(status(S, S.products[2]), 'zero');
  assert.throws(() => checkout(S, [{ pid: 3, qty: 1 }]), /insuficiente/);
  // fechando o próprio pedido da live, a peça separada conta
  const sale = checkout(S, [{ pid: 3, qty: 1 }], { order: 50, ch: 'live', cust: '@ana' });
  assert.equal(sale.ch, 'live');
  assert.equal(S.live.orders.length, 0);
  assert.equal(S.products[2].qty, 0);
});

test('novo produto ganha o próximo código e recusa código repetido', () => {
  const S = shop();
  const p = addProduct(S, { name: 'Caneca 8-bit', price: 4500, cost: 1800, qty: 5, min: 2 });
  assert.equal(p.code, '13');
  assert.equal(p.qty, 5);
  assert.equal(S.moves.at(-1).kind, 'entrada');
  assert.throws(() => addProduct(S, { name: 'X', price: 100, code: '12' }), /já está em uso/);
  assert.throws(() => addProduct(S, { name: '', price: 100 }), /nome/);
});

test('lista de compras traz o que está no mínimo ou acaba em menos de uma semana', () => {
  const S = shop();
  const now = Date.now();
  // pôster: 18 vendidos em 30 dias (0,6 por dia)
  for (let i = 0; i < 9; i++) S.sales.push({ t: now - i * DAY, items: [{ pid: 4, qty: 2 }] });
  S.products[3].qty = 3; // 3 / 0,6 = 5 dias
  const list = reorder(S, now);
  const ids = list.map((r) => r.p.id);
  assert.ok(ids.includes(4), 'pôster acaba em 5 dias');
  assert.ok(ids.includes(3), 'cartucho está no mínimo');
  assert.ok(!ids.includes(2), 'controle está folgado');
  const poster = list.find((r) => r.p.id === 4);
  assert.equal(poster.suggest, Math.ceil(0.6 * 21) + 2 - 3);
});
