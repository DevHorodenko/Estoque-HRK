/**
 * Estoque: saldo de cada produto com alerta de mínimo, lista de compras
 * pelo ritmo de venda, entrada de mercadoria, ajuste de inventário,
 * cadastro e histórico de movimentos.
 */
import { CATS } from '../data.js';
import { available, reserved, status, receive, adjust, addProduct, reorder, soldSince } from '../core/stock.js';
import { stockValue } from '../core/reports.js';
import { esc, brl, pct, parseMoney, moneyInput, when, plural } from '../util.js';

const ST = { ok: 'Em dia', low: 'No mínimo', zero: 'Zerado' };
const KIND = { venda: 'Venda', entrada: 'Entrada', ajuste: 'Ajuste', perda: 'Perda', estorno: 'Cancelamento' };
const norm = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const product = (S, pid) => S.products.find((p) => p.id === pid);

function rows(S) {
  const q = norm(S.ui.stockQ.trim()).replace('#', '');
  return S.products
    .filter((p) => !q || p.code === q || norm(p.name).includes(q) || norm(p.cat).includes(q))
    .filter((p) => S.ui.filter !== 'alerta' || status(S, p) !== 'ok')
    .sort((a, b) => (S.ui.filter === 'alerta' ? available(S, a) - a.min - (available(S, b) - b.min) : 0) || +a.code - +b.code);
}

function tableHTML(S) {
  const list = rows(S);
  if (!list.length) return '<tr><td colspan="7" class="empty">Nenhum produto encontrado.</td></tr>';
  return list.map((p) => {
    const st = status(S, p);
    const a = available(S, p);
    const r = reserved(S, p.id);
    return `<tr class="${st}" aria-current="${S.ui.sel === p.id}">
      <td class="mono">#${esc(p.code)}</td>
      <td><button class="rowbtn" data-a="sel" data-id="${p.id}"><b>${esc(p.name)}</b><span>${esc(p.cat)}</span></button></td>
      <td class="mono num hide-s">${brl(p.cost)}</td>
      <td class="mono num">${brl(p.price)}</td>
      <td class="mono num hide-s">${pct((p.price - p.cost) / p.price)}</td>
      <td class="mono num"><b>${a}</b>${r ? `<small> +${r} sep.</small>` : ''}<small class="min"> / mín ${p.min}</small></td>
      <td><span class="pill ${st}">${ST[st]}</span></td>
    </tr>`;
  }).join('');
}

function buyHTML(S) {
  const list = reorder(S);
  if (!list.length) return '<p class="empty">Nada para comprar agora: tudo acima do mínimo e com mais de uma semana de estoque.</p>';
  const total = list.reduce((a, r) => a + r.costTotal, 0);
  return `
    <p class="lbl">Produtos no mínimo ou que acabam em menos de uma semana no ritmo dos últimos 30 dias. A sugestão cobre 3 semanas de venda mais o mínimo.</p>
    <table class="tbl"><thead><tr><th>Produto</th><th class="num">Disp.</th><th class="num hide-s">Vende/sem.</th><th class="num">Dura</th><th class="num">Comprar</th><th class="num hide-s">Custo est.</th></tr></thead>
    <tbody>${list.map((r) => `<tr class="${status(S, r.p)}">
      <td><button class="rowbtn" data-a="sel" data-id="${r.p.id}"><b>${esc(r.p.name)}</b><span class="mono">#${esc(r.p.code)}</span></button></td>
      <td class="mono num">${Math.max(0, r.avail)}</td>
      <td class="mono num hide-s">${(r.perDay * 7).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}</td>
      <td class="mono num">${r.avail <= 0 ? '<span class="pill zero">acabou</span>' : r.cover === Infinity ? '—' : `${Math.floor(r.cover)} d`}</td>
      <td class="mono num"><b class="gold">${r.suggest}</b></td>
      <td class="mono num hide-s">${brl(r.costTotal)}</td>
    </tr>`).join('')}</tbody>
    <tfoot><tr><td colspan="5">Total estimado</td><td class="mono num">${brl(total)}</td></tr></tfoot></table>
    <div class="cta" style="margin-top:14px"><button class="btn" data-a="copybuy">Copiar lista para o fornecedor</button></div>`;
}

