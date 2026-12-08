import { clientRepository } from './clients';
import { database } from './database';
import { getErrorMessage } from './errors';
import { inventoryService } from './inventory';
import { orderService } from './orders';
import { PAYMENT_METHOD_LABELS, paymentService } from './payment';
import { productRepository } from './products';
import { reportService } from './reports';
import {
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  StockMovementType,
  type Client,
  type Order,
  type Product,
} from './types';

const currencyFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

const dateFormatter = new Intl.DateTimeFormat('pt-BR', {
  dateStyle: 'short',
  timeStyle: 'short',
});

const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  [OrderStatus.PENDING]: 'Pendente',
  [OrderStatus.PAID]: 'Pago',
  [OrderStatus.CANCELED]: 'Cancelado',
};

const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  [PaymentStatus.APPROVED]: 'Aprovado',
  [PaymentStatus.REFUNDED]: 'Estornado',
};

const MOVEMENT_TYPE_LABELS: Record<StockMovementType, string> = {
  [StockMovementType.IN]: 'Entrada',
  [StockMovementType.OUT]: 'Saída',
  [StockMovementType.CANCEL]: 'Devolução',
};

interface DemoClients {
  ana: Client;
  bruno: Client;
  carla: Client;
}

interface DemoProducts {
  notebook: Product;
  mouse: Product;
  keyboard: Product;
  monitor: Product;
  cable: Product;
}

interface DemoOrders {
  paidOrder: Order;
  canceledOrder: Order;
  pendingOrder: Order;
  secondPaidOrder: Order;
}

function formatCurrency(value: number): string {
  return currencyFormatter.format(value);
}

function formatDate(value: Date): string {
  return dateFormatter.format(value);
}

function printTitle(title: string): void {
  console.log(`\n${'='.repeat(78)}`);
  console.log(title);
  console.log('='.repeat(78));
}

