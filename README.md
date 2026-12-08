# Virtual Store Manager

Sistema de gerenciamento de loja virtual executado pelo terminal, desenvolvido com **Node.js**, **TypeScript** e **PostgreSQL** para o Projeto Final do Módulo 01.

O projeto substitui a versão anterior, que mantinha os dados apenas em memória, por uma aplicação com persistência real em banco de dados, consultas SQL relacionais e regras de negócio aplicadas em transações.

## Integrante

- **Heitor Augusto** — projeto individual

## Objetivo

Demonstrar, em uma aplicação de back-end executável via terminal, o gerenciamento integrado de:

- clientes;
- produtos;
- estoque;
- pedidos e itens de pedido;
- pagamentos;
- relatórios gerenciais.

A aplicação atende aos requisitos de CRUD, programação assíncrona, tratamento de erros, modelagem relacional, consultas SQL com `JOIN`, `GROUP BY`, `ORDER BY`, `LIMIT` e funções de agregação, além da divisão do código em arquivos por responsabilidade.

## Tecnologias utilizadas

| Tecnologia | Uso no projeto |
| --- | --- |
| Node.js 18+ | Execução da aplicação |
| TypeScript | Tipagem estática, classes, interfaces, enums e modificadores de acesso |
| PostgreSQL 16 | Persistência dos dados |
| `pg` | Driver de conexão e execução de SQL parametrizado |
| `dotenv` | Leitura das credenciais do arquivo `.env` |
| `tsx` | Execução do TypeScript em desenvolvimento |
| Git e GitHub | Versionamento, branches e histórico de commits |

Não há uso de ORM nem de framework web. As consultas SQL são escritas diretamente no código, conforme solicitado no enunciado.

## Funcionalidades implementadas

### Clientes (`src/clients.ts`)

- cadastrar;
- listar;
- consultar por ID;
- atualizar;
- remover;
- validação de nome, e-mail e unicidade;
- bloqueio de remoção de cliente que possui pedidos.

### Produtos (`src/products.ts`)

- cadastrar;
- listar;
- consultar por ID;
- atualizar;
- remover;
- validação de nome, categoria e preço;
- criação automática da linha de estoque com quantidade zero;
- bloqueio de remoção de produto que possui pedidos.

### Estoque (`src/inventory.ts`)

- consultar a quantidade de um produto;
- registrar entrada;
- registrar saída;
- listar produtos com a quantidade em estoque;
- histórico de movimentações (`IN`, `OUT`, `CANCEL`);
- impedir estoque negativo com validação na aplicação, atualização condicional e `CHECK` no banco.

### Pedidos (`src/orders.ts`)

- criar pedido com um ou mais itens;
- validar cliente, produtos, quantidades e estoque;
- gravar o preço unitário vigente no item do pedido;
- calcular o total;
- baixar o estoque dentro da mesma transação;
- consultar todos os pedidos, pedido por ID e pedidos por cliente;
- cancelar pedido;
- devolver os itens ao estoque no cancelamento;
- estornar o pagamento, caso o pedido já tenha sido pago.

### Pagamentos (`src/payment.ts`)

- registrar pagamento com cartão, boleto ou Pix;
- exigir valor exatamente igual ao total do pedido;
- permitir apenas um pagamento por pedido;
- impedir pagamento de pedido cancelado;
- marcar o pedido como pago;
- listar pagamentos e consultar por pedido.

### Relatórios (`src/reports.ts`)

- produtos com estoque disponível;
- produtos sem estoque;
- total de pedidos e valor gasto por cliente;
- top 5 produtos por quantidade vendida;
- pedidos pendentes de pagamento;
- resumo de vendas (pedidos pagos, receita e ticket médio);
- pedidos agrupados por status.

## Estrutura do projeto

