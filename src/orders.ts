import { database } from './database';
import { NotFoundError, ValidationError } from './errors';
import { inventoryService } from './inventory';
import {
  Order,
  OrderItem,
  OrderStatus,
  StockMovementType,
  roundCurrency,
  type OrderItemInput,
} from './types';
import { ensurePositiveInteger } from './validation';

interface ClientNameRow {
  id: number;
  name: string;
}

interface ProductStockRow {
  id: number;
  name: string;
  price: number;
  stock_quantity: number;
}

interface OrderRow {
  id: number;
  client_id: number;
  client_name: string;
  status: OrderStatus;
  total: number;
  created_at: Date;
  items: OrderItemRow[] | null;
}

interface OrderItemRow {
  productId: number;
  productName: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
}

interface OrderRecordRow {
  id: number;
  status: OrderStatus;
  created_at: Date;
}

interface OrderItemRecordRow {
  product_id: number;
  quantity: number;
}

interface PreparedItem {
  productId: number;
  productName: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
}

/**
 * Responsável por criar, consultar e cancelar pedidos.
 *
 * Toda operação que altera pedido e estoque roda em uma transação. Se a baixa
 * de qualquer item falhar, o pedido inteiro é desfeito (ROLLBACK).
 */
export class OrderService {
  public async create(
    clientId: number,
    items: OrderItemInput[],
  ): Promise<Order> {
    ensurePositiveInteger(clientId, 'clienteId');
    this.validateItems(items);

    return database.withTransaction(async (client) => {
      const clientResult = await client.query<ClientNameRow>(
        `SELECT id, name FROM clients WHERE id = $1`,
        [clientId],
      );

      const customer = clientResult.rows[0];
      if (!customer) {
        throw new NotFoundError('Cliente', clientId);
      }

      const productIds = items
        .map((item) => item.productId)
        .sort((first, second) => first - second);

      const productResult = await client.query<ProductStockRow>(
        `SELECT p.id,
                p.name,
                p.price::float8 AS price,
                i.quantity AS stock_quantity
         FROM products p
         INNER JOIN inventory i ON i.product_id = p.id
         WHERE p.id = ANY($1::int[])
         ORDER BY p.id
         FOR UPDATE OF i`,
        [productIds],
      );

      if (productResult.rows.length !== productIds.length) {
        const foundIds = new Set(productResult.rows.map((row) => row.id));
        const missingId = productIds.find((id) => !foundIds.has(id));
        throw new NotFoundError('Produto', missingId ?? productIds[0]);
      }

      const productsById = new Map(
        productResult.rows.map((row) => [row.id, row]),
      );

      let total = 0;
      const preparedItems: PreparedItem[] = [];

      for (const item of items) {
        const product = productsById.get(item.productId);
        if (!product) {
          throw new NotFoundError('Produto', item.productId);
        }

        if (product.stock_quantity < item.quantity) {
          throw new ValidationError(
            `Estoque insuficiente para "${product.name}": disponível ${product.stock_quantity}, solicitado ${item.quantity}.`,
          );
        }

        const unitPrice = Number(product.price);
        const subtotal = roundCurrency(unitPrice * item.quantity);
        total = roundCurrency(total + subtotal);

        preparedItems.push({
          productId: product.id,
          productName: product.name,
          quantity: item.quantity,
          unitPrice,
          subtotal,
        });
      }

      const orderResult = await client.query<OrderRecordRow>(
        `INSERT INTO orders (client_id, status, total)
         VALUES ($1, $2, $3)
         RETURNING id, status, created_at`,
        [clientId, OrderStatus.PENDING, total],
      );

      const order = orderResult.rows[0];
      if (!order) {
        throw new Error('Pedido não retornado após a inserção.');
      }

      for (const item of preparedItems) {
        await client.query(
          `INSERT INTO order_items
             (order_id, product_id, quantity, unit_price)
           VALUES ($1, $2, $3, $4)`,
          [order.id, item.productId, item.quantity, item.unitPrice],
        );

        await inventoryService.decreaseStock(
          client,
          item.productId,
          item.quantity,
          `Pedido #${order.id}`,
          order.id,
        );
      }

      return new Order(
        order.id,
        clientId,
        customer.name,
        order.status,
        total,
        order.created_at,
        preparedItems.map(
          (item) =>
            new OrderItem(
              item.productId,
              item.productName,
              item.quantity,
              item.unitPrice,
            ),
        ),
      );
    });
  }

  public async findAll(limit = 50): Promise<Order[]> {
    return this.queryOrders({ limit });
  }

