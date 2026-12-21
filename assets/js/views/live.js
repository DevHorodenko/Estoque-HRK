/**
 * Live: simulador do chat e painel de pedidos separados.
 * O cliente comenta "meu 12"; a peça fica separada por ordem de chegada
 * e o pedido de cada pessoa vai se juntando até a hora de fechar.
 */
import { SAMPLE_CHAT, LABELS } from '../data.js';
import { readComments, dropOrder } from '../core/live.js';
import { available, checkout, totals } from '../core/stock.js';
import { esc, brl, hhmm, plural } from '../util.js';

const STATUS = {
  ok: ['ok', 'Separado'],
  parcial: ['warn', 'Separado em parte'],
  espera: ['warn', 'Fila de espera'],
  codigo: ['bad', 'Código não existe'],
  anonimo: ['bad', 'Sem @ do cliente'],
  ignorado: ['', ''],
};

const product = (S, pid) => S.products.find((p) => p.id === pid);

function orderItems(S, o) {
  return o.items.map((it) => ({ ...it, p: product(S, it.pid) })).filter((it) => it.p);
}

function orderTotal(S, o) {
  return totals(orderItems(S, o).map((it) => ({ price: it.p.price, cost: it.p.cost, qty: it.qty }))).total;
}

let shown = 0; // mensagens já exibidas: só as novas entram com animação

function feedHTML(S) {
  const log = S.live.log || [];
  const from = shown > log.length ? 0 : shown;
  shown = log.length;
  if (!log.length) {
    return `<div class="feed-empty"><p>Na live, mostre o código de cada peça na tela. O cliente comenta <b class="mono">meu 12</b> e o sistema separa para quem chegou primeiro.</p>
      <button class="btn g" data-a="sample">Ler comentários de exemplo</button></div>`;
  }
  return log.map((m, i) => {
    const [cls, label] = STATUS[m.status] || STATUS.ignorado;
    const fresh = i >= from ? ` new" style="animation-delay:${Math.min(i - from, 12) * 70}ms` : '';
    return `<div class="msg${m.code ? ' order' : ''}${fresh}">
      <span class="who">@${esc(m.handle || 'sem_usuario')}</span><span class="txt">${esc(m.text)}</span>
      ${label ? `<span class="tag ${cls}">${label}${m.name ? ` · ${esc(m.name)}` : ''}</span>` : ''}
    </div>`;
  }).join('');
}

