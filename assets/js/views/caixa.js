/**
 * Caixa: busca por nome ou código, carrinho, canal, pagamento com troco
 * e comprovante. O carrinho nunca passa do que está disponível.
 */
import { CATS, LABELS, PAYS, CHANNELS } from '../data.js';
import { available, totals, checkout } from '../core/stock.js';
import { esc, brl, parseMoney, when } from '../util.js';

const $ = (s, r) => r.querySelector(s);
const norm = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

const inCart = (S, pid) => S.cart.find((c) => c.pid === pid)?.qty || 0;
const product = (S, pid) => S.products.find((p) => p.id === pid);

function visible(S) {
  const q = norm(S.ui.q.trim());
  return S.products.filter((p) =>
    (S.ui.cat === 'Todos' || p.cat === S.ui.cat) &&
    (!q || p.code === q.replace('#', '') || norm(p.name).includes(q)));
}

function cartLines(S) {
  return S.cart.map((c) => ({ ...c, p: product(S, c.pid) })).filter((c) => c.p);
}

function calc(S) {
  const lines = cartLines(S);
  const t = totals(lines.map((c) => ({ price: c.p.price, cost: c.p.cost, qty: c.qty })), parseMoney(S.cartOpts.disc) || 0);
  const paid = parseMoney(S.cartOpts.paid);
  return { lines, ...t, paid, change: paid != null ? paid - t.total : null };
}

function gridHTML(S) {
  const list = visible(S);
  if (!list.length) return '<p class="empty">Nenhum produto encontrado. Busque pelo nome ou pelo código.</p>';
  return list.map((p) => {
    const a = available(S, p) - inCart(S, p.id);
    const st = a <= 0 ? 'zero' : a <= p.min ? 'low' : 'ok';
    return `<button class="pcard ${st}" data-a="add" data-id="${p.id}" ${a <= 0 ? 'disabled' : ''} aria-label="${esc(p.name)}, ${brl(p.price)}, ${a} disponíveis">
      <span class="code mono">#${esc(p.code)}</span>
      <b>${esc(p.name)}</b>
      <span class="pfoot"><span class="price">${brl(p.price)}</span><span class="avail">${a <= 0 ? 'esgotado' : `${a} disp.`}</span></span>
    </button>`;
  }).join('');
}

function totHTML(S) {
  const c = calc(S);
  const o = S.cartOpts;
  const cash = o.pay === 'dinheiro';
  return `
    <div class="trow"><span>Subtotal</span><span class="mono">${brl(c.sub)}</span></div>
    ${c.disc ? `<div class="trow"><span>Desconto</span><span class="mono">− ${brl(c.disc)}</span></div>` : ''}
    <div class="trow big"><span>Total</span><span class="mono">${brl(c.total)}</span></div>
    ${cash && c.paid != null ? `<div class="trow ${c.change < 0 ? 'neg' : 'chg'}"><span>${c.change < 0 ? 'Falta' : 'Troco'}</span><span class="mono">${brl(Math.abs(c.change))}</span></div>` : ''}
    <button class="btn g wide" data-a="finish" ${!c.lines.length || (cash && c.paid != null && c.change < 0) ? 'disabled' : ''}>Finalizar venda · ${brl(c.total)}</button>`;
}

function cartHTML(S) {
  const lines = cartLines(S);
  const o = S.cartOpts;
  return `
    <div class="chead2"><h3>Venda atual</h3>${lines.length ? '<button class="lnk" data-a="clear">Limpar</button>' : ''}</div>
    <div class="lines">${lines.length ? lines.map((c) => `
      <div class="line">
        <div><b>${esc(c.p.name)}</b><span class="mono">#${esc(c.p.code)} · ${brl(c.p.price)}</span></div>
        <div class="stepper" role="group" aria-label="Quantidade de ${esc(c.p.name)}">
          <button data-a="dec" data-id="${c.pid}" aria-label="Diminuir">−</button><output>${c.qty}</output><button data-a="inc" data-id="${c.pid}" aria-label="Aumentar" ${available(S, c.p) - c.qty <= 0 ? 'disabled' : ''}>+</button>
        </div>
        <span class="mono lt">${brl(c.p.price * c.qty)}</span>
      </div>`).join('') : '<p class="empty">Toque nos produtos para montar a venda.</p>'}
    </div>
    <div class="opts">
      <div class="field"><span>Canal</span><div class="seg xs">${CHANNELS.map((k) => `<button data-a="ch" data-v="${k}" aria-pressed="${o.ch === k}">${LABELS[k]}</button>`).join('')}</div></div>
      ${o.ch !== 'loja' ? `<label class="field"><span>Cliente</span><input class="inp" data-i="cust" value="${esc(o.cust)}" placeholder="@usuario ou nome" autocomplete="off"></label>` : ''}
      <div class="field"><span>Pagamento</span><div class="seg xs">${PAYS.map((k) => `<button data-a="pay" data-v="${k}" aria-pressed="${o.pay === k}">${LABELS[k]}</button>`).join('')}</div></div>
      <div class="row2">
        <label class="field"><span>Desconto (R$)</span><input class="inp mono" data-i="disc" value="${esc(o.disc)}" inputmode="decimal" placeholder="0,00"></label>
        ${o.pay === 'dinheiro' ? `<label class="field"><span>Recebido (R$)</span><input class="inp mono" data-i="paid" value="${esc(o.paid)}" inputmode="decimal" placeholder="0,00"></label>` : ''}
      </div>
    </div>
    <div class="tot" id="cx-tot">${totHTML(S)}</div>`;
}

