# Estoque HRK · Controle de estoque e vendas

Sistema de controle de estoque e vendas para pequenas lojas, com landing page e demo funcional.

Caixa, vendas na live e estoque no mesmo lugar. Cada venda dá baixa na hora, o sistema avisa o que precisa comprar e mostra o lucro de verdade, não só o faturamento. A demo usa uma loja fictícia de games retrô e colecionáveis, com 30 dias de vendas de exemplo.

![Caixa](docs/shot-caixa.jpg)

## O que a demo faz

- **Caixa** (`#caixa`): busca por nome ou código (Enter adiciona), filtro por categoria, carrinho com quantidade, canal (balcão, live, WhatsApp), Pix, crédito, débito ou dinheiro com troco, desconto e comprovante. O carrinho nunca passa do que está disponível.
- **Live** (`#live`): simulador do chat. O cliente comenta `meu 12` e a peça fica separada para quem chegou primeiro. Os pedidos se juntam por cliente e são fechados quando o pagamento cai. Quem chega depois que acabou entra na fila de espera.
- **Estoque** (`#estoque`): saldo com alerta de mínimo, peças separadas na live, lista de compras pelo ritmo de venda, entrada de mercadoria com custo médio, ajuste de inventário (contagem, perda, avaria), cadastro e histórico de cada produto.
- **Relatórios** (`#relatorios`): faturamento, lucro bruto e margem, ticket médio, gráfico por dia (ou por hora), mais vendidos, canais, formas de pagamento, dinheiro parado, últimas vendas com cancelamento e exportação em CSV para o Excel.

![Vendas na live](docs/shot-live.jpg)
![Estoque](docs/shot-estoque.jpg)
![Lista de compras](docs/shot-compras.jpg)
![Relatórios](docs/shot-relatorios.jpg)

## Regras do núcleo

`assets/js/core/` não depende da interface e é coberto por testes:

- **Valores em centavos** (inteiros), para nunca errar troco nem total por arredondamento.
- **Venda atômica**: tudo é validado antes de mexer no estoque. Se um item não tem saldo, nada muda.
- **Disponível = saldo físico − separado na live.** O caixa não vende o que já está separado para alguém.
- **Custo médio ponderado** na entrada de mercadoria, para o lucro refletir o custo real.
- **Lista de compras**: entra o que está no mínimo ou acaba em menos de 7 dias no ritmo dos últimos 30; a sugestão cobre 3 semanas de venda mais o mínimo.
- **Leitura da live**: aceita `meu 12`, `Meu #12`, `quero o 7`, `meu 3 x2`, `quero 2 do 22`, `separa cód 9`. Perguntas como `quanto custa o 3?` e valores como `50,00 reais` não viram pedido.
- **Cancelamento** devolve as peças e some dos relatórios.

## Como rodar

O projeto usa módulos ES, então precisa de um servidor local (abrir o arquivo direto não funciona):

```bash
npx serve .          # ou: python3 -m http.server
```

O que você fizer fica salvo só no seu navegador, e "Reiniciar demo" volta ao estado inicial.

### Testes

```bash
npm test
```

Casos de venda, estoque, relatórios e leitura da live com o `node:test` nativo (Node 20+), sem dependências. Rodam no GitHub Actions a cada push e pull request.

## Estrutura

```
index.html                 landing page e casca do app
assets/css/styles.css      estilos
assets/js/core/stock.js    venda, cancelamento, entrada, ajuste, cadastro, lista de compras
assets/js/core/reports.js  resumo, por dia e hora, mais vendidos, canais, parados, CSV
assets/js/core/live.js     leitura dos comentários e separação por ordem de chegada
assets/js/data.js          catálogo da loja de exemplo
assets/js/store.js         estado, 30 dias de vendas geradas com semente (localStorage)
assets/js/app.js           abas, rotas por hash e animações
assets/js/views/           telas: caixa, live, estoque e relatórios
tests/                     testes do núcleo
```

## Versionamento

- `main`: versão publicada (GitHub Pages)
- `develop`: integração
- `feat/*`, `fix/*`: uma branch por funcionalidade, integrada com merge `--no-ff`
- Mensagens no padrão [Conventional Commits](https://www.conventionalcommits.org/pt-br/) (`feat`, `fix`, `test`, `docs`, `ci`, `chore`)

## Numa versão real

Banco de dados compartilhado entre caixa, celular da live e escritório, login por funcionário, leitura do chat direto da plataforma da live e integração com o emissor de nota fiscal que a loja já usa.

## Tecnologia

HTML, CSS e JavaScript puro, sem build e sem dependências. Fontes do Google Fonts (Archivo, Inter e IBM Plex Mono).

---

Feito por [HRK Soluções](https://instagram.com/hrksolucoes) · sistemas sob medida para pequenos negócios.
