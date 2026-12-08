# Roteiro do vídeo — Virtual Store Manager

**Duração alvo:** 5 a 7 minutos  
**Formato:** gravação de tela com narração, mostrando o terminal e o `psql`  
**Objetivo:** demonstrar a aplicação funcionando e explicar as decisões técnicas com segurança.

Este arquivo é a sua “cola” durante a gravação. A ideia não é ler tudo, mas consultar a ordem e as frases-chave.

---

## 1. Antes de gravar (checklist)

- [ ] PostgreSQL em execução (`pg_isready`).
- [ ] `.env` configurado.
- [ ] `npm install` executado.
- [ ] `npm run db:setup` executado para começar com o banco limpo.
- [ ] `npm run dev` testado uma vez antes da gravação.
- [ ] Terminal com fonte aumentada (16–18) e tema com bom contraste.
- [ ] Fechar abas pessoais, notificações e janelas desnecessárias.
- [ ] Deixar dois terminais abertos:
  - terminal 1: execução da aplicação (`npm run dev`);
  - terminal 2: `psql` para mostrar o banco.
- [ ] Deixar este roteiro aberto em outro monitor ou janela.

> Se estiver usando o cluster local da porta 5433, inicie antes:
>
> ```bash
> /usr/lib/postgresql/16/bin/pg_ctl \
>   -D ~/.local/share/virtual-store-manager/pgdata \
>   -l ~/.local/share/virtual-store-manager/postgres.log \
>   -o "-p 5433 -k /tmp" start
> ```
>
> No vídeo, explique: “O `.env` é a única coisa que muda entre ambientes. Aqui estou usando a porta 5433 do meu cluster local; em outro computador basta apontar para 5432.”

---

## 2. Roteiro cronometrado

### 0:00 — Abertura (30 s)

Fale:

> “Olá, meu nome é Heitor Augusto. Este é o projeto final do Módulo 01: o **Virtual Store Manager**, uma aplicação de loja virtual executada pelo terminal com Node.js, TypeScript e PostgreSQL. O sistema gerencia clientes, produtos, estoque, pedidos, pagamentos e relatórios. Tudo é executado pelo arquivo `main.ts`, sem menu interativo, seguindo o roteiro de demonstração pedido no enunciado.”

Mostre rapidamente o terminal e o repositório aberto.

---

### 0:30 — Estrutura do projeto (40 s)

Mostre a árvore de arquivos:

```bash
find src database scripts docs -maxdepth 2 -type f | sort
```

Fale:

> “O código está dividido por responsabilidade. O `main.ts` só conecta, chama o roteiro e encerra a conexão. O roteiro em si fica em `src/demo/`, uma seção por arquivo. O `database.ts` centraliza a conexão e as transações. Cada domínio tem seu arquivo: `clients.ts`, `products.ts`, `inventory.ts`, `orders.ts`, `payment.ts` e `reports.ts`. O `types.ts` concentra classes, interfaces, enums e tipos. As validações reutilizáveis ficam em `validation.ts` e os erros de negócio em `errors.ts`.”

Destaque:

- `database/schema.sql`: estrutura do banco;
- `scripts/setup-database.js`: cria o banco e executa o schema;
- `docs/ROTEIRO_VIDEO.md`: este roteiro;
- `README.md`: instalação e execução.

Decisão para explicar:

> “Preferi separar repositórios e serviços em vez de colocar SQL e regra de negócio no `main.ts`. Isso reduz acoplamento, facilita teste e deixa cada arquivo com uma responsabilidade clara.”

---

### 1:10 — Banco de dados pelo terminal (60 s)

No segundo terminal:

```bash
psql -h localhost -p 5433 -U eito -d virtual_store_manager
```

> Ajuste porta/usuário conforme o seu `.env`. Se estiver usando o PostgreSQL do sistema, provavelmente será `-p 5432 -U virtual_store`.

Dentro do `psql`:

