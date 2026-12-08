import { inventoryService } from '../inventory';
import {
  MOVEMENT_TYPE_LABELS,
  expectError,
  formatCurrency,
  formatDate,
  printTitle,
} from './presentation';
import type { DemoProducts } from './types';

export async function demonstrateInventory(
  products: DemoProducts,
): Promise<void> {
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

  const notebookStock = await inventoryService.getQuantity(
    products.notebook.id,
  );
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