```text
Miniprojeto_Ecommerce_Heitor_BNV5/
├── database/
│   └── schema.sql               # Criação das tabelas, constraints e índices
├── docs/
│   └── ROTEIRO_VIDEO.md         # Roteiro e decisões técnicas para a apresentação
├── scripts/
│   └── setup-database.js        # Cria o banco (se necessário) e executa o schema.sql
├── src/
│   ├── main.ts                  # Ponto de entrada: conexão + execução do roteiro
│   ├── database.ts              # Pool de conexões, query parametrizada e transações
│   ├── clients.ts               # Repositório de clientes
│   ├── products.ts              # Repositório de produtos
│   ├── inventory.ts             # Serviço de controle de estoque
│   ├── orders.ts                # Serviço de pedidos e cancelamento
│   ├── payment.ts               # Serviço de pagamentos
│   ├── reports.ts               # Consultas e relatórios gerenciais
│   ├── types.ts                 # Entidades, enums, interfaces e tipos
│   ├── validation.ts            # Validações reutilizáveis de entrada
│   ├── errors.ts                # Erros de negócio e mensagens
│   └── demo/
│       ├── index.ts             # Orquestra as seções da demonstração
│       ├── clients-demo.ts      # Demonstração de clientes
│       ├── products-demo.ts     # Demonstração de produtos
│       ├── inventory-demo.ts    # Demonstração de estoque
│       ├── orders-demo.ts       # Demonstração de pedidos e cancelamento
│       ├── payments-demo.ts     # Demonstração de pagamentos
│       ├── reports-demo.ts      # Demonstração dos relatórios
│       ├── presentation.ts      # Formatação e helpers de terminal
│       └── types.ts             # Tipos usados pelo roteiro de demonstração
├── .env.example                 # Modelo das variáveis de ambiente
├── .gitignore
├── package.json
├── tsconfig.json
└── README.md
```

## Modelo do banco de dados

O script `database/schema.sql` cria as seguintes tabelas:

| Tabela | Responsabilidade |
| --- | --- |
| `clients` | Clientes da loja |
| `products` | Catálogo de produtos |
| `inventory` | Quantidade atual em estoque (uma linha por produto) |
| `orders` | Cabeçalho do pedido, cliente, status e total |
| `order_items` | Itens do pedido, quantidade e preço unitário histórico |
| `payments` | Pagamento do pedido, forma, valor e status |
| `inventory_movements` | Histórico de entradas, saídas e devoluções de estoque |

Relacionamentos principais:

- `clients (1) ── (N) orders`
- `orders (1) ── (N) order_items`
- `products (1) ── (N) order_items`
- `products (1) ── (1) inventory`
- `orders (1) ── (0..1) payments`
- `products (1) ── (N) inventory_movements`
- `orders (1) ── (N) inventory_movements`

Decisões de modelagem:

- chaves primárias `SERIAL` e chaves estrangeiras com `ON DELETE RESTRICT` ou `CASCADE` conforme a regra de negócio;
- `NUMERIC(10,2)` e `NUMERIC(12,2)` para valores monetários;
- `CHECK` para impedir preço, quantidade e estoque inválidos;
- `UNIQUE` em `clients.email` e em `payments.order_id`;
- preço unitário copiado para `order_items` no momento da compra;
- status controlados por `CHECK` (`PENDING`, `PAID`, `CANCELED` e `APPROVED`, `REFUNDED`);
- índices nas colunas usadas por joins e relatórios.

## Pré-requisitos

- Node.js 18 ou superior;
- npm;
- PostgreSQL 14 ou superior em execução;
- acesso ao terminal.

Verifique:

```bash
node --version
npm --version
psql --version
pg_isready
```

## Configuração do PostgreSQL pelo terminal

Não é necessário usar DBeaver. Todo o banco pode ser criado e inspecionado pelo `psql`.

### 1. Instalar o PostgreSQL (Ubuntu/Debian)

```bash
sudo apt update
sudo apt install postgresql postgresql-contrib
sudo systemctl start postgresql
sudo systemctl enable postgresql
```

Verifique se o servidor está aceitando conexões:

```bash
pg_isready
```

### 2. Criar um usuário da aplicação

Entre no PostgreSQL como usuário administrador:

```bash
sudo -u postgres psql
```

No prompt do `psql`, crie um usuário com permissão para criar o banco:

```sql
CREATE ROLE virtual_store LOGIN PASSWORD 'virtual_store' CREATEDB;
\q
```

> Se preferir usar o usuário `postgres`, basta ajustar o `.env`. O importante é que o usuário tenha permissão para acessar e criar o banco.

### 3. Configurar o `.env`

Copie o arquivo de exemplo:

```bash
cp .env.example .env
```

Edite o `.env` com os dados do seu ambiente:

```env
DB_HOST=localhost
DB_PORT=5432
DB_USER=virtual_store
DB_PASSWORD=virtual_store
DB_NAME=virtual_store_manager
DB_SSL=false
```

O `.env` não é versionado. O `.env.example` serve como documentação do formato esperado.

### 4. Criar o banco e as tabelas

Com o PostgreSQL em execução:

```bash
npm install
npm run db:setup
```

O script `scripts/setup-database.js`:

1. conecta ao banco administrativo `postgres`;
2. cria o banco `virtual_store_manager` se ele não existir;
3. executa `database/schema.sql`;
4. recria as tabelas e os relacionamentos.

> Atenção: `schema.sql` contém `DROP TABLE IF EXISTS`. Ele é destrutivo e serve para criar/reinicializar o ambiente de demonstração. Para rodar o roteiro novamente do zero, execute `npm run db:setup` outra vez.

