import type { PoolClient } from 'pg';
import { database } from './database';
import { NotFoundError, ValidationError } from './errors';
import {
  InventoryItem,
  StockMovement,
  StockMovementType,
  type StockEntryInput,
} from './types';
import {
  ensureNonEmptyString,
  ensurePositiveInteger,
} from './validation';

interface InventoryRow {
  product_id: number;
  product_name: string;
  category: string;
  price: number;
  quantity: number;
  updated_at: Date;
}

interface MovementRow {
  id: number;
  product_id: number;
  product_name: string;
  type: StockMovementType;
  quantity: number;
  reason: string;
  order_id: number | null;
  created_at: Date;
}

/**
 * Responsável pelo controle de estoque.
 *
 * As operações públicas abrem a própria transação. Já os métodos
 * increaseStock/decreaseStock recebem um PoolClient para serem usados dentro
 * da transação de criação/cancelamento de pedidos.
 */
export class InventoryService {
  public async addStock(input: StockEntryInput): Promise<StockMovement> {
    const productId = ensurePositiveInteger(input.productId, 'produtoId');
    const quantity = ensurePositiveInteger(input.quantity, 'quantidade');
    const reason = ensureNonEmptyString(input.reason, 'motivo');

    return database.withTransaction((client) =>
      this.increaseStock(client, productId, quantity, reason),
    );
  }

  public async removeStock(
    productId: number,
    quantity: number,
    reason: string,
  ): Promise<StockMovement> {
    ensurePositiveInteger(productId, 'produtoId');
    ensurePositiveInteger(quantity, 'quantidade');
    ensureNonEmptyString(reason, 'motivo');

    return database.withTransaction((client) =>
      this.decreaseStock(client, productId, quantity, reason),
    );
  }

  /**
   * Registra entrada de estoque. Pode ser usada para reposição, devolução por
   * cancelamento ou ajuste manual.
   */
  public async increaseStock(
    client: PoolClient,
    productId: number,
    quantity: number,
    reason: string,
    orderId: number | null = null,
    type: StockMovementType = StockMovementType.IN,
  ): Promise<StockMovement> {
    ensurePositiveInteger(productId, 'produtoId');
    ensurePositiveInteger(quantity, 'quantidade');
    ensureNonEmptyString(reason, 'motivo');

    const productName = await this.findProductName(client, productId);

    await client.query(
      `INSERT INTO inventory (product_id, quantity)
       VALUES ($1, $2)
       ON CONFLICT (product_id)
       DO UPDATE SET quantity = inventory.quantity + EXCLUDED.quantity,
                     updated_at = NOW()`,
      [productId, quantity],
    );

    const movementResult = await client.query<{
      id: number;
      created_at: Date;
    }>(
      `INSERT INTO inventory_movements
         (product_id, order_id, type, quantity, reason)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, created_at`,
      [productId, orderId, type, quantity, reason],
    );

    const movement = movementResult.rows[0];
    if (!movement) {
      throw new Error('Movimentação de estoque não retornada.');
    }

    return new StockMovement(
      movement.id,
      productId,
      productName,
      type,
      quantity,
      reason,
      orderId,
      movement.created_at,
    );
  }

  /**
   * Registra saída de estoque.
   *
   * A cláusula "quantity >= $2" e o CHECK do banco garantem que o estoque
   * nunca fique negativo, mesmo com acessos concorrentes.
   */
  public async decreaseStock(
    client: PoolClient,
    productId: number,
    quantity: number,
    reason: string,
    orderId: number | null = null,
  ): Promise<StockMovement> {
    ensurePositiveInteger(productId, 'produtoId');
    ensurePositiveInteger(quantity, 'quantidade');
    ensureNonEmptyString(reason, 'motivo');

    const productName = await this.findProductName(client, productId);

    const updateResult = await client.query<{ quantity: number }>(
      `UPDATE inventory
       SET quantity = quantity - $2, updated_at = NOW()
       WHERE product_id = $1
         AND quantity >= $2
       RETURNING quantity`,
      [productId, quantity],
    );

    if (updateResult.rowCount === 0) {
      const current = await client.query<{ quantity: number }>(
        `SELECT quantity FROM inventory WHERE product_id = $1`,
        [productId],
      );

      const available = current.rows[0]?.quantity ?? 0;
      throw new ValidationError(
        `Estoque insuficiente para "${productName}": disponível ${available}, solicitado ${quantity}.`,
      );
    }

    const movementResult = await client.query<{
      id: number;
      created_at: Date;
    }>(
      `INSERT INTO inventory_movements
         (product_id, order_id, type, quantity, reason)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, created_at`,
      [productId, orderId, StockMovementType.OUT, quantity, reason],
    );

    const movement = movementResult.rows[0];
    if (!movement) {
      throw new Error('Movimentação de estoque não retornada.');
    }

    return new StockMovement(
      movement.id,
      productId,
      productName,
      StockMovementType.OUT,
      quantity,
      reason,
      orderId,
      movement.created_at,
    );
  }

  public async getQuantity(productId: number): Promise<InventoryItem> {
    const result = await database.query<InventoryRow>(
      `SELECT p.id AS product_id,
              p.name AS product_name,
              p.category,
              p.price::float8 AS price,
              i.quantity,
              i.updated_at
       FROM products p
       INNER JOIN inventory i ON i.product_id = p.id
       WHERE p.id = $1`,
      [productId],
    );

    const row = result.rows[0];
    if (!row) {
      throw new NotFoundError('Produto', productId);
    }

    return this.mapInventoryRow(row);
  }

  public async listStock(): Promise<InventoryItem[]> {
    const result = await database.query<InventoryRow>(
      `SELECT p.id AS product_id,
              p.name AS product_name,
              p.category,
              p.price::float8 AS price,
              i.quantity,
              i.updated_at
       FROM products p
       INNER JOIN inventory i ON i.product_id = p.id
       ORDER BY p.name`,
    );

    return result.rows.map((row) => this.mapInventoryRow(row));
  }

  public async listMovements(productId?: number): Promise<StockMovement[]> {
    const values: unknown[] = [];
    let filter = '';

    if (productId !== undefined) {
      ensurePositiveInteger(productId, 'produtoId');
      values.push(productId);
      filter = 'WHERE m.product_id = $1';
    }

    const result = await database.query<MovementRow>(
      `SELECT m.id,
              m.product_id,
              p.name AS product_name,
              m.type,
              m.quantity,
              m.reason,
              m.order_id,
              m.created_at
       FROM inventory_movements m
       INNER JOIN products p ON p.id = m.product_id
       ${filter}
       ORDER BY m.created_at DESC, m.id DESC
       LIMIT 50`,
      values,
    );

    return result.rows.map(
      (row) =>
        new StockMovement(
          row.id,
          row.product_id,
          row.product_name,
          row.type,
          row.quantity,
          row.reason,
          row.order_id,
          row.created_at,
        ),
    );
  }

  private async findProductName(
    client: PoolClient,
    productId: number,
  ): Promise<string> {
    const result = await client.query<{ name: string }>(
      `SELECT name FROM products WHERE id = $1`,
      [productId],
    );

    const row = result.rows[0];
    if (!row) {
      throw new NotFoundError('Produto', productId);
    }

    return row.name;
  }

  private mapInventoryRow(row: InventoryRow): InventoryItem {
    return new InventoryItem(
      row.product_id,
      row.product_name,
      row.category,
      Number(row.price),
      row.quantity,
      row.updated_at,
    );
  }
}

export const inventoryService = new InventoryService();