  public async findByClient(clientId: number, limit = 50): Promise<Order[]> {
    ensurePositiveInteger(clientId, 'clienteId');
    return this.queryOrders({
      where: 'o.client_id = $1',
      values: [clientId],
      limit,
    });
  }

  public async findById(orderId: number): Promise<Order> {
    const orders = await this.queryOrders({
      where: 'o.id = $1',
      values: [orderId],
    });

    const order = orders[0];
    if (!order) {
      throw new NotFoundError('Pedido', orderId);
    }

    return order;
  }

  /**
   * Cancela um pedido e devolve os itens ao estoque.
   * Se o pedido já tiver pagamento aprovado, o pagamento é estornado.
   */
  public async cancel(orderId: number): Promise<Order> {
    ensurePositiveInteger(orderId, 'pedidoId');

    await database.withTransaction(async (client) => {
      const orderResult = await client.query<{
        id: number;
        status: OrderStatus;
      }>(
        `SELECT id, status
         FROM orders
         WHERE id = $1
         FOR UPDATE`,
        [orderId],
      );

      const order = orderResult.rows[0];
      if (!order) {
        throw new NotFoundError('Pedido', orderId);
      }

      if (order.status === OrderStatus.CANCELED) {
        throw new ValidationError(`O pedido #${orderId} já está cancelado.`);
      }

      const itemsResult = await client.query<OrderItemRecordRow>(
        `SELECT product_id, quantity
         FROM order_items
         WHERE order_id = $1
         ORDER BY product_id`,
        [orderId],
      );

      await client.query(
        `UPDATE orders
         SET status = $1, updated_at = NOW()
         WHERE id = $2`,
        [OrderStatus.CANCELED, orderId],
      );

      for (const item of itemsResult.rows) {
        await inventoryService.increaseStock(
          client,
          item.product_id,
          item.quantity,
          `Cancelamento do pedido #${orderId}`,
          orderId,
          StockMovementType.CANCEL,
        );
      }

      await client.query(
        `UPDATE payments
         SET status = 'REFUNDED', updated_at = NOW()
         WHERE order_id = $1
           AND status = 'APPROVED'`,
        [orderId],
      );
    });

    return this.findById(orderId);
  }

  private validateItems(items: OrderItemInput[]): void {
    if (!Array.isArray(items) || items.length === 0) {
      throw new ValidationError(
        'O pedido deve conter pelo menos um item.',
      );
    }

    const uniqueProductIds = new Set<number>();

    for (const item of items) {
      ensurePositiveInteger(item.productId, 'produtoId');
      ensurePositiveInteger(item.quantity, 'quantidade');

      if (uniqueProductIds.has(item.productId)) {
        throw new ValidationError(
          `O produto ${item.productId} foi informado mais de uma vez no pedido.`,
        );
      }

      uniqueProductIds.add(item.productId);
    }
  }

  private async queryOrders(options: {
    where?: string;
    values?: unknown[];
    limit?: number;
  }): Promise<Order[]> {
    const values = [...(options.values ?? [])];
    const where = options.where ? `WHERE ${options.where}` : '';
    let limitClause = '';

    if (options.limit !== undefined) {
      values.push(options.limit);
      limitClause = `LIMIT $${values.length}`;
    }

    const result = await database.query<OrderRow>(
      `SELECT o.id,
              o.client_id,
              c.name AS client_name,
              o.status,
              o.total::float8 AS total,
              o.created_at,
              COALESCE(
                json_agg(
                  json_build_object(
                    'productId', oi.product_id,
                    'productName', p.name,
                    'quantity', oi.quantity,
                    'unitPrice', oi.unit_price::float8,
                    'subtotal', (oi.quantity * oi.unit_price)::float8
                  )
                  ORDER BY oi.id
                ) FILTER (WHERE oi.id IS NOT NULL),
                '[]'::json
              ) AS items
       FROM orders o
       INNER JOIN clients c ON c.id = o.client_id
       LEFT JOIN order_items oi ON oi.order_id = o.id
       LEFT JOIN products p ON p.id = oi.product_id
       ${where}
       GROUP BY o.id, c.name
       ORDER BY o.id DESC
       ${limitClause}`,
      values,
    );

    return result.rows.map((row) => this.mapOrderRow(row));
  }

  private mapOrderRow(row: OrderRow): Order {
    const items = (row.items ?? []).map(
      (item) =>
        new OrderItem(
          Number(item.productId),
          item.productName,
          Number(item.quantity),
          Number(item.unitPrice),
        ),
    );

    return new Order(
      row.id,
      row.client_id,
      row.client_name,
      row.status,
      Number(row.total),
      row.created_at,
      items,
    );
  }
}

export const orderService = new OrderService();