```text
\dt
\d+ clients
\d+ products
\d+ inventory
\d+ orders
\d+ order_items
\d+ payments
\d+ inventory_movements
```

Fale:

> “Estou usando o `psql` no terminal, sem DBeaver. Ele mostra a mesma estrutura que qualquer ferramenta gráfica mostraria: chaves primárias, chaves estrangeiras, constraints, índices e relacionamentos.”

Mostre uma consulta simples:

```sql
SELECT id, name, category, price FROM products ORDER BY id;
SELECT * FROM inventory ORDER BY product_id;
```

Decisões para explicar:

- **Por que PostgreSQL?** “É o banco definido no enunciado, é relacional, gratuito e tem recursos fortes de integridade, como `CHECK`, `UNIQUE`, chaves estrangeiras e transações.”
- **Por que `inventory` separada de `products`?** “O produto é o catálogo; o estoque é uma informação operacional que muda com frequência. Separar deixa a responsabilidade clara e permite histórico de movimentações.”
- **Por que `order_items` guarda `unit_price`?** “Para preservar o preço do momento da compra. Se o produto mudar de preço depois, o pedido antigo continua correto.”
- **Por que `NUMERIC`?** “Valores monetários não devem usar ponto flutuante. `NUMERIC(10,2)` evita imprecisão.”
- **Por que `UNIQUE` em `payments.order_id`?** “Garante no próprio banco que cada pedido tenha no máximo um pagamento.”
- **Por que `CHECK` no estoque?** “Além da validação no código, o banco impede quantidade negativa. É uma segunda camada de proteção.”

---

### 2:10 — Execução da aplicação (30 s)

No primeiro terminal:

```bash
npm run db:setup
npm run dev
```

Fale:

> “O `db:setup` cria o banco se necessário e executa o `schema.sql`. O `npm run dev` executa o `main.ts` com `tsx`. A aplicação conecta usando o pool do `pg` e as credenciais do `.env`.”

Mostre a linha:

```text
[OK] Conectado ao PostgreSQL ... | banco: virtual_store_manager | usuário: ...
```

Explique:

> “A conexão fica centralizada em `database.ts`. Eu uso `Pool` em vez de um cliente único porque o pool reaproveita conexões e é o padrão para aplicações Node com PostgreSQL.”

---

### 2:40 — Clientes, produtos e estoque (40 s)

Mostre a saída das seções 1, 2 e 3.

Fale:

> “O roteiro cria clientes, consulta por ID, atualiza, remove um cliente temporário e testa e-mail duplicado. Depois faz o mesmo com produtos. Todo produto nasce com estoque zero; a entrada é registrada separadamente pelo `inventory.ts`, que grava também o histórico em `inventory_movements`.”

Destaque:

- entrada de estoque;
- saída manual por avaria;
- tentativa de saída maior que o estoque, tratada com erro;
- consulta de estoque e listagem de movimentações.

Frase importante:

> “A baixa de estoque usa `UPDATE ... WHERE quantity >= $2`. Se a quantidade não estiver disponível, nenhuma linha é atualizada e o serviço lança um erro de validação. Isso evita estoque negativo mesmo com concorrência.”

---

### 3:30 — Pedidos, baixa e cancelamento (60 s)

Mostre a seção 4:

1. pedido da Ana com Notebook + 2 Mouses;
2. estoque caindo;
3. pedido do Bruno com 2 Notebooks;
4. cancelamento do pedido do Bruno;
5. estoque voltando;
6. pedido pendente da Carla;
7. pedido do Bruno que será pago no cartão;
8. listagem de pedidos com cliente, itens, status, total e data;
9. erro de estoque insuficiente e prova do rollback;
10. erros de cliente inexistente, produto inexistente, cancelamento repetido e remoção de produto com pedidos.

Fale:

> “A criação do pedido inteira roda em uma transação. Primeiro valido o cliente, depois bloqueio as linhas de estoque com `SELECT ... FOR UPDATE`, valido a quantidade, gravo o pedido, gravo os itens com o preço atual e só então baixo o estoque. Se qualquer etapa falhar, o `ROLLBACK` desfaz tudo. Por isso o estoque do Notebook continua 4 depois da tentativa de comprar 100.”

> “No cancelamento, o pedido é bloqueado com `FOR UPDATE`, os itens são devolvidos ao estoque com movimentação do tipo `CANCEL` e o status vira `CANCELED`. Se houver pagamento aprovado, ele é marcado como `REFUNDED`.”

Decisões para explicar:

- **Por que transação?** “Pedido e estoque precisam ser atômicos. Não pode existir pedido gravado sem baixa de estoque, nem baixa sem pedido.”
- **Por que `FOR UPDATE`?** “Para evitar que duas compras simultâneas leiam o mesmo estoque e vendam a mesma unidade.”
- **Por que status no pedido?** “Separa o ciclo de vida: pendente, pago e cancelado. Isso permite relatórios e regras de pagamento/cancelamento.”
- **Por que não apagar o pedido ao cancelar?** “Histórico e auditoria. O status registra o que aconteceu.”

---

### 4:20 — Pagamentos e erros (50 s)

Mostre a seção 5:

- pagamento do pedido da Ana via Pix;
- status do pedido virando “Pago”;
- pagamento do pedido do Bruno via cartão;
- erro de pagamento duplicado;
- erro de valor diferente do total;
- erro de pagamento de pedido cancelado.

Fale:

> “O pagamento só é aceito se o pedido existir, não estiver cancelado, ainda não tiver pagamento e o valor for exatamente o total. O `UNIQUE` em `payments.order_id` e o status do pedido reforçam essa regra. O registro do pagamento e a mudança do pedido para `PAID` acontecem na mesma transação.”

Mostre pelo menos três erros tratados no vídeo (o roteiro já tem vários):

1. estoque insuficiente;
2. pagamento duplicado;
3. pagamento com valor diferente;
4. cliente/produto inexistente;
5. cancelamento repetido.

Frase importante:

> “O `main.ts` usa um helper `expectError` para demonstrar os erros esperados. Eles aparecem com `[ERRO ESPERADO]` e a execução continua. Isso atende ao requisito de tratar falhas sem derrubar a aplicação.”

---

### 5:10 — Relatórios (40 s)

Mostre a seção 6:

- produtos com estoque;
- produtos sem estoque;
- total de pedidos e valor gasto por cliente;
- top 5 produtos vendidos;
- pedidos pendentes de pagamento;
- resumo de vendas;
- pedidos por status.

Fale:

> “Os relatórios usam consultas relacionais com `INNER JOIN`, `LEFT JOIN`, `GROUP BY`, `ORDER BY`, `LIMIT`, `COUNT`, `SUM` e `AVG`. O relatório de produtos vendidos considera apenas pedidos pagos; o de clientes mostra a quantidade de pedidos não cancelados e o total efetivamente pago. O de pendências usa `LEFT JOIN` com pagamentos para encontrar pedidos sem pagamento aprovado.”

---

### 5:50 — Fechamento (20 s)

Fale:

> “Com isso, o projeto atende aos requisitos de CRUD, estoque, pedidos, pagamentos, relatórios, transações, tratamento de erros, TypeScript, modularização e PostgreSQL. O README explica instalação, configuração do banco, execução e estrutura. O histórico no GitHub foi organizado em branches por funcionalidade e commits semânticos. Obrigado!”

---

## 3. Decisões técnicas — resumo para consulta rápida