function newHTML() {
  return `
    <div class="dhead"><h3>Novo produto</h3><button class="lnk" data-a="sel" data-id="">Fechar</button></div>
    <form class="dform" data-f="novo">
      <label class="field"><span>Nome</span><input class="inp" name="name" required placeholder="Ex.: Cartucho Corrida Neon 2"></label>
      <div class="row2">
        <label class="field"><span>Categoria</span><select class="inp" name="cat">${CATS.map((c) => `<option>${c}</option>`).join('')}</select></label>
        <label class="field"><span>Código (opcional)</span><input class="inp mono" name="code" inputmode="numeric" placeholder="automático"></label>
      </div>
      <div class="row2">
        <label class="field"><span>Custo (R$)</span><input class="inp mono" name="cost" inputmode="decimal" placeholder="0,00"></label>
        <label class="field"><span>Preço (R$)</span><input class="inp mono" name="price" inputmode="decimal" required placeholder="0,00"></label>
      </div>
      <div class="row2">
        <label class="field"><span>Quantidade inicial</span><input class="inp mono" name="qty" type="number" min="0" value="0"></label>
        <label class="field"><span>Estoque mínimo</span><input class="inp mono" name="min" type="number" min="0" value="2"></label>
      </div>
      <button class="btn g">Cadastrar produto</button>
    </form>`;
}

function detailHTML(S, p) {
  const st = status(S, p);
  const a = available(S, p);
  const r = reserved(S, p.id);
  const sold = soldSince(S, Date.now(), 30).get(p.id) || 0;
  const perDay = sold / 30;
  const moves = S.moves.filter((m) => m.pid === p.id).slice(-12).reverse();
  return `
    <div class="dhead"><div><span class="mono gold">#${esc(p.code)}</span> <span class="pill ${st}">${ST[st]}</span><h3>${esc(p.name)}</h3><p class="lbl">${esc(p.cat)} · margem ${pct((p.price - p.cost) / p.price)}</p></div></div>
    <div class="mini">
      <div><b>${a}</b><span>disponível</span></div>
      <div><b>${r}</b><span>separado na live</span></div>
      <div><b>${sold}</b><span>vendidos em 30 dias</span></div>
      <div><b>${perDay > 0 ? `${Math.floor(Math.max(0, a) / perDay)} d` : '—'}</b><span>dura no ritmo atual</span></div>
    </div>
    <details class="acc" open><summary>Entrada de mercadoria</summary>
      <form class="dform" data-f="entrada" data-id="${p.id}">
        <div class="row2">
          <label class="field"><span>Quantidade</span><input class="inp mono" name="qty" type="number" min="1" required value="${Math.max(1, p.min * 2 - Math.max(0, a))}"></label>
          <label class="field"><span>Custo unitário (R$)</span><input class="inp mono" name="cost" inputmode="decimal" value="${moneyInput(p.cost)}"></label>
        </div>
        <label class="field"><span>Fornecedor ou nota</span><input class="inp" name="note" placeholder="Ex.: Distribuidora Pixel, NF 1234"></label>
        <button class="btn g">Registrar entrada</button>
      </form>
    </details>
    <details class="acc"><summary>Ajuste de inventário</summary>
      <form class="dform" data-f="ajuste" data-id="${p.id}">
        <div class="row2">
          <label class="field"><span>Saldo contado</span><input class="inp mono" name="qty" type="number" min="0" required value="${p.qty}"></label>
          <label class="field"><span>Motivo</span><select class="inp" name="reason"><option value="contagem">Contagem</option><option value="perda">Perda</option><option value="avaria">Avaria</option></select></label>
        </div>
        <button class="btn">Salvar ajuste</button>
      </form>
    </details>
    <details class="acc"><summary>Preço e mínimo</summary>
      <form class="dform" data-f="preco" data-id="${p.id}">
        <div class="row2">
          <label class="field"><span>Preço (R$)</span><input class="inp mono" name="price" inputmode="decimal" required value="${moneyInput(p.price)}"></label>
          <label class="field"><span>Estoque mínimo</span><input class="inp mono" name="min" type="number" min="0" required value="${p.min}"></label>
        </div>
        <button class="btn">Salvar</button>
      </form>
    </details>
    <h4 class="sub">Histórico</h4>
    <ol class="moves">${moves.map((m) => `<li><span class="mk ${m.kind}">${KIND[m.kind] || m.kind}</span><span class="mw">${when(m.t)}${m.ref ? ` · venda #${m.ref}` : ''}${m.note ? ` · ${esc(m.note)}` : ''}</span><b class="mono ${m.qty > 0 ? 'pos' : 'neg'}">${m.qty > 0 ? '+' : ''}${m.qty}</b></li>`).join('') || '<li class="empty">Sem movimentos.</li>'}</ol>`;
}

