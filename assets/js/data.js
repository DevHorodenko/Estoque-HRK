/**
 * Catálogo da loja de exemplo (fictícia): games retrô e colecionáveis.
 * Preços em centavos. `qty` é o saldo de hoje; `pop` é o peso de cada
 * produto na geração das vendas de exemplo dos últimos 30 dias.
 */
export const STORE = 'Fase Extra Games';

export const CATS = ['Consoles', 'Jogos', 'Acessórios', 'Colecionáveis'];

export const LABELS = {
  pix: 'Pix', credito: 'Crédito', debito: 'Débito', dinheiro: 'Dinheiro',
  loja: 'Balcão', live: 'Live', whats: 'WhatsApp',
};
export const PAYS = ['pix', 'credito', 'debito', 'dinheiro'];
export const CHANNELS = ['loja', 'live', 'whats'];

export const CATALOG = [
  { code: '1', name: 'Console retrô 16-bit + 2 controles', cat: 'Consoles', cost: 32000, price: 54990, qty: 4, min: 2, pop: 3 },
  { code: '2', name: 'Portátil retrô 400 jogos', cat: 'Consoles', cost: 9000, price: 15990, qty: 6, min: 3, pop: 6 },
  { code: '3', name: 'Mini fliperama de mesa', cat: 'Consoles', cost: 21000, price: 37990, qty: 1, min: 1, pop: 2 },
  { code: '4', name: 'Console 8-bit clássico', cat: 'Consoles', cost: 15000, price: 27990, qty: 3, min: 1, pop: 0 },
  { code: '5', name: 'Cartucho Corrida Neon', cat: 'Jogos', cost: 4500, price: 11990, qty: 7, min: 3, pop: 5 },
  { code: '6', name: 'Cartucho Dragão de Cristal (RPG)', cat: 'Jogos', cost: 6500, price: 15990, qty: 2, min: 2, pop: 4 },
  { code: '7', name: 'Cartucho Arena de Luta', cat: 'Jogos', cost: 5000, price: 12990, qty: 9, min: 3, pop: 5 },
  { code: '8', name: 'Cartucho Futebol 98', cat: 'Jogos', cost: 4000, price: 9990, qty: 11, min: 4, pop: 7 },
  { code: '9', name: 'Cartucho Pinguim Saltador', cat: 'Jogos', cost: 3500, price: 8990, qty: 0, min: 2, pop: 3 },
  { code: '10', name: 'Coletânea 30 em 1', cat: 'Jogos', cost: 5500, price: 13990, qty: 5, min: 2, pop: 2 },
  { code: '11', name: 'Controle sem fio Pro', cat: 'Acessórios', cost: 14000, price: 24990, qty: 5, min: 3, pop: 4 },
  { code: '12', name: 'Controle com fio USB', cat: 'Acessórios', cost: 2800, price: 6990, qty: 14, min: 6, pop: 9 },
  { code: '13', name: 'Fonte bivolt universal', cat: 'Acessórios', cost: 1900, price: 4990, qty: 3, min: 4, pop: 5 },
  { code: '14', name: 'Cabo HDMI 2 m', cat: 'Acessórios', cost: 1200, price: 3990, qty: 18, min: 6, pop: 6 },
  { code: '15', name: 'Adaptador AV para HDMI', cat: 'Acessórios', cost: 2200, price: 5990, qty: 8, min: 3, pop: 4 },
  { code: '16', name: 'Case rígido para portátil', cat: 'Acessórios', cost: 1500, price: 4490, qty: 12, min: 4, pop: 3 },
  { code: '17', name: 'Cartão de memória 64 GB', cat: 'Acessórios', cost: 2600, price: 6490, qty: 2, min: 3, pop: 4 },
  { code: '18', name: 'Caneca 8-bit', cat: 'Colecionáveis', cost: 1800, price: 4990, qty: 10, min: 4, pop: 5 },
  { code: '19', name: 'Camiseta Game Over', cat: 'Colecionáveis', cost: 3200, price: 7990, qty: 16, min: 5, pop: 4 },
  { code: '20', name: 'Luminária pixel coração', cat: 'Colecionáveis', cost: 4200, price: 10990, qty: 4, min: 2, pop: 3 },
  { code: '21', name: 'Pôster arcade 60×90', cat: 'Colecionáveis', cost: 900, price: 3490, qty: 22, min: 5, pop: 2 },
  { code: '22', name: 'Chaveiro cartucho', cat: 'Colecionáveis', cost: 400, price: 1990, qty: 35, min: 10, pop: 6 },
  { code: '23', name: 'Boneco vinil cavaleiro pixel', cat: 'Colecionáveis', cost: 6000, price: 14990, qty: 6, min: 2, pop: 0 },
  { code: '24', name: 'Mousepad gigante fase 1', cat: 'Colecionáveis', cost: 2500, price: 6990, qty: 7, min: 2, pop: 0 },
];

/** Comentários de exemplo para o simulador da live. */
export const SAMPLE_CHAT = [
  '@marina.play: boa noite!!',
  '@rafa_retro: meu 7',
  '@ju.collector: quanto custa o 20?',
  '@rafa_retro: quero o 14 também',
  '@leo_8bit: meu 6',
  '@pedro.games: meu 6',
  '@ju.collector: meu 20',
  '@ana_fase1: quero 2 do 22',
  '@pedro.games: meu 12 x2',
  '@biazinha: meu 3',
  '@caio.arcade: meu 3 tbm',
  '@marina.play: meu 99',
];