Também é possível executar o script manualmente:

```bash
psql -h localhost -U virtual_store -d virtual_store_manager -f database/schema.sql
```

### 5. Inspecionar o banco pelo terminal

```bash
psql -h localhost -U virtual_store -d virtual_store_manager
```

Comandos úteis dentro do `psql`:

```text
\dt                         -- lista as tabelas
\d+ orders                  -- estrutura, chaves e índices da tabela orders
\d+ order_items             -- estrutura dos itens do pedido
\d+ inventory               -- estrutura do estoque
\l                          -- lista os bancos
\c virtual_store_manager    -- conecta ao banco
SELECT * FROM products;
SELECT * FROM inventory;
SELECT * FROM orders;
SELECT * FROM order_items;
SELECT * FROM payments;
\q                          -- sai do psql
```

### Alternativa: cluster local sem `sudo`

Se não for possível usar o serviço do PostgreSQL do sistema, é possível iniciar um cluster local na pasta do usuário. Exemplo:

```bash
/usr/lib/postgresql/16/bin/initdb \
  -D ~/.local/share/virtual-store-manager/pgdata \
  -U "$USER" --auth=trust

/usr/lib/postgresql/16/bin/pg_ctl \
  -D ~/.local/share/virtual-store-manager/pgdata \
  -l ~/.local/share/virtual-store-manager/postgres.log \
  -o "-p 5433 -k /tmp" start
```

Nesse caso, ajuste o `.env`:

```env
DB_HOST=localhost
DB_PORT=5433
DB_USER=seu_usuario
DB_PASSWORD=
DB_NAME=virtual_store_manager
```

O restante do processo (`npm run db:setup`, `npm run dev`) é igual. Para parar o cluster:

```bash
/usr/lib/postgresql/16/bin/pg_ctl \
  -D ~/.local/share/virtual-store-manager/pgdata stop
```

## Instalação e execução

```bash
# 1. Clonar o repositório
git clone https://github.com/H-Augusto/Miniprojeto_Ecommerce_Heitor_BNV5.git
cd Miniprojeto_Ecommerce_Heitor_BNV5

# 2. Instalar dependências
npm install

# 3. Criar o .env
cp .env.example .env
# edite o .env com seus dados do PostgreSQL

# 4. Criar o banco e as tabelas
npm run db:setup

# 5. Executar em desenvolvimento
npm run dev
```

Para compilar e executar a versão JavaScript:

```bash
npm run build
npm start
```

Outros scripts:

```bash
npm run typecheck   # valida os tipos sem gerar arquivos
npm run clean       # remove a pasta dist
```

## Como o `main.ts` funciona

O `main.ts` é o ponto de entrada: ele conecta ao banco, chama o roteiro em `src/demo/index.ts` e encerra a conexão. O roteiro não é um menu interativo e executa, em sequência:

1. conexão com o PostgreSQL;
2. cadastro, consulta, atualização e remoção de clientes;
3. cadastro, consulta, atualização e remoção de produtos;
4. entradas e saídas de estoque;
5. criação de pedidos com baixa de estoque;
6. tentativa de pedido com estoque insuficiente;
7. cancelamento de pedido com devolução ao estoque;
8. pagamento via Pix e cartão;
9. tentativas de operações inválidas;
10. relatórios gerenciais.

Os erros esperados são capturados e exibidos no terminal com `[ERRO ESPERADO]`, sem interromper a execução. Ao final, a conexão com o banco é encerrada.

### Exemplo resumido da saída

