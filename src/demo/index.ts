import { demonstrateClients } from './clients-demo';
import { demonstrateInventory } from './inventory-demo';
import { demonstrateOrders } from './orders-demo';
import { demonstratePayments } from './payments-demo';
import { demonstrateProducts } from './products-demo';
import { demonstrateReports } from './reports-demo';

/**
 * Orquestra o roteiro de demonstração na ordem definida pelo projeto.
 */
export async function runDemo(): Promise<void> {
  const clients = await demonstrateClients();
  const products = await demonstrateProducts();

  await demonstrateInventory(products);
  const orders = await demonstrateOrders(clients, products);
  await demonstratePayments(orders);
  await demonstrateReports();
}