function printOrder(order: Order): void {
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

async function expectError(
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

async function demonstrateClients(): Promise<DemoClients> {
  printTitle('1. GERENCIAMENTO DE CLIENTES');

  const ana = await clientRepository.create({
    name: 'Ana Souza',
    email: 'ana.souza@email.com',
  });
  const bruno = await clientRepository.create({
    name: 'Bruno Lima',
    email: 'bruno.lima@email.com',
  });
  const carla = await clientRepository.create({
    name: 'Carla Mendes',
    email: 'carla.mendes@email.com',
  });

  console.log('Clientes cadastrados com sucesso:');
  console.table(
    [ana, bruno, carla].map((client) => ({
      ID: client.id,
      Nome: client.name,
      'E-mail': client.email,
    })),
  );

  const found = await clientRepository.findById(ana.id);
  console.log(
    `[OK] Consulta por ID: #${found.id} - ${found.name} <${found.email}>`,
  );

  const updated = await clientRepository.update(carla.id, {
    name: 'Carla Mendes Silva',
    email: 'carla.silva@email.com',
  });
  console.log(
    `[OK] Cliente atualizado: #${updated.id} - ${updated.name} <${updated.email}>`,
  );

  const temporary = await clientRepository.create({
    name: 'Cliente Temporário',
    email: 'temporario@email.com',
  });
  await clientRepository.delete(temporary.id);
  console.log(`[OK] Cliente temporário #${temporary.id} removido.`);

  const allClients = await clientRepository.findAll();
  console.log(`[OK] Listagem final: ${allClients.length} clientes.`);

  await expectError('Cadastrar cliente com e-mail duplicado', () =>
    clientRepository.create({
      name: 'Outra Ana',
      email: 'ANA.SOUZA@email.com',
    }),
  );

  await expectError('Consultar cliente inexistente', () =>
    clientRepository.findById(999_999),
  );

  return { ana, bruno, carla: updated };
}

async function demonstrateProducts(): Promise<DemoProducts> {
  printTitle('2. GERENCIAMENTO DE PRODUTOS');

  const notebook = await productRepository.create({
    name: 'Notebook',
    category: 'Informática',
    price: 3500,
  });
  const mouseCreated = await productRepository.create({
    name: 'Mouse',
    category: 'Periféricos',
    price: 80,
  });
  const keyboard = await productRepository.create({
    name: 'Teclado Mecânico',
    category: 'Periféricos',
    price: 150,
  });
  const monitor = await productRepository.create({
    name: 'Monitor 24 polegadas',
    category: 'Informática',
    price: 1200,
  });
  const cable = await productRepository.create({
    name: 'Cabo HDMI',
    category: 'Acessórios',
    price: 35,
  });

  const mouse = await productRepository.update(mouseCreated.id, {
    name: 'Mouse Sem Fio',
    category: 'Periféricos',
    price: 95,
  });

  console.log('Produtos cadastrados (todos iniciam com estoque zero):');
  console.table(
    [notebook, mouse, keyboard, monitor, cable].map((product) => ({
      ID: product.id,
      Nome: product.name,
      Categoria: product.category,
      Preço: formatCurrency(product.price),
      Estoque: product.stockQuantity,
    })),
  );

  const found = await productRepository.findById(notebook.id);
  console.log(
    `[OK] Consulta por ID: #${found.id} - ${found.name} (${formatCurrency(
      found.price,
    )})`,
  );

  console.log(
    `[OK] Produto atualizado: #${mouse.id} - ${mouse.name} por ${formatCurrency(
      mouse.price,
    )}`,
  );

  const temporary = await productRepository.create({
    name: 'Produto Temporário',
    category: 'Teste',
    price: 10,
  });
  await productRepository.delete(temporary.id);
  console.log(`[OK] Produto temporário #${temporary.id} removido.`);

  const allProducts = await productRepository.findAll();
  console.log(`[OK] Listagem final: ${allProducts.length} produtos.`);

  await expectError('Cadastrar produto com preço inválido', () =>
    productRepository.create({
      name: 'Produto Inválido',
      category: 'Teste',
      price: 0,
    }),
  );

  await expectError('Atualizar produto inexistente', () =>
    productRepository.update(999_999, {
      name: 'Inexistente',
      category: 'Teste',
      price: 10,
    }),
  );

  return { notebook, mouse, keyboard, monitor, cable };
}

async function demonstrateInventory(products: DemoProducts): Promise<void> {
  printTitle('3. CONTROLE DE ESTOQUE');

  const entries = [
    await inventoryService.addStock({
      productId: products.notebook.id,
      quantity: 5,
      reason: 'Carga inicial de estoque',
    }),
    await inventoryService.addStock({
      productId: products.mouse.id,
      quantity: 20,
      reason: 'Carga inicial de estoque',
    }),
    await inventoryService.addStock({
      productId: products.keyboard.id,
      quantity: 15,
      reason: 'Carga inicial de estoque',
    }),
    await inventoryService.addStock({
      productId: products.monitor.id,
      quantity: 3,
      reason: 'Carga inicial de estoque',
    }),
  ];

  console.table(
    entries.map((movement) => ({
      Produto: movement.productName,
      Tipo: MOVEMENT_TYPE_LABELS[movement.type],
      Quantidade: movement.quantity,
      Motivo: movement.reason,
    })),
  );

  const notebookStock = await inventoryService.getQuantity(products.notebook.id);
  console.log(
    `[OK] Consulta de estoque: ${notebookStock.productName} possui ${notebookStock.quantity} unidades.`,
  );

  const damaged = await inventoryService.removeStock(
    products.mouse.id,
    1,
    'Avaria identificada no estoque',
  );
  console.log(
    `[OK] Saída manual registrada: ${damaged.quantity} unidade(s) de ${damaged.productName} (${damaged.reason}).`,
  );

  console.log('Estoque atualizado:');
  console.table(
    (await inventoryService.listStock()).map((item) => ({
      ID: item.productId,
      Produto: item.productName,
      Categoria: item.category,
      Preço: formatCurrency(item.price),
      Estoque: item.quantity,
    })),
  );

  await expectError('Registrar saída maior que o estoque disponível', () =>
    inventoryService.removeStock(
      products.cable.id,
      1,
      'Tentativa de saída sem estoque',
    ),
  );

  await expectError('Registrar entrada em produto inexistente', () =>
    inventoryService.addStock({
      productId: 999_999,
      quantity: 1,
      reason: 'Teste de erro',
    }),
  );

  console.log('Últimas movimentações de estoque:');
  console.table(
    (await inventoryService.listMovements())
      .slice(0, 8)
      .map((movement) => ({
        ID: movement.id,
        Produto: movement.productName,
        Tipo: MOVEMENT_TYPE_LABELS[movement.type],
        Quantidade: movement.quantity,
        Motivo: movement.reason,
        Pedido: movement.orderId ?? '-',
        Data: formatDate(movement.createdAt),
      })),
  );
}

async function demonstrateOrders(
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

async function demonstratePayments(orders: DemoOrders): Promise<void> {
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

async function demonstrateReports(): Promise<void> {
  printTitle('6. RELATÓRIOS GERENCIAIS');

  console.log('Produtos com estoque disponível:');
  console.table(
    (await reportService.productsInStock()).map((item) => ({
      ID: item.productId,
      Produto: item.productName,
      Categoria: item.category,
      Preço: formatCurrency(item.price),
      Estoque: item.quantity,
    })),
  );

  console.log('Produtos sem estoque:');
  console.table(
    (await reportService.outOfStock()).map((item) => ({
      ID: item.productId,
      Produto: item.productName,
      Categoria: item.category,
      Preço: formatCurrency(item.price),
      Estoque: item.quantity,
    })),
  );

  console.log('Total de pedidos e valor gasto por cliente:');
  console.table(
    (await reportService.clientSpending()).map((item) => ({
      Cliente: item.clientName,
      Pedidos: item.orderCount,
      'Total gasto': formatCurrency(item.totalSpent),
    })),
  );

  console.log('Top 5 produtos por quantidade vendida (pedidos pagos):');
  console.table(
    (await reportService.productSales()).map((item) => ({
      Produto: item.productName,
      'Qtd. vendida': item.quantitySold,
      Receita: formatCurrency(item.revenue),
    })),
  );

  console.log('Pedidos pendentes de pagamento:');
  console.table(
    (await reportService.pendingPayments()).map((item) => ({
      Pedido: item.orderId,
      Cliente: item.clientName,
      Total: formatCurrency(item.total),
      Data: formatDate(item.createdAt),
    })),
  );

  const summary = await reportService.salesSummary();
  console.log(
    `Resumo de vendas: ${summary.paidOrders} pedido(s) pago(s) | Receita: ${formatCurrency(
      summary.totalRevenue,
    )} | Ticket médio: ${formatCurrency(summary.averageTicket)}.`,
  );

  console.log('Pedidos por status:');
  console.table(
    (await reportService.ordersByStatus()).map((item) => ({
      Status: ORDER_STATUS_LABELS[item.status],
      Pedidos: item.orderCount,
      'Valor total': formatCurrency(item.totalValue),
    })),
  );
}

async function main(): Promise<void> {
  console.log('==============================================================');
  console.log('                 VIRTUAL STORE MANAGER');
  console.log('     Node.js + TypeScript + PostgreSQL (pg)');
  console.log('==============================================================');

  try {
    const connection = await database.testConnection();
    console.log(
      `[OK] Conectado ao PostgreSQL ${connection.serverVersion} | banco: ${connection.database} | usuário: ${connection.user}`,
    );

    const clients = await demonstrateClients();
    const products = await demonstrateProducts();

    await demonstrateInventory(products);
    const orders = await demonstrateOrders(clients, products);
    await demonstratePayments(orders);
    await demonstrateReports();

    printTitle('DEMONSTRAÇÃO CONCLUÍDA COM SUCESSO');
    console.log(
      'Todas as operações foram executadas. Os erros acima foram capturados e tratados sem interromper a aplicação.',
    );
  } catch (error) {
    console.error('\n[FALHA FATAL] A demonstração foi interrompida.');
    console.error(getErrorMessage(error));
    console.error(
      'Verifique o .env, se o PostgreSQL está em execução e execute "npm run db:setup" para recriar as tabelas.',
    );
    process.exitCode = 1;
  } finally {
    await database.close();
    console.log('\nConexão com o banco encerrada.');
  }
}

void main();
