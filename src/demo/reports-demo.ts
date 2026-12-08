import { reportService } from '../reports';
import {
  ORDER_STATUS_LABELS,
  formatCurrency,
  formatDate,
  printTitle,
} from './presentation';

export async function demonstrateReports(): Promise<void> {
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