function render(el, ctx) {
  const S = ctx.S;
  if (S.ui.sel == null || (S.ui.sel !== 'new' && !product(S, S.ui.sel))) {
    S.ui.sel = (S.products.find((p) => status(S, p) !== 'ok') || S.products[0])?.id ?? null;
  }
  const v = stockValue(S.products);
  const low = S.products.filter((p) => status(S, p) === 'low').length;
  const zero = S.products.filter((p) => status(S, p) === 'zero').length;
  const f = S.ui.filter;
  const sel = S.ui.sel === 'new' ? null : product(S, S.ui.sel);
  el.innerHTML = `
    <div class="stats">
      <div class="stat"><b>${brl(v.cost)}</b><span>em estoque a preço de custo</span></div>
      <div class="stat"><b>${brl(v.retail)}</b><span>a preço de venda · ${plural(v.units, 'peça', 'peças')}</span></div>
      <div class="stat ${low ? 'w' : ''}"><b>${low}</b><span>no mínimo</span></div>
      <div class="stat ${zero ? 'r' : ''}"><b>${zero}</b><span>zerados</span></div>
    </div>
    <div class="stock">
      <div class="list">
        <div class="toolbar">
          <div class="seg">${[['todos', 'Todos'], ['alerta', 'Em alerta'], ['compras', 'Lista de compras']].map(([k, l]) => `<button data-a="filter" data-v="${k}" aria-pressed="${f === k}">${l}</button>`).join('')}</div>
          ${f !== 'compras' ? `<input class="inp" type="search" data-i="sq" value="${esc(S.ui.stockQ)}" placeholder="Buscar nome, código ou categoria" aria-label="Buscar no estoque">` : ''}
          <button class="btn sm g" data-a="sel" data-id="new">+ Novo produto</button>
        </div>
        <div class="tblwrap">${f === 'compras' ? buyHTML(S) : `
          <table class="tbl"><thead><tr><th>Cód.</th><th>Produto</th><th class="num hide-s">Custo</th><th class="num">Preço</th><th class="num hide-s">Margem</th><th class="num">Disponível</th><th>Situação</th></tr></thead>
          <tbody id="es-body">${tableHTML(S)}</tbody></table>`}</div>
      </div>
      <aside class="detail" aria-label="Produto selecionado">${S.ui.sel === 'new' ? newHTML() : sel ? detailHTML(S, sel) : '<p class="empty">Selecione um produto.</p>'}</aside>
    </div>`;
}

const num = (v) => (v === '' || v == null ? null : Number(v));

export default {
  render,
  actions: {
    sel: (b, ctx) => {
      const id = b.dataset.id;
      ctx.S.ui.sel = id === 'new' ? 'new' : id ? +id : null;
      ctx.commit();
      if (matchMedia('(max-width: 900px)').matches) document.querySelector('#v-estoque .detail')?.scrollIntoView({ behavior: 'smooth' });
    },
    filter: (b, ctx) => { ctx.S.ui.filter = b.dataset.v; ctx.commit(); },
    copybuy: async (b, ctx) => {
      const S = ctx.S;
      const text = ['Pedido de compra', ...reorder(S).map((r) => `${r.suggest}x ${r.p.name} (cód. ${r.p.code})`)].join('\n');
      try { await navigator.clipboard.writeText(text); ctx.toast('Lista copiada. É só colar no WhatsApp do fornecedor.', 'ok'); }
      catch { ctx.toast('Não deu para copiar neste navegador.', 'w'); }
    },
  },
  forms: {
    entrada: (f, ctx) => {
      const S = ctx.S;
      const p = receive(S, +f.dataset.id, num(f.qty.value), parseMoney(f.cost.value), f.note.value.trim());
      ctx.commit();
      ctx.toast(`Entrada registrada: ${p.name} agora tem ${p.qty}.`, 'ok');
    },
    ajuste: (f, ctx) => {
      const S = ctx.S;
      const d = adjust(S, +f.dataset.id, num(f.qty.value), f.reason.value);
      ctx.commit();
      ctx.toast(d == null ? 'O saldo já era esse. Nada mudou.' : `Ajuste de ${d > 0 ? '+' : ''}${d} registrado.`, d == null ? '' : 'ok');
    },
    preco: (f, ctx) => {
      const S = ctx.S;
      const p = product(S, +f.dataset.id);
      const price = parseMoney(f.price.value);
      if (!(price > 0)) throw new Error('Informe um preço válido.');
      p.price = price;
      p.min = Math.max(0, Math.round(num(f.min.value) || 0));
      ctx.commit();
      ctx.toast('Preço e mínimo atualizados.', 'ok');
    },
    novo: (f, ctx) => {
      const S = ctx.S;
      const p = addProduct(S, {
        name: f.name.value, cat: f.cat.value, code: f.code.value.trim() || null,
        cost: parseMoney(f.cost.value) || 0, price: parseMoney(f.price.value), qty: num(f.qty.value) || 0, min: num(f.min.value) ?? 2,
      });
      S.ui.sel = p.id;
      S.ui.filter = 'todos';
      ctx.commit();
      ctx.toast(`${p.name} cadastrado com o código ${p.code}.`, 'ok');
    },
  },
  input: (t, ctx) => {
    if (t.dataset.i !== 'sq') return;
    ctx.S.ui.stockQ = t.value;
    document.getElementById('es-body').innerHTML = tableHTML(ctx.S);
    ctx.save();
  },
};