| Decisão | Justificativa | Onde mostrar |
| --- | --- | --- |
| Node.js + TypeScript | Tipagem estática, segurança e organização | `src/*.ts` |
| `pg` sem ORM | SQL explícito, conforme o enunciado; controle das consultas | `database.ts`, repositórios |
| `Pool` de conexões | Reaproveitamento e concorrência | `database.ts` |
| `.env` + `dotenv` | Credenciais fora do código-fonte | `.env.example` |
| SQL em arquivo separado | Estrutura versionada e reproduzível | `database/schema.sql` |
| `scripts/setup-database.js` | Facilita criar banco + schema com um comando | `npm run db:setup` |
| Tabela `inventory` separada | Estoque é operacional e muda com frequência | `schema.sql`, `inventory.ts` |
| `inventory_movements` | Histórico/auditoria de entradas, saídas e devoluções | `inventory.ts` |
| `order_items.unit_price` | Preserva o preço histórico da compra | `orders.ts` |
| Transações | Pedido + estoque + pagamento precisam ser atômicos | `database.withTransaction` |
| `SELECT ... FOR UPDATE` | Evita venda concorrente acima do estoque | `orders.ts` |
| `UPDATE ... WHERE quantity >= $2` | Impede estoque negativo no próprio SQL | `inventory.ts` |
| `CHECK`, `UNIQUE`, FK | Integridade no banco, além da aplicação | `schema.sql` |
| `NUMERIC` | Evita imprecisão monetária | `schema.sql` |
| Enums | Status e formas de pagamento previsíveis | `types.ts` |
| Classes + interfaces | Entidades ricas e contratos claros | `types.ts` |
| Repositórios/serviços | Separação de responsabilidade | `clients.ts`, `orders.ts` etc. |
| Erros customizados | Mensagens claras e tratamento centralizado | `errors.ts` |
| `main.ts` como roteiro | Atende ao RF21, sem menu interativo | `main.ts` |
| Código em inglês, mensagens em português | Padrão de código + clareza para o usuário | todo o projeto |
| Branches por funcionalidade | Histórico organizado e avaliável | GitHub |

---

## 4. Comandos para a gravação

### Banco

```bash
# Verificar se o PostgreSQL está no ar
pg_isready

# Criar/recriar banco e tabelas
npm run db:setup

# Entrar no psql (ajuste usuário/porta)
psql -h localhost -p 5432 -U virtual_store -d virtual_store_manager

# Dentro do psql
\dt
\d+ orders
\d+ order_items
\d+ payments
\d+ inventory
SELECT * FROM products;
SELECT * FROM inventory;
SELECT * FROM orders;
SELECT * FROM order_items;
SELECT * FROM payments;
\q
```

### Aplicação

```bash
npm install
npm run typecheck
npm run dev
npm run build
npm start
```

### Git

```bash
git branch -a
git log --oneline --graph --all
```

---

## 5. Perguntas prováveis da avaliação

**1. Por que você não usou um ORM?**  
Porque o enunciado pede consultas SQL nativas com `pg`. Usar SQL direto também deixa explícito o que está sendo executado e facilita demonstrar `JOIN`, `GROUP BY` e transações.

**2. Como você garante que o estoque não fica negativo?**  
Com três camadas: validação no serviço, `UPDATE` condicional (`WHERE quantity >= $2`) e `CHECK (quantity >= 0)` no banco. Além disso, a linha é bloqueada com `FOR UPDATE` durante o pedido.

**3. O que acontece se a baixa de um item falhar no meio do pedido?**  
A transação inteira sofre `ROLLBACK`: o pedido, os itens e qualquer baixa já feita são desfeitos. O roteiro mostra isso na tentativa de comprar 100 Notebooks.

**4. Por que o preço foi copiado para `order_items`?**  
Para preservar o valor histórico. Se o preço do produto mudar depois, o pedido antigo continua com o preço da época da compra.

**5. Por que existe uma tabela só para estoque?**  
Porque o catálogo e o estoque têm ciclos de vida diferentes. O produto tem nome, categoria e preço; o estoque tem quantidade e movimentações. Separar também facilita o controle de entradas e saídas.

**6. Como funciona o cancelamento?**  
O pedido é bloqueado com `FOR UPDATE`, verifica-se se já não está cancelado, os itens são devolvidos ao estoque com movimentação `CANCEL`, o status vira `CANCELED` e o pagamento, se aprovado, vira `REFUNDED`.

