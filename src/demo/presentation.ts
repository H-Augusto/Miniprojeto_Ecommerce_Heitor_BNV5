import { getErrorMessage } from '../errors';
import {
  OrderStatus,
  PaymentStatus,
  StockMovementType,
  type Order,
} from '../types';

const currencyFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

const dateFormatter = new Intl.DateTimeFormat('pt-BR', {
  dateStyle: 'short',
  timeStyle: 'short',
});

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  [OrderStatus.PENDING]: 'Pendente',
  [OrderStatus.PAID]: 'Pago',
  [OrderStatus.CANCELED]: 'Cancelado',
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  [PaymentStatus.APPROVED]: 'Aprovado',
  [PaymentStatus.REFUNDED]: 'Estornado',
};

export const MOVEMENT_TYPE_LABELS: Record<StockMovementType, string> = {
  [StockMovementType.IN]: 'Entrada',
  [StockMovementType.OUT]: 'Saída',
  [StockMovementType.CANCEL]: 'Devolução',
};

export function formatCurrency(value: number): string {
  return currencyFormatter.format(value);
}

export function formatDate(value: Date): string {
  return dateFormatter.format(value);
}

export function printTitle(title: string): void {
  console.log(`\n${'='.repeat(78)}`);
  console.log(title);
  console.log('='.repeat(78));
}

export function printOrder(order: Order): void {
  console.log(
    `  Pedido #${order.id} | Cliente: ${order.clientName} | Status: ${
      ORDER_STATUS_LABELS[order.status]
    } | Total: ${formatCurrency(order.total)} | Data: ${formatDate(order.createdAt)}`,
  );

  console.table(
    order.items.map((item) => ({
      Produto: item.productName,
      Qtd: item.quantity,
      'Preço unit.': formatCurrency(item.unitPrice),
      Subtotal: formatCurrency(item.subtotal),
    })),
  );
}

export async function expectError(
  description: string,
  action: () => Promise<unknown>,
): Promise<void> {
  try {
    await action();
    console.log(
      `[FALHA NO TESTE] ${description} -> a operação deveria ter falhado, mas foi concluída.`,
    );
  } catch (error) {
    console.log(`[ERRO ESPERADO] ${description}`);
    console.log(`                 ${getErrorMessage(error)}`);
  }
}
