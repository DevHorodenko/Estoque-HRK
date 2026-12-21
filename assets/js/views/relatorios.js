/**
 * Relatórios: faturamento, lucro bruto, ticket médio, gráfico por dia
 * (ou por hora, no período "hoje"), mais vendidos, canais, formas de
 * pagamento, produtos parados, últimas vendas e exportação em CSV.
 */
import { LABELS } from '../data.js';
import { period, inRange, summary, byDay, byHour, topProducts, breakdown, stale, toCSV } from '../core/reports.js';
import { cancelSale } from '../core/stock.js';
import { esc, brl, brlShort, pct, ddmm, when, plural } from '../util.js';

const PERIODS = [['hoje', 'Hoje'], ['7d', '7 dias'], ['30d', '30 dias']];
const SHADES = ['#F2C14E', '#f3efe6', '#8a8378', '#4d4943'];

/** Gráfico de barras em SVG (sem biblioteca). pts: [{ label, value, tip }] */
function bars(pts, { h = 260, every = 1 } = {}) {
  const W = 1100, top = 14, bottom = 28, left = 70;
  const max = Math.max(...pts.map((p) => p.value), 1);
  const nice = 10 ** Math.floor(Math.log10(max));
  const ymax = Math.ceil(max / nice) * nice;
  const ih = h - top - bottom;
  const bw = (W - left) / pts.length;
  const grid = [0, 0.5, 1].map((k) => {
    const y = top + ih - ih * k;
    return `<line x1="${left}" x2="${W}" y1="${y}" y2="${y}" class="gl"/><text x="${left - 8}" y="${y + 4}" text-anchor="end" class="ax">${brlShort(ymax * k)}</text>`;
  }).join('');
  const rects = pts.map((p, i) => {
    const bh = Math.max(p.value ? 2 : 0, (p.value / ymax) * ih);
    const x = left + i * bw + bw * 0.18;
    return `<g><rect x="${x}" y="${top + ih - bh}" width="${bw * 0.64}" height="${bh}" rx="3" class="bar" style="animation-delay:${i * 14}ms"><title>${esc(p.tip)}</title></rect>
      ${i % every === 0 || i === pts.length - 1 ? `<text x="${x + bw * 0.32}" y="${h - 8}" text-anchor="middle" class="ax">${esc(p.label)}</text>` : ''}</g>`;
  }).join('');
  return `<svg viewBox="0 0 ${W} ${h}" class="chartsvg" role="img" aria-label="Faturamento no período">${grid}${rects}</svg>`;
}

function stack(rows, total) {
  if (!rows.length) return '<p class="empty">Sem vendas no período.</p>';
  return `<div class="stack" aria-hidden="true">${rows.map((r, i) => `<i style="flex:${r.revenue};background:${SHADES[i % SHADES.length]}"></i>`).join('')}</div>
    <ul class="legend">${rows.map((r, i) => `<li><i style="background:${SHADES[i % SHADES.length]}"></i><span>${LABELS[r.key] || r.key}</span><b class="mono">${pct(r.revenue / total)}</b><small class="mono">${brl(r.revenue)} · ${plural(r.count, 'venda', 'vendas')}</small></li>`).join('')}</ul>`;
}

