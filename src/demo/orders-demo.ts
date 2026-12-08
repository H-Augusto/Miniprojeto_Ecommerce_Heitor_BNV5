import { inventoryService } from '../inventory';
import { orderService } from '../orders';
import { productRepository } from '../products';
import {
  ORDER_STATUS_LABELS,
  expectError,
  formatCurrency,
  formatDate,
  printOrder,
  printTitle,
} from './presentation';
import type { DemoClients, DemoOrders, DemoProducts } from './types';

export async function demonstrateOrders(
  clients: DemoClients,
  products: DemoProducts,
): Promise<DemoOrders> {
  printTitle('4. PEDIDOS, BAIXA DE ESTOQUE E CANCELAMENTO');

  const paidOrder = await orderService.create(clients.ana.id, [
    { productId: products.notebook.id, quantity: 1 },
    { productId: products.mouse.id, quantity: 2 },
  ]);
  console.log('[OK] Pedido pago criado (Ana):');
  printOrder(paidOrder);

  const notebookAfterSale = await inventoryService.getQuantity(
    products.notebook.id,
  );
  const mouseAfterSale = await inventoryService.getQuantity(products.mouse.id);
  console.log(
    `[OK] Estoque após a venda: Notebook ${notebookAfterSale.quantity} | Mouse ${mouseAfterSale.quantity}`,
  );

  const canceledOrder = await orderService.create(clients.bruno.id, [
    { productId: products.notebook.id, quantity: 2 },
  ]);
  console.log('[OK] Pedido criado para cancelamento (Bruno):');
  printOrder(canceledOrder);

  const notebookBeforeCancel = await inventoryService.getQuantity(
    products.notebook.id,
  );
  const canceled = await orderService.cancel(canceledOrder.id);
  const notebookAfterCancel = await inventoryService.getQuantity(
    products.notebook.id,
  );
  console.log(
    `[OK] Pedido #${canceled.id} cancelado. Estoque do Notebook: ${notebookBeforeCancel.quantity} -> ${notebookAfterCancel.quantity}`,
  );
  printOrder(canceled);

  const pendingOrder = await orderService.create(clients.carla.id, [
    { productId: products.keyboard.id, quantity: 1 },
  ]);
  console.log('[OK] Pedido pendente de pagamento (Carla):');
  printOrder(pendingOrder);

  const secondPaidOrder = await orderService.create(clients.bruno.id, [
    { productId: products.mouse.id, quantity: 1 },
  ]);
  console.log('[OK] Segundo pedido do Bruno (será pago com cartão):');
  printOrder(secondPaidOrder);

  const allOrders = await orderService.findAll();
  console.log(`[OK] Consulta de pedidos: ${allOrders.length} pedido(s).`);
  console.table(
    allOrders.map((order) => ({
      Pedido: order.id,
      Cliente: order.clientName,
      Status: ORDER_STATUS_LABELS[order.status],
      Itens: order.items
        .map((item) => `${item.quantity}x ${item.productName}`)
        .join(', '),
      Total: formatCurrency(order.total),
      Data: formatDate(order.createdAt),
    })),
  );

  const anaOrders = await orderService.findByClient(clients.ana.id);
  console.log(`[OK] Pedidos da Ana: ${anaOrders.length}.`);

  const notebookBeforeFailure = await inventoryService.getQuantity(
    products.notebook.id,
  );
  await expectError('Realizar pedido com estoque insuficiente', () =>
    orderService.create(clients.bruno.id, [
      { productId: products.notebook.id, quantity: 100 },
    ]),
  );
  const notebookAfterFailure = await inventoryService.getQuantity(
    products.notebook.id,
  );
  console.log(
    `[OK] Rollback comprovado: estoque do Notebook antes/depois = ${notebookBeforeFailure.quantity}/${notebookAfterFailure.quantity}.`,
  );

  await expectError('Realizar pedido para cliente inexistente', () =>
    orderService.create(999_999, [
      { productId: products.mouse.id, quantity: 1 },
    ]),
  );

  await expectError('Realizar pedido com produto inexistente', () =>
    orderService.create(clients.ana.id, [
      { productId: 999_999, quantity: 1 },
    ]),
  );

  await expectError('Cancelar pedido já cancelado', () =>
    orderService.cancel(canceledOrder.id),
  );

  await expectError('Remover produto que já possui pedidos', () =>
    productRepository.delete(products.notebook.id),
  );

  return { paidOrder, canceledOrder, pendingOrder, secondPaidOrder };
}
