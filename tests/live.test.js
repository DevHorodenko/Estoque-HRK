import test from 'node:test';
import assert from 'node:assert/strict';
import { parseLine, readComments, dropOrder } from '../assets/js/core/live.js';
import { available } from '../assets/js/core/stock.js';
import { shop } from './helpers.js';

test('entende os jeitos comuns de pedir na live', () => {
  const cases = [
    ['@ana_games: meu 12', 'ana_games', '12', 1],
    ['@Bia: Meu #7!', 'bia', '7', 1],
    ['joao: quero o 3 x2', 'joao', '3', 2],
    ['@c: eu quero a 15 2x', 'c', '15', 2],
    ['@i: Quero 2 do 7', 'i', '7', 2],
    ['@g: separa cód 9', 'g', '9', 1],
    ['@f: meu 12.', 'f', '12', 1],
  ];
  for (const [line, handle, code, qty] of cases) {
    assert.deepEqual((({ handle: h, code: c, qty: q }) => [h, c, q])(parseLine(line)), [handle, code, qty], line);
  }
});

test('perguntas e preços não viram pedido', () => {
  for (const line of ['@d: quanto custa o 3?', '@e: quero 50,00 reais', '@h: amei', '@k: tem o 12 ainda?']) {
    assert.equal(parseLine(line).code, undefined, line);
  }
});

test('separa por ordem de chegada e manda o resto para a fila de espera', () => {
  const S = shop();
  const r = readComments(S, ['@ana: meu 12', '@bia: meu 12', '@ana: quero 2 do 2', 'meu 4', '@caio: meu 99', '@caio: que lindo']);
  assert.deepEqual(r.map((x) => x.status), ['ok', 'espera', 'ok', 'anonimo', 'codigo', 'ignorado']);
  assert.equal(S.live.orders.length, 1);
  assert.deepEqual(S.live.orders[0].items, [{ pid: 3, qty: 1 }, { pid: 2, qty: 2 }]);
  assert.deepEqual(S.live.waitlist.map((w) => [w.handle, w.pid]), [['bia', 3]]);
  assert.equal(available(S, S.products[2]), 0);
  assert.equal(S.products[2].qty, 1, 'separar não baixa o saldo físico');
});

test('pedido maior que o estoque separa o que tem', () => {
  const S = shop();
  const [r] = readComments(S, ['@ana: meu 1 x5']);
  assert.equal(r.status, 'parcial');
  assert.equal(r.taken, 3);
  assert.equal(S.live.waitlist[0].qty, 2);
});

test('cancelar o pedido libera as peças', () => {
  const S = shop();
  readComments(S, ['@ana: meu 12']);
  dropOrder(S, S.live.orders[0].id);
  assert.equal(available(S, S.products[2]), 1);
});
