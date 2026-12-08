/**
 * Entidades, contratos e tipos compartilhados pela aplicação.
 *
 * As classes representam as entidades do domínio e concentram pequenos
 * comportamentos (como cálculo de subtotal). As interfaces representam os
 * formatos de entrada e os resultados das consultas SQL.
 */

// -----------------------------------------------------------------------------
// Enums
// -----------------------------------------------------------------------------

export enum OrderStatus {
  PENDING = 'PENDING',
  PAID = 'PAID',
  CANCELED = 'CANCELED',
}

export enum PaymentMethod {
  CARD = 'CARD',
  BOLETO = 'BOLETO',
  PIX = 'PIX',
}

export enum PaymentStatus {
  APPROVED = 'APPROVED',
  REFUNDED = 'REFUNDED',
}

export enum StockMovementType {
  IN = 'IN',
  OUT = 'OUT',
  CANCEL = 'CANCEL',
}

// -----------------------------------------------------------------------------
// Dados de entrada (contratos usados pelo main.ts e pelos serviços)
// -----------------------------------------------------------------------------

export interface ClientData {
  name: string;
  email: string;
}

export interface ProductData {
  name: string;
  category: string;
  price: number;
}

export interface OrderItemInput {
  productId: number;
  quantity: number;
}

export interface StockEntryInput {
  productId: number;
  quantity: number;
  reason: string;
}

// -----------------------------------------------------------------------------
// Entidades
// -----------------------------------------------------------------------------

export class Client {
  constructor(
    public readonly id: number,
    public name: string,
    public email: string,
    public readonly createdAt: Date = new Date(),
  ) {}
}

export class Product {
  constructor(
    public readonly id: number,
    public name: string,
    public category: string,
    public price: number,
    public stockQuantity: number,
    public readonly createdAt: Date = new Date(),
  ) {}

  public hasStock(quantity: number): boolean {
    return this.stockQuantity >= quantity;
  }
}

export class InventoryItem {
  constructor(
    public readonly productId: number,
    public readonly productName: string,
    public readonly category: string,
    public readonly price: number,
    public readonly quantity: number,
    public readonly updatedAt: Date,
  ) {}

  public get isAvailable(): boolean {
    return this.quantity > 0;
  }
}

export class StockMovement {
  constructor(
    public readonly id: number,
    public readonly productId: number,
    public readonly productName: string,
    public readonly type: StockMovementType,
    public readonly quantity: number,
    public readonly reason: string,
    public readonly orderId: number | null,
    public readonly createdAt: Date,
  ) {}
}

export class OrderItem {
  constructor(
    public readonly productId: number,
    public readonly productName: string,
    public readonly quantity: number,
    public readonly unitPrice: number,
  ) {}

  public get subtotal(): number {
    return roundCurrency(this.quantity * this.unitPrice);
  }
}

export class Order {
  constructor(
    public readonly id: number,
    public readonly clientId: number,
    public readonly clientName: string,
    public status: OrderStatus,
    public readonly total: number,
    public readonly createdAt: Date,
    public readonly items: OrderItem[] = [],
  ) {}

  public get isPaid(): boolean {
    return this.status === OrderStatus.PAID;
  }

  public get isCanceled(): boolean {
    return this.status === OrderStatus.CANCELED;
  }
}

export class Payment {
  constructor(
    public readonly id: number,
    public readonly orderId: number,
    public readonly method: PaymentMethod,
    public readonly amount: number,
    public status: PaymentStatus,
    public readonly paidAt: Date,
  ) {}
}

// -----------------------------------------------------------------------------
// Resultados dos relatórios
// -----------------------------------------------------------------------------

export interface StockReport {
  productId: number;
  productName: string;
  category: string;
  price: number;
  quantity: number;
}

export interface ClientSpendingReport {
  clientId: number;
  clientName: string;
  orderCount: number;
  totalSpent: number;
}

export interface ProductSalesReport {
  productId: number;
  productName: string;
  quantitySold: number;
  revenue: number;
}

export interface PendingPaymentReport {
  orderId: number;
  clientName: string;
  total: number;
  createdAt: Date;
}

export interface SalesSummary {
  paidOrders: number;
  totalRevenue: number;
  averageTicket: number;
}

export interface OrderStatusReport {
  status: OrderStatus;
  orderCount: number;
  totalValue: number;
}

// -----------------------------------------------------------------------------
// Utilidades de domínio
// -----------------------------------------------------------------------------

/**
 * Arredonda valores monetários para duas casas decimais.
 * O banco usa NUMERIC; ao ler, convertemos para number para facilitar a
 * exibição e os cálculos do domínio.
 */
export function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}
