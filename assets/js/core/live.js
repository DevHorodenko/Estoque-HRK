/**
 * Vendas na live: lê os comentários do chat e separa as peças.
 *
 * O cliente comenta "meu 12" (o código que aparece na tela da live), sem
 * digitar nome nem preço. O preço vem do cadastro e a peça fica separada
 * na hora, por ordem de chegada. Quem comenta depois que acabou entra na
 * fila de espera.
 */
import { available } from './stock.js';

// "meu 12", "Meu #12", "quero o 7", "separa 3 x2", "eu quero a 15 2x"
// "quero 2 do 7": quantidade antes do código
const MANY = /(?:^|[^\p{L}])(?:meu|minha|meus|minhas|quero|separa|reserva)\s+(\d{1,2})\s+(?:do|da|de)\s+(?:c[oó]d(?:igo)?\.?\s*)?#?(\d{1,4})(?!\d)/iu;
const ORDER = /(?:^|[^\p{L}])(?:meu|minha|quero|separa|reserva)\s+(?:(?:o|a|do|da)\s+)?(?:c[oó]d(?:igo)?\.?\s*)?#?(\d{1,4})(?:\s*(?:[x×]\s*(\d{1,2})|(\d{1,2})\s*[x×]))?(?!\d|[,.]\d|\s*(?:reais|r\$))/iu;

/**
 * Interpreta uma linha do chat. Aceita "@usuario: mensagem" ou só a
 * mensagem. Retorna { handle, text, code, qty } ou { handle, text } se
 * a linha não for um pedido.
 */
export function parseLine(line) {
  const raw = String(line || '').trim();
  if (!raw) return null;
  const m = raw.match(/^@?([\w.]{1,30})\s*[:\-–]\s*(.+)$/u);
  const handle = m ? m[1].toLowerCase() : '';
  const text = (m ? m[2] : raw).trim();
  const many = text.match(MANY);
  if (many) return { handle, text, code: String(+many[2]), qty: Math.min(10, Math.max(1, +many[1])) };
  const o = text.match(ORDER);
  if (!o) return { handle, text };
  const qty = Math.min(10, Math.max(1, +(o[2] || o[3] || 1)));
  return { handle, text, code: String(+o[1]), qty };
}

/**
 * Processa comentários em ordem e separa as peças em S.live.orders
 * (um pedido aberto por cliente). Retorna um resultado por linha:
 * status 'ok' (separado), 'espera' (acabou), 'codigo' (código não
 * existe), 'anonimo' (sem @) ou 'ignorado' (não é pedido).
 */
export function readComments(S, lines, t = Date.now()) {
  S.live = S.live || { orders: [], waitlist: [] };
  S.live.waitlist = S.live.waitlist || [];
  const out = [];
  for (const line of lines) {
    const r = parseLine(line);
    if (!r) continue;
    if (!r.code) { out.push({ ...r, status: 'ignorado' }); continue; }
    if (!r.handle) { out.push({ ...r, status: 'anonimo' }); continue; }
    const p = S.products.find((x) => x.code === r.code);
    if (!p) { out.push({ ...r, status: 'codigo' }); continue; }
    const take = Math.min(r.qty, Math.max(0, available(S, p)));
    if (take > 0) {
      let o = S.live.orders.find((x) => x.handle === r.handle);
      if (!o) {
        S.seq = (S.seq || 0) + 1;
        o = { id: S.seq, handle: r.handle, t, items: [] };
        S.live.orders.push(o);
      }
      const it = o.items.find((x) => x.pid === p.id);
      if (it) it.qty += take; else o.items.push({ pid: p.id, qty: take });
    }
    if (take < r.qty) S.live.waitlist.push({ handle: r.handle, pid: p.id, qty: r.qty - take, t });
    out.push({ ...r, pid: p.id, name: p.name, taken: take, status: take === r.qty ? 'ok' : take ? 'parcial' : 'espera' });
  }
  return out;
}

/** Cancela um pedido da live: as peças voltam a ficar disponíveis. */
export function dropOrder(S, orderId) {
  const before = S.live.orders.length;
  S.live.orders = S.live.orders.filter((o) => o.id !== orderId);
  return before !== S.live.orders.length;
}