```text
==============================================================
                 VIRTUAL STORE MANAGER
     Node.js + TypeScript + PostgreSQL (pg)
==============================================================
[OK] Conectado ao PostgreSQL 16.15 | banco: virtual_store_manager | usuário: virtual_store

==============================================================================
1. GERENCIAMENTO DE CLIENTES
==============================================================================
Clientes cadastrados com sucesso:
┌─────────┬────┬────────────────┬──────────────────────────┐
│ (index) │ ID │      Nome      │          E-mail          │
├─────────┼────┼────────────────┼──────────────────────────┤
│    0    │ 1  │  'Ana Souza'   │  'ana.souza@email.com'   │
│    1    │ 2  │  'Bruno Lima'  │  'bruno.lima@email.com'  │
│    2    │ 3  │ 'Carla Mendes' │ 'carla.mendes@email.com' │
└─────────┴────┴────────────────┴──────────────────────────┘

[ERRO ESPERADO] Cadastrar cliente com e-mail duplicado
                 Já existe um cliente com o e-mail ana.souza@email.com.

[OK] Pedido #1 | Cliente: Ana Souza | Status: Pendente | Total: R$ 3.690,00
[OK] Estoque após a venda: Notebook 4 | Mouse 17
[OK] Pedido #2 cancelado. Estoque do Notebook: 2 -> 4

[ERRO ESPERADO] Realizar pedido com estoque insuficiente
                 Estoque insuficiente para "Notebook": disponível 4, solicitado 100.

[OK] Pagamento #1 do pedido #1 via Pix no valor de R$ 3.690,00.

==============================================================================
6. RELATÓRIOS GERENCIAIS
==============================================================================
Total de pedidos e valor gasto por cliente:
┌──────────────────────┬─────────┬───────────────┐
│       Cliente        │ Pedidos │  Total gasto  │
├──────────────────────┼─────────┼───────────────┤
│     'Ana Souza'      │    1    │ 'R$ 3.690,00' │
│     'Bruno Lima'     │    1    │  'R$ 95,00'   │
│ 'Carla Mendes Silva' │    1    │   'R$ 0,00'   │
└──────────────────────┴─────────┴───────────────┘

Resumo de vendas: 2 pedido(s) pago(s) | Receita: R$ 3.785,00 | Ticket médio: R$ 1.892,50.
```

A saída completa contém tabelas de produtos, estoque, pedidos, pagamentos e todos os relatórios.

## Regras de negócio e integridade

- O estoque nunca fica negativo: há validação na aplicação, `UPDATE` condicional e `CHECK (quantity >= 0)` no banco.
- Pedido e baixa de estoque acontecem na mesma transação. Se um item falhar, o `ROLLBACK` desfaz tudo.
- A linha de estoque é bloqueada com `SELECT ... FOR UPDATE` durante a criação do pedido, evitando venda simultânea acima do disponível.
- O preço unitário é gravado em `order_items`, preservando o histórico mesmo que o produto seja atualizado depois.
- Cada pedido possui no máximo um pagamento, garantido por `UNIQUE (order_id)` e validado no serviço.
- O valor do pagamento precisa ser igual ao total do pedido.
- Pedidos cancelados devolvem os itens ao estoque e têm o pagamento estornado (`REFUNDED`), quando existir.
- Clientes e produtos com pedidos não podem ser removidos, protegendo o histórico.
- Toda consulta usa parâmetros (`$1`, `$2`, ...), evitando SQL injection.

## Uso de TypeScript

O projeto demonstra:

- classes de entidade (`Client`, `Product`, `Order`, `OrderItem`, `Payment`, `InventoryItem`, `StockMovement`);
- interfaces de entrada e de relatórios (`ClientData`, `ProductData`, `OrderItemInput`, `StockReport`, ...);
- enums (`OrderStatus`, `PaymentMethod`, `PaymentStatus`, `StockMovementType`);
- modificadores de acesso (`public`, `private`, `readonly`);
- construtores e métodos;
- parâmetros e retornos tipados;
- generics no acesso ao banco (`database.query<T>`);
- tratamento de `unknown` em blocos `catch`;
- `async/await` e `Promise`.

## Versionamento

O projeto utiliza GitFlow simplificado:

- `main`: versão estável;
- `develop`: integração das funcionalidades;
- branches de funcionalidade: `feat/setup`, `feat/clients`, `feat/products`, `feat/inventory`, `feat/orders`, `feat/payments`, `feat/reports`, `feat/demo`, `feat/docs` e `docs/kanban`;
- commits semânticos (`feat:`, `fix:`, `docs:`, `refactor:`, `chore:`).

Para consultar o histórico:

```bash
git log --oneline --graph --all
git branch -a
```

## Vídeo de apresentação

O roteiro completo da gravação, com as decisões técnicas, comandos de terminal, ordem das demonstrações e perguntas prováveis, está em:

- [`docs/ROTEIRO_VIDEO.md`](docs/ROTEIRO_VIDEO.md)

Link do vídeo: **preencher após a gravação**.

## Kanban

O board do projeto está versionado em [`docs/KANBAN.md`](docs/KANBAN.md), com as tarefas concluídas, branches utilizadas e próximos passos da entrega.

Também pode ser importado para o GitHub Projects/Trello, se a instituição exigir um link externo.

## Limitações e próximos passos

- O `main.ts` é um roteiro de demonstração; não há menu interativo.
- O `schema.sql` recria as tabelas para facilitar a avaliação; em produção, o ideal seria usar migrations incrementais.
- Não há autenticação, controle de usuários, frete, cupons ou impostos.
- Os relatórios são exibidos no terminal; uma API HTTP ou interface web poderia ser adicionada futuramente.
- O projeto é individual e foi desenvolvido para o cenário proposto no enunciado.