function render(el, ctx) {
  const S = ctx.S;
  const key = S.ui.period;
  const now = Date.now();
  const rg = period(key, now);
  const sales = inRange(S.sales, rg);
  const s = summary(sales);

  const pts = key === 'hoje'
    ? byHour(sales).slice(9, 23).map((d) => ({ label: `${d.h}h`, value: d.revenue, tip: `${d.h}h: ${brl(d.revenue)} em ${plural(d.count, 'venda', 'vendas')}` }))
    : byDay(sales, rg).map((d) => ({ label: ddmm(d.t), value: d.revenue, tip: `${ddmm(d.t)}: ${brl(d.revenue)} em ${plural(d.count, 'venda', 'vendas')}` }));

  const top = topProducts(sales, 5);
  const tmax = Math.max(...top.map((t) => t.revenue), 1);
  const st = stale(S, now, 30).slice(0, 5);
  const recent = [...S.sales].sort((a, b) => b.t - a.t).slice(0, 8);

  el.innerHTML = `
    <div class="rbar">
      <div class="seg">${PERIODS.map(([k, l]) => `<button data-a="period" data-v="${k}" aria-pressed="${key === k}">${l}</button>`).join('')}</div>
      <button class="btn sm" data-a="csv">Exportar vendas (CSV)</button>
    </div>
    <div class="stats">
      <div class="stat"><b>${brl(s.revenue)}</b><span>faturamento</span></div>
      <div class="stat g"><b>${brl(s.profit)}</b><span>lucro bruto · margem ${pct(s.margin)}</span></div>
      <div class="stat"><b>${s.count}</b><span>vendas · ticket médio ${brl(s.ticket)}</span></div>
      <div class="stat"><b>${s.units}</b><span>peças vendidas</span></div>
    </div>
    <div class="rgrid">
      <section class="card wide2"><h3>Faturamento ${key === 'hoje' ? 'por hora' : 'por dia'}</h3>
        ${sales.length ? bars(pts, { every: key === '30d' ? 5 : key === 'hoje' ? 2 : 1 }) : '<p class="empty">Nenhuma venda hoje ainda. Faça uma venda no caixa ou veja 7 dias.</p>'}
      </section>
      <section class="card"><h3>Mais vendidos</h3>
        ${top.length ? `<ol class="hbars">${top.map((t) => `<li><div class="hb-l"><span>${esc(t.name)}</span><b class="mono">${brl(t.revenue)}</b></div><div class="hb"><i style="width:${(t.revenue / tmax) * 100}%"></i></div><small>${plural(t.qty, 'peça', 'peças')} · lucro ${brl(t.profit)}</small></li>`).join('')}</ol>` : '<p class="empty">Sem vendas no período.</p>'}
      </section>
      <section class="card"><h3>Canais de venda</h3>${stack(breakdown(sales, 'ch'), s.revenue)}
        <h3 style="margin-top:22px">Formas de pagamento</h3>${stack(breakdown(sales, 'pay'), s.revenue)}
      </section>
      <section class="card"><h3>Dinheiro parado</h3><p class="lbl">Com estoque e nenhuma venda em 30 dias.</p>
        ${st.length ? `<ul class="plain">${st.map((r) => `<li><span>${esc(r.p.name)} <small class="mono">${r.p.qty} un.</small></span><b class="mono">${brl(r.tied)}</b></li>`).join('')}</ul>` : '<p class="empty">Nada parado. Tudo girou no último mês.</p>'}
      </section>
      <section class="card wide2"><h3>Últimas vendas</h3>
        <ul class="recent">${recent.map((r) => `<li class="${r.canceled ? 'cx' : ''}">
          <span class="mono">#${r.id}</span>
          <span class="rw">${when(r.t)} · ${LABELS[r.ch]}${r.cust ? ` · ${esc(r.cust)}` : ''}<small>${esc(r.items.map((it) => `${it.qty}× ${it.name}`).join(', '))}</small></span>
          <span class="mono">${LABELS[r.pay]}</span>
          <b class="mono">${brl(r.total)}</b>
          ${r.canceled ? '<span class="pill zero">cancelada</span>' : `<button class="lnk" data-a="cancel" data-id="${r.id}">Cancelar</button>`}
        </li>`).join('')}</ul>
      </section>
    </div>`;
}

export default {
  render,
  actions: {
    period: (b, ctx) => { ctx.S.ui.period = b.dataset.v; ctx.commit(); },
    cancel: (b, ctx) => {
      const sale = cancelSale(ctx.S, +b.dataset.id);
      ctx.commit();
      ctx.toast(`Venda #${sale.id} cancelada. ${plural(sale.items.reduce((a, it) => a + it.qty, 0), 'peça voltou', 'peças voltaram')} para o estoque.`);
    },
    csv: async (b, ctx) => {
      const csv = toCSV(ctx.S.sales, LABELS);
      // Dentro de um iframe com sandbox (ex.: prévia embutida) o download é bloqueado: copia.
      if (window.self !== window.top) {
        try { await navigator.clipboard.writeText(csv); ctx.toast('Vendas copiadas em CSV. É só colar no Excel.', 'ok'); }
        catch { ctx.toast('Abra a demo em tela cheia para baixar o CSV.', 'w'); }
        return;
      }
      const url = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }));
      const a = Object.assign(document.createElement('a'), { href: url, download: `vendas-${new Date().toISOString().slice(0, 10)}.csv` });
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      ctx.toast('CSV gerado. Abre direto no Excel.', 'ok');
    },
  },
};
