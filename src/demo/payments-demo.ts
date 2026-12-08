import { orderService } from '../orders';
import { PAYMENT_METHOD_LABELS, paymentService } from '../payment';
import { PaymentMethod } from '../types';
import {
  ORDER_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
  expectError,
  formatCurrency,
  formatDate,
  printTitle,
} from './presentation';
import type { DemoOrders } from './types';

export async function demonstratePayments(
  orders: DemoOrders,
): Promise<void> {
  printTitle('5. PAGAMENTOS');

  const pixPayment = await paymentService.register(
    orders.paidOrder.id,
    PaymentMethod.PIX,
    orders.paidOrder.total,
  );
  console.log(
    `[OK] Pagamento #${pixPayment.id} do pedido #${
      pixPayment.orderId
    } via ${PAYMENT_METHOD_LABELS[pixPayment.method]} no valor de ${formatCurrency(
      pixPayment.amount,
    )}.`,
  );

  const paidOrder = await orderService.findById(orders.paidOrder.id);
  console.log(
    `[OK] Status do pedido #${paidOrder.id}: ${ORDER_STATUS_LABELS[paidOrder.status]}.`,
  );

  const cardPayment = await paymentService.register(
    orders.secondPaidOrder.id,
    PaymentMethod.CARD,
    orders.secondPaidOrder.total,
  );
  console.log(
    `[OK] Pagamento #${cardPayment.id} do pedido #${
      cardPayment.orderId
    } via ${PAYMENT_METHOD_LABELS[cardPayment.method]} no valor de ${formatCurrency(
      cardPayment.amount,
    )}.`,
  );

  await expectError('Registrar pagamento duplicado', () =>
    paymentService.register(
      orders.paidOrder.id,
      PaymentMethod.CARD,
      orders.paidOrder.total,
    ),
  );

  await expectError('Pagar com valor diferente do total do pedido', () =>
    paymentService.register(
      orders.pendingOrder.id,
      PaymentMethod.BOLETO,
      orders.pendingOrder.total - 10,
    ),
  );

  await expectError('Pagar pedido cancelado', () =>
    paymentService.register(
      orders.canceledOrder.id,
      PaymentMethod.PIX,
      orders.canceledOrder.total,
    ),
  );

  console.log('Pagamentos registrados:');
  console.table(
    (await paymentService.findAll()).map((payment) => ({
      ID: payment.id,
      Pedido: payment.orderId,
      Forma: PAYMENT_METHOD_LABELS[payment.method],
      Valor: formatCurrency(payment.amount),
      Status: PAYMENT_STATUS_LABELS[payment.status],
      Data: formatDate(payment.paidAt),
    })),
  );
}
