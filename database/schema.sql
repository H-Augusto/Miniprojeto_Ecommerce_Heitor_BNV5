-- =============================================================================
-- Virtual Store Manager - estrutura do banco de dados PostgreSQL
-- Execute com: npm run db:setup
-- ou: psql -U postgres -d virtual_store_manager -f database/schema.sql
-- =============================================================================

-- Recria a estrutura para permitir repetir a demonstração do main.ts.
-- Em um ambiente de produção, migrations incrementais seriam o ideal.
DROP TABLE IF EXISTS order_items CASCADE;
DROP TABLE IF EXISTS payments CASCADE;
DROP TABLE IF EXISTS inventory_movements CASCADE;
DROP TABLE IF EXISTS orders CASCADE;
DROP TABLE IF EXISTS inventory CASCADE;
DROP TABLE IF EXISTS products CASCADE;
DROP TABLE IF EXISTS clients CASCADE;

-- -----------------------------------------------------------------------------
-- Clientes
-- -----------------------------------------------------------------------------
CREATE TABLE clients (
    id          SERIAL PRIMARY KEY,
    name        VARCHAR(120) NOT NULL CHECK (btrim(name) <> ''),
    email       VARCHAR(160) NOT NULL UNIQUE CHECK (btrim(email) <> ''),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- Produtos
-- O preço é armazenado como NUMERIC para evitar imprecisão de ponto flutuante.
-- -----------------------------------------------------------------------------
CREATE TABLE products (
    id          SERIAL PRIMARY KEY,
    name        VARCHAR(120) NOT NULL CHECK (btrim(name) <> ''),
    category    VARCHAR(80)  NOT NULL CHECK (btrim(category) <> ''),
    price       NUMERIC(10, 2) NOT NULL CHECK (price > 0),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- Estoque
-- Uma linha por produto. O CHECK impede quantidade negativa inclusive se
-- houver alguma atualização feita fora da aplicação.
-- -----------------------------------------------------------------------------
CREATE TABLE inventory (
    product_id  INTEGER PRIMARY KEY REFERENCES products(id) ON DELETE CASCADE,
    quantity    INTEGER NOT NULL DEFAULT 0 CHECK (quantity >= 0),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- Pedidos
-- PENDING  -> pedido criado, aguardando pagamento
-- PAID     -> pagamento aprovado
-- CANCELED -> pedido cancelado e itens devolvidos ao estoque
-- -----------------------------------------------------------------------------
CREATE TABLE orders (
    id          SERIAL PRIMARY KEY,
    client_id   INTEGER NOT NULL REFERENCES clients(id) ON DELETE RESTRICT,
    status      VARCHAR(20) NOT NULL DEFAULT 'PENDING'
                CHECK (status IN ('PENDING', 'PAID', 'CANCELED')),
    total       NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (total >= 0),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- Itens do pedido
-- unit_price guarda o preço vigente no momento da compra. Assim, uma alteração
-- futura no catálogo não modifica o valor histórico do pedido.
-- -----------------------------------------------------------------------------
CREATE TABLE order_items (
    id          SERIAL PRIMARY KEY,
    order_id    INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    product_id  INTEGER NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
    quantity    INTEGER NOT NULL CHECK (quantity > 0),
    unit_price  NUMERIC(10, 2) NOT NULL CHECK (unit_price > 0),
    CONSTRAINT order_items_order_product_unique UNIQUE (order_id, product_id)
);

-- -----------------------------------------------------------------------------
-- Pagamentos
-- A UNIQUE em order_id garante, no próprio banco, no máximo um pagamento por
-- pedido. O status permite estornar o pagamento quando o pedido é cancelado.
-- -----------------------------------------------------------------------------
CREATE TABLE payments (
    id          SERIAL PRIMARY KEY,
    order_id    INTEGER NOT NULL UNIQUE REFERENCES orders(id) ON DELETE CASCADE,
    method      VARCHAR(20) NOT NULL
                CHECK (method IN ('CARD', 'BOLETO', 'PIX')),
    amount      NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
    status      VARCHAR(20) NOT NULL DEFAULT 'APPROVED'
                CHECK (status IN ('APPROVED', 'REFUNDED')),
    paid_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- Histórico de movimentações de estoque
-- Registra entradas, saídas por venda e devoluções por cancelamento.
-- -----------------------------------------------------------------------------
CREATE TABLE inventory_movements (
    id          SERIAL PRIMARY KEY,
    product_id  INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    order_id    INTEGER REFERENCES orders(id) ON DELETE SET NULL,
    type        VARCHAR(20) NOT NULL CHECK (type IN ('IN', 'OUT', 'CANCEL')),
    quantity    INTEGER NOT NULL CHECK (quantity > 0),
    reason      VARCHAR(200) NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Índices para as consultas relacionais e relatórios.
CREATE INDEX idx_orders_client_id ON orders(client_id);
CREATE INDEX idx_orders_status ON orders(status);
CREATE INDEX idx_order_items_order_id ON order_items(order_id);
CREATE INDEX idx_order_items_product_id ON order_items(product_id);
CREATE INDEX idx_payments_order_id ON payments(order_id);
CREATE INDEX idx_inventory_movements_product_id ON inventory_movements(product_id);