function ordersHTML(S) {
  const orders = S.live.orders;
  if (!orders.length) return '<p class="empty">Nenhum pedido separado ainda. Os pedidos aparecem aqui conforme o chat comenta.</p>';
  return orders.map((o) => {
    const items = orderItems(S, o);
    return `<article class="order">
      <header><b>@${esc(o.handle)}</b><time class="mono">${hhmm(o.t)}</time></header>
      <ul>${items.map((it) => `<li><span>${it.qty}× ${esc(it.p.name)} <i class="mono">#${esc(it.p.code)}</i></span><span class="mono">${brl(it.p.price * it.qty)}</span></li>`).join('')}</ul>
      <footer><span class="mono otot">${brl(orderTotal(S, o))}</span>
        <span class="acts"><button class="btn sm" data-a="drop" data-id="${o.id}">Cancelar</button><button class="btn sm g" data-a="close" data-id="${o.id}" data-pay="pix">Pago no Pix</button><button class="btn sm" data-a="close" data-id="${o.id}" data-pay="credito">Cartão</button></span>
      </footer>
    </article>`;
  }).join('');
}

function waitHTML(S) {
  const w = S.live.waitlist || [];
  if (!w.length) return '';
  return `<h4 class="sub">Fila de espera <span class="mono">${w.length}</span></h4>
    <ul class="wait">${w.map((x, i) => {
      const p = product(S, x.pid);
      if (!p) return '';
      const a = available(S, p);
      return `<li><span><b>@${esc(x.handle)}</b> queria ${x.qty}× ${esc(p.name)}</span>
        ${a > 0 ? `<button class="btn sm g" data-a="offer" data-i="${i}">Separar (${a} disp.)</button>` : '<span class="tag warn">Sem estoque</span>'}</li>`;
    }).join('')}</ul>`;
}

function render(el, ctx) {
  const S = ctx.S;
  const orders = S.live.orders;
  const pieces = orders.reduce((a, o) => a + o.items.reduce((b, it) => b + it.qty, 0), 0);
  const value = orders.reduce((a, o) => a + orderTotal(S, o), 0);
  el.innerHTML = `
    <div class="stats">
      <div class="stat"><b>${orders.length}</b><span>pedidos em aberto</span></div>
      <div class="stat"><b>${pieces}</b><span>peças separadas</span></div>
      <div class="stat"><b>${brl(value)}</b><span>a receber</span></div>
      <div class="stat ${S.live.waitlist?.length ? 'w' : ''}"><b>${S.live.waitlist?.length || 0}</b><span>na fila de espera</span></div>
    </div>
    <div class="livegrid">
      <section class="chat" aria-label="Chat da live">
        <div class="chat-top"><span class="rec" aria-hidden="true"></span><b>AO VIVO</b><span>Chat da live (simulado)</span>
          ${S.live.log?.length ? '<button class="lnk" data-a="clearlog">Limpar chat</button>' : ''}</div>
        <div class="feed" id="lv-feed" aria-live="polite">${feedHTML(S)}</div>
        <form class="say" data-f="comment">
          <input class="inp" name="handle" value="${esc(S.live.me || '@voce')}" aria-label="Seu usuário" autocomplete="off">
          <input class="inp" name="text" placeholder='Comente, ex.: meu 12' aria-label="Comentário" autocomplete="off" required>
          <button class="btn g">Enviar</button>
        </form>
      </section>
      <section class="orders" aria-label="Pedidos separados">
        <h3>Pedidos separados</h3>
        <p class="lbl">Um pedido por cliente. Feche quando o pagamento cair, e o estoque baixa na hora.</p>
        ${ordersHTML(S)}
        ${waitHTML(S)}
      </section>
    </div>`;
  const feed = el.querySelector('#lv-feed');
  feed.scrollTop = feed.scrollHeight;
}

function process(ctx, lines) {
  const S = ctx.S;
  const res = readComments(S, lines);
  S.live.log = [...(S.live.log || []), ...res].slice(-80);
  return res;
}

export default {
  render,
  actions: {
    sample: (b, ctx) => {
      const res = process(ctx, SAMPLE_CHAT);
      ctx.commit();
      const pieces = res.reduce((a, r) => a + (r.taken || 0), 0);
      const waiting = res.filter((r) => r.status === 'espera' || r.status === 'parcial').length;
      ctx.toast(`${SAMPLE_CHAT.length} comentários lidos: ${plural(pieces, 'peça separada', 'peças separadas')}${waiting ? `, ${waiting} na fila de espera` : ''}.`, 'ok');
    },
    clearlog: (b, ctx) => { ctx.S.live.log = []; ctx.commit(); },
    drop: (b, ctx) => {
      const S = ctx.S;
      const o = S.live.orders.find((x) => x.id === +b.dataset.id);
      dropOrder(S, +b.dataset.id);
      ctx.commit();
      ctx.toast(`Pedido de @${o?.handle} cancelado. As peças voltaram para a venda.`);
    },
    close: (b, ctx) => {
      const S = ctx.S;
      const o = S.live.orders.find((x) => x.id === +b.dataset.id);
      if (!o) return;
      const sale = checkout(S, o.items, { order: o.id, ch: 'live', pay: b.dataset.pay, cust: `@${o.handle}` });
      ctx.commit();
      ctx.toast(`Venda #${sale.id} para @${o.handle}: ${brl(sale.total)} no ${LABELS[sale.pay]}.`, 'ok');
    },
    offer: (b, ctx) => {
      const S = ctx.S;
      const i = +b.dataset.i;
      const w = S.live.waitlist[i];
      const p = product(S, w.pid);
      S.live.waitlist.splice(i, 1);
      const [r] = readComments(S, [`@${w.handle}: meu ${p.code} x${w.qty}`]);
      ctx.commit();
      ctx.toast(r.status === 'ok' ? `${p.name} separado para @${w.handle}.` : `Separado em parte para @${w.handle}; o resto voltou para a fila.`, 'ok');
    },
  },
  forms: {
    comment: (f, ctx) => {
      const S = ctx.S;
      const handle = f.handle.value.trim().replace(/^@?/, '@') || '@voce';
      const text = f.text.value.trim();
      if (!text) return;
      S.live.me = handle;
      const [r] = process(ctx, [`${handle}: ${text}`]);
      ctx.commit();
      if (r?.status === 'ignorado') ctx.toast('Comentário sem pedido. Para separar, comente "meu" e o código, ex.: meu 12.');
      document.querySelector('#v-live input[name=text]')?.focus();
    },
  },
};
