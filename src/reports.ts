import { database } from './database';
import {
  OrderStatus,
  type ClientSpendingReport,
  type OrderStatusReport,
  type PendingPaymentReport,
  type ProductSalesReport,
  type SalesSummary,
  type StockReport,
} from './types';

interface StockRow {
  product_id: number;
  product_name: string;
  category: string;
  price: number;
  quantity: number;
}

interface ClientSpendingRow {
  client_id: number;
  client_name: string;
  order_count: number;
  total_spent: number;
}

interface ProductSalesRow {
  product_id: number;
  product_name: string;
  quantity_sold: number;
  revenue: number;
}

interface PendingPaymentRow {
  order_id: number;
  client_name: string;
  total: number;
  created_at: Date;
}

interface SalesSummaryRow {
  paid_orders: number;
  total_revenue: number;
  average_ticket: number;
}

interface OrderStatusRow {
  status: OrderStatus;
  order_count: number;
  total_value: number;
}

/**
 * Consultas gerenciais com JOIN, GROUP BY, ORDER BY, LIMIT, LEFT JOIN e
 * funções de agregação (COUNT, SUM, AVG).
 */
export class ReportService {
  public async productsInStock(): Promise<StockReport[]> {
    const result = await database.query<StockRow>(
      `SELECT p.id AS product_id,
              p.name AS product_name,
              p.category,
              p.price::float8 AS price,
              i.quantity
       FROM products p
       INNER JOIN inventory i ON i.product_id = p.id
       WHERE i.quantity > 0
       ORDER BY i.quantity DESC, p.name`,
    );

    return result.rows.map((row) => this.mapStockRow(row));
  }

  public async outOfStock(): Promise<StockReport[]> {
    const result = await database.query<StockRow>(
      `SELECT p.id AS product_id,
              p.name AS product_name,
              p.category,
              p.price::float8 AS price,
              i.quantity
       FROM products p
       INNER JOIN inventory i ON i.product_id = p.id
       WHERE i.quantity = 0
       ORDER BY p.name`,
    );

    return result.rows.map((row) => this.mapStockRow(row));
  }

  public async clientSpending(): Promise<ClientSpendingReport[]> {
    const result = await database.query<ClientSpendingRow>(
      `SELECT c.id AS client_id,
              c.name AS client_name,
              COUNT(o.id) FILTER (WHERE o.status <> 'CANCELED')::int AS order_count,
              COALESCE(
                SUM(CASE WHEN o.status = 'PAID' THEN o.total ELSE 0 END),
                0
              )::float8 AS total_spent
       FROM clients c
       LEFT JOIN orders o ON o.client_id = c.id
       GROUP BY c.id, c.name
       ORDER BY total_spent DESC, c.name`,
    );

    return result.rows.map((row) => ({
      clientId: row.client_id,
      clientName: row.client_name,
      orderCount: Number(row.order_count),
      totalSpent: Number(row.total_spent),
    }));
  }

  public async productSales(): Promise<ProductSalesReport[]> {
    const result = await database.query<ProductSalesRow>(
      `SELECT p.id AS product_id,
              p.name AS product_name,
              COALESCE(
                SUM(CASE WHEN o.id IS NOT NULL THEN oi.quantity ELSE 0 END),
                0
              )::int AS quantity_sold,
              COALESCE(
                SUM(CASE WHEN o.id IS NOT NULL THEN oi.quantity * oi.unit_price ELSE 0 END),
                0
              )::float8 AS revenue
       FROM products p
       LEFT JOIN order_items oi ON oi.product_id = p.id
       LEFT JOIN orders o ON o.id = oi.order_id AND o.status = 'PAID'
       GROUP BY p.id, p.name
       HAVING COALESCE(
                SUM(CASE WHEN o.id IS NOT NULL THEN oi.quantity ELSE 0 END),
                0
              ) > 0
       ORDER BY quantity_sold DESC, revenue DESC
       LIMIT 5`,
    );

    return result.rows.map((row) => ({
      productId: row.product_id,
      productName: row.product_name,
      quantitySold: Number(row.quantity_sold),
      revenue: Number(row.revenue),
    }));
  }

  public async pendingPayments(): Promise<PendingPaymentReport[]> {
    const result = await database.query<PendingPaymentRow>(
      `SELECT o.id AS order_id,
              c.name AS client_name,
              o.total::float8 AS total,
              o.created_at
       FROM orders o
       INNER JOIN clients c ON c.id = o.client_id
       LEFT JOIN payments p ON p.order_id = o.id AND p.status = 'APPROVED'
       WHERE o.status = 'PENDING'
         AND p.id IS NULL
       ORDER BY o.created_at, o.id`,
    );

    return result.rows.map((row) => ({
      orderId: row.order_id,
      clientName: row.client_name,
      total: Number(row.total),
      createdAt: row.created_at,
    }));
  }

  public async salesSummary(): Promise<SalesSummary> {
    const result = await database.query<SalesSummaryRow>(
      `SELECT COUNT(*)::int AS paid_orders,
              COALESCE(SUM(total), 0)::float8 AS total_revenue,
              COALESCE(AVG(total), 0)::float8 AS average_ticket
       FROM orders
       WHERE status = 'PAID'`,
    );

    const row = result.rows[0];
    if (!row) {
      return { paidOrders: 0, totalRevenue: 0, averageTicket: 0 };
    }

    return {
      paidOrders: Number(row.paid_orders),
      totalRevenue: Number(row.total_revenue),
      averageTicket: Number(row.average_ticket),
    };
  }

  public async ordersByStatus(): Promise<OrderStatusReport[]> {
    const result = await database.query<OrderStatusRow>(
      `SELECT status,
              COUNT(*)::int AS order_count,
              COALESCE(SUM(total), 0)::float8 AS total_value
       FROM orders
       GROUP BY status
       ORDER BY status`,
    );

    return result.rows.map((row) => ({
      status: row.status,
      orderCount: Number(row.order_count),
      totalValue: Number(row.total_value),
    }));
  }

  private mapStockRow(row: StockRow): StockReport {
    return {
      productId: row.product_id,
      productName: row.product_name,
      category: row.category,
      price: Number(row.price),
      quantity: Number(row.quantity),
    };
  }
}

export const reportService = new ReportService();