**7. Como você impede pagamento duplicado?**  
No serviço, verifico o status do pedido e a existência de pagamento. No banco, `UNIQUE (order_id)` garante a regra mesmo se algo passar pela aplicação.

**8. Por que o código está em inglês?**  
Para seguir o padrão de nomenclatura pedido no enunciado. Os nomes de domínio podem ficar em português, mas mantive `clients`, `products`, `inventory`, `orders`, `payment` e `reports` em inglês. As mensagens ao usuário ficam em português para clareza.

**9. Como você trata os erros?**  
Com classes de erro (`ValidationError`, `NotFoundError`, `ConflictError`), `try/catch` nos serviços e um helper no `main.ts` que exibe `[ERRO ESPERADO]` sem interromper o roteiro.

**10. Onde estão as consultas com `JOIN` e agregação?**  
Em `orders.ts` (pedidos + clientes + itens + produtos), `reports.ts` (relatórios com `LEFT JOIN`, `GROUP BY`, `SUM`, `COUNT`, `AVG`, `ORDER BY`, `LIMIT`) e na listagem de estoque.

**11. Por que o `schema.sql` apaga as tabelas?**  
Para permitir reproduzir a demonstração do zero. É um ambiente acadêmico de avaliação. Em produção, o correto seria usar migrations incrementais.

**12. O projeto é individual?**  
Sim, foi desenvolvido individualmente por Heitor Augusto.

---

## 6. Mapa rápido dos requisitos para o vídeo

| Requisito | Onde aparece |
| --- | --- |
| RF01 — Node + TypeScript | `package.json`, `tsconfig.json`, execução com `npm run dev` |
| RF02 — Conexão PostgreSQL | `database.ts`, `.env` |
| RF03 — Banco de dados | `database/schema.sql`, `psql \dt` |
| RF04 — Arquivos por responsabilidade | árvore do projeto |
| RF05 — Classes e interfaces | `src/types.ts` |
| RF06 — Clientes | seção 1 do `main.ts` |
| RF07 — Produtos | seção 2 |
| RF08 — Estoque | seção 3 |
| RF09 — Pedidos | seção 4 |
| RF10 — Cancelamento | seção 4 |
| RF11 — Pagamentos | seção 5 |
| RF12 — Consulta de pedidos | seção 4 |
| RF13 — Operações inválidas | `[ERRO ESPERADO]` em todas as seções |
| RF14 — Programação assíncrona | `async/await` em todos os serviços |
| RF15 — Tratamento de erros | `errors.ts`, `try/catch`, helper do `main.ts` |
| RF16 — SQL | `INSERT`, `UPDATE`, `DELETE`, `SELECT` nos repositórios |
| RF17 — Consultas relacionais | `orders.ts`, `reports.ts` |
| RF18 — Relatórios | seção 6 |
| RF19 — Recursos do TypeScript | classes, interfaces, enums, generics, modificadores |
| RF20 — Boas práticas | modularização, nomes, funções curtas |
| RF21 — Demonstração | `main.ts` |
| RF22 — README | `README.md` |
| RNF01 — Executável via terminal | `npm run dev` |
| RNF02 — Organização | pastas `src`, `database`, `scripts`, `docs` |
| RNF03/04 — Padronização e qualidade | código em inglês, mensagens claras |
| RNF05 — Portabilidade | `.env` configurável |

---

## 7. Dicas de gravação

- Fale devagar e explique o “porquê”, não apenas o “o quê”.
- Não leia o código linha por linha; mostre os pontos importantes.
- Sempre mostre o terminal executando de verdade.
- Mostre o `psql` pelo menos uma vez, com `\dt` e `\d+ orders`.
- Mostre pelo menos três erros tratados.
- Se algo falhar durante a gravação, use isso a seu favor: explique que o erro foi capturado e que a aplicação continua.
- Finalize com o resumo dos requisitos atendidos.
