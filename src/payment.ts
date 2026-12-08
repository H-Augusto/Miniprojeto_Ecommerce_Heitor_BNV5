import { database } from './database';
import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from './errors';
import {
  OrderStatus,
  Payment,
  PaymentMethod,
  PaymentStatus,
  roundCurrency,
} from './types';
import {
  ensureCurrency,
  ensurePositiveInteger,
} from './validation';

interface OrderPaymentRow {
  id: number;
  total: number;
  status: OrderStatus;
}

interface PaymentRow {
  id: number;
  order_id: number;
  method: PaymentMethod;
  amount: number;
  status: PaymentStatus;
  paid_at: Date;
}

const currencyFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  [PaymentMethod.CARD]: 'Cartão',
  [PaymentMethod.BOLETO]: 'Boleto',
  [PaymentMethod.PIX]: 'Pix',
};

/**
 * Responsável por registrar e consultar pagamentos.
 *
 * Regras: um pedido só pode ter um pagamento, o valor precisa ser exatamente
 * o total do pedido e pedidos cancelados não podem ser pagos.
 */
export class PaymentService {
  public async register(
    orderId: number,
    method: PaymentMethod,
    amount: number,
  ): Promise<Payment> {
    ensurePositiveInteger(orderId, 'pedidoId');

    if (!Object.values(PaymentMethod).includes(method)) {
      throw new ValidationError(`Forma de pagamento inválida: ${method}`);
    }

    const paymentAmount = ensureCurrency(amount, 'valor');

    return database.withTransaction(async (client) => {
      const orderResult = await client.query<OrderPaymentRow>(
        `SELECT id, total::float8 AS total, status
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
        throw new ValidationError(
          `O pedido #${orderId} está cancelado e não pode ser pago.`,
        );
      }

      if (order.status === OrderStatus.PAID) {
        throw new ConflictError(`O pedido #${orderId} já está pago.`);
      }

      const existingPayment = await client.query<{ id: number }>(
        `SELECT id FROM payments WHERE order_id = $1`,
        [orderId],
      );

      if (existingPayment.rowCount !== 0) {
        throw new ConflictError(
          `O pedido #${orderId} já possui um pagamento registrado.`,
        );
      }

      const orderTotal = Number(order.total);
      if (Math.abs(orderTotal - paymentAmount) > 0.009) {
        throw new ValidationError(
          `O valor do pagamento (${currencyFormatter.format(paymentAmount)}) deve ser igual ao total do pedido (${currencyFormatter.format(orderTotal)}).`,
        );
      }

      const paymentResult = await client.query<PaymentRow>(
        `INSERT INTO payments (order_id, method, amount, status)
         VALUES ($1, $2, $3, $4)
         RETURNING id, order_id, method, amount::float8 AS amount, status, paid_at`,
        [orderId, method, roundCurrency(paymentAmount), PaymentStatus.APPROVED],
      );

      const payment = paymentResult.rows[0];
      if (!payment) {
        throw new Error('Pagamento não retornado após a inserção.');
      }

      await client.query(
        `UPDATE orders
         SET status = $1, updated_at = NOW()
         WHERE id = $2`,
        [OrderStatus.PAID, orderId],
      );

      return this.mapRow(payment);
    });
  }

  public async findByOrder(orderId: number): Promise<Payment> {
    const result = await database.query<PaymentRow>(
      `SELECT id,
              order_id,
              method,
              amount::float8 AS amount,
              status,
              paid_at
       FROM payments
       WHERE order_id = $1`,
      [orderId],
    );

    const row = result.rows[0];
    if (!row) {
      throw new NotFoundError('Pagamento do pedido', orderId);
    }

    return this.mapRow(row);
  }

  public async findAll(): Promise<Payment[]> {
    const result = await database.query<PaymentRow>(
      `SELECT id,
              order_id,
              method,
              amount::float8 AS amount,
              status,
              paid_at
       FROM payments
       ORDER BY id DESC`,
    );

    return result.rows.map((row) => this.mapRow(row));
  }

  private mapRow(row: PaymentRow): Payment {
    return new Payment(
      row.id,
      row.order_id,
      row.method,
      Number(row.amount),
      row.status,
      row.paid_at,
    );
  }
}

export const paymentService = new PaymentService();
