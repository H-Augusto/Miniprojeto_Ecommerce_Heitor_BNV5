import type { Client, Order, Product } from '../types';

export interface DemoClients {
  ana: Client;
  bruno: Client;
  carla: Client;
}

export interface DemoProducts {
  notebook: Product;
  mouse: Product;
  keyboard: Product;
  monitor: Product;
  cable: Product;
}

export interface DemoOrders {
  paidOrder: Order;
  canceledOrder: Order;
  pendingOrder: Order;
  secondPaidOrder: Order;
}