function receiptHTML(S, sale) {
  return `
    <div class="receipt" role="status">
      <div class="rhead"><span class="ok-badge" aria-hidden="true">✓</span><div><h3>Venda #${sale.id} registrada</h3><p>${when(sale.t)} · ${LABELS[sale.ch]}${sale.cust ? ` · ${esc(sale.cust)}` : ''}</p></div></div>
      <div class="paper mono">
        ${sale.items.map((it) => `<div class="trow"><span>${it.qty}× ${esc(it.name)}</span><span>${brl(it.price * it.qty)}</span></div>`).join('')}
        <hr>
        ${sale.disc ? `<div class="trow"><span>Desconto</span><span>− ${brl(sale.disc)}</span></div>` : ''}
        <div class="trow big"><span>Total</span><span>${brl(sale.total)}</span></div>
        <div class="trow"><span>${LABELS[sale.pay]}</span><span>${brl(sale.paid ?? sale.total)}</span></div>
        ${sale.change ? `<div class="trow"><span>Troco</span><span>${brl(sale.change)}</span></div>` : ''}
        <p class="fine">Comprovante de venda. Não é documento fiscal.</p>
      </div>
      <p class="note">O estoque já foi atualizado: ${sale.items.map((it) => `${esc(it.name)} agora tem ${product(S, it.pid)?.qty ?? 0}`).join('; ')}.</p>
      <button class="btn g wide" data-a="newsale">Nova venda</button>
    </div>`;
}

function render(el, ctx) {
  const S = ctx.S;
  const sale = S.lastSale && S.sales.find((s) => s.id === S.lastSale);
  el.innerHTML = `
    <div class="pos">
      <div class="catalog">
        <form class="toolbar" data-f="search" role="search">
          <input class="inp" type="search" data-i="q" value="${esc(S.ui.q)}" placeholder="Buscar por nome ou código (ex.: 12)" aria-label="Buscar produto" autocomplete="off">
        </form>
        <div class="chips">${['Todos', ...CATS].map((c) => `<button class="chip" data-a="cat" data-v="${c}" aria-pressed="${S.ui.cat === c}">${c}</button>`).join('')}</div>
        <div class="pgrid" id="cx-grid">${gridHTML(S)}</div>
      </div>
      <aside class="cart" id="cx-cart" aria-label="Venda atual">${sale ? receiptHTML(S, sale) : cartHTML(S)}</aside>
    </div>`;
}

function add(S, pid, n = 1) {
  const p = product(S, pid);
  if (!p) return;
  if (available(S, p) - inCart(S, pid) < n) throw new Error(`Não há mais ${p.name} disponível.`);
  const c = S.cart.find((x) => x.pid === pid);
  if (c) c.qty += n; else S.cart.push({ pid, qty: n });
  S.lastSale = null;
}

export default {
  render,
  actions: {
    add: (b, ctx) => { add(ctx.S, +b.dataset.id); ctx.commit(); },
    inc: (b, ctx) => { add(ctx.S, +b.dataset.id); ctx.commit(); },
    dec: (b, ctx) => {
      const S = ctx.S;
      const c = S.cart.find((x) => x.pid === +b.dataset.id);
      if (c && --c.qty <= 0) S.cart = S.cart.filter((x) => x !== c);
      ctx.commit();
    },
    clear: (b, ctx) => { ctx.S.cart = []; ctx.commit(); },
    cat: (b, ctx) => { ctx.S.ui.cat = b.dataset.v; ctx.commit(); },
    ch: (b, ctx) => { ctx.S.cartOpts.ch = b.dataset.v; ctx.commit(); },
    pay: (b, ctx) => { ctx.S.cartOpts.pay = b.dataset.v; ctx.commit(); },
    newsale: (b, ctx) => { ctx.S.lastSale = null; ctx.commit(); },
    finish: (b, ctx) => {
      const S = ctx.S;
      const o = S.cartOpts;
      const cust = o.cust.trim();
      const sale = checkout(S, S.cart, {
        disc: parseMoney(o.disc) || 0, pay: o.pay, ch: o.ch,
        cust: cust && o.ch !== 'loja' ? cust : '',
        paid: o.pay === 'dinheiro' ? parseMoney(o.paid) : null,
      });
      S.cart = [];
      S.cartOpts = { ch: 'loja', pay: 'pix', disc: '', paid: '', cust: '' };
      S.lastSale = sale.id;
      ctx.commit();
      ctx.toast(`Venda #${sale.id} de ${brl(sale.total)} registrada.`, 'ok');
    },
  },
  forms: {
    // Enter na busca: adiciona se o código bater ou se só sobrar um produto.
    search: (f, ctx) => {
      const S = ctx.S;
      const q = S.ui.q.trim().replace('#', '');
      const list = visible(S);
      const hit = S.products.find((p) => p.code === q) || (list.length === 1 ? list[0] : null);
      if (!hit) return;
      add(S, hit.id);
      S.ui.q = '';
      ctx.commit();
      document.querySelector('#v-caixa [data-i=q]')?.focus();
    },
  },
  input: (t, ctx) => {
    const S = ctx.S;
    const k = t.dataset.i;
    if (k === 'q') {
      S.ui.q = t.value;
      document.getElementById('cx-grid').innerHTML = gridHTML(S);
    } else if (k === 'disc' || k === 'paid' || k === 'cust') {
      S.cartOpts[k] = t.value;
      if (k !== 'cust') document.getElementById('cx-tot').innerHTML = totHTML(S);
    }
    ctx.save();
  },
};
