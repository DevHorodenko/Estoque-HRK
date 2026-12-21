/** Loja mínima para os testes, com valores em centavos. */
export function shop() {
  return {
    seq: 100,
    products: [
      { id: 1, code: '1', name: 'Console retrô', cat: 'Consoles', cost: 30000, price: 50000, qty: 3, min: 1 },
      { id: 2, code: '2', name: 'Controle USB', cat: 'Acessórios', cost: 3000, price: 7000, qty: 10, min: 4 },
      { id: 3, code: '12', name: 'Cartucho Corrida Neon', cat: 'Jogos', cost: 5000, price: 12000, qty: 1, min: 1 },
      { id: 4, code: '4', name: 'Pôster arcade', cat: 'Colecionáveis', cost: 1000, price: 4000, qty: 6, min: 2 },
    ],
    sales: [],
    moves: [],
    live: { orders: [], waitlist: [] },
  };
}

export const DAY = 86_400_000;
