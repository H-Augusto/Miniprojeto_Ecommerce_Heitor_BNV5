import { database } from './database';
import { ConflictError, isPostgreSqlError, NotFoundError } from './errors';
import { Product, type ProductData } from './types';
import {
  ensureCurrency,
  ensureNonEmptyString,
  ensurePositiveNumber,
} from './validation';

interface ProductRow {
  id: number;
  name: string;
  category: string;
  price: number;
  stock_quantity: number;
  created_at: Date;
}

/**
 * Responsável pelo cadastro, consulta, atualização e remoção de produtos.
 *
 * A consulta faz JOIN com inventory para que o produto já seja devolvido com
 * a quantidade atual em estoque.
 */
export class ProductRepository {
  public async create(data: ProductData): Promise<Product> {
    const name = ensureNonEmptyString(data.name, 'nome');
    const category = ensureNonEmptyString(data.category, 'categoria');
    const price = ensureCurrency(data.price, 'preço');

    return database.withTransaction(async (client) => {
      const productResult = await client.query<{
        id: number;
        name: string;
        category: string;
        price: number;
        created_at: Date;
      }>(
        `INSERT INTO products (name, category, price)
         VALUES ($1, $2, $3)
         RETURNING id, name, category, price::float8 AS price, created_at`,
        [name, category, price],
      );

      const product = productResult.rows[0];
      if (!product) {
        throw new Error('Produto não retornado após a inserção.');
      }

      // Todo produto nasce com uma linha de estoque zerada. A entrada de
      // unidades é responsabilidade do inventory.ts.
      await client.query(
        `INSERT INTO inventory (product_id, quantity)
         VALUES ($1, 0)`,
        [product.id],
      );

      return new Product(
        product.id,
        product.name,
        product.category,
        Number(product.price),
        0,
        product.created_at,
      );
    });
  }

  public async findAll(): Promise<Product[]> {
    const result = await database.query<ProductRow>(
      `SELECT p.id,
              p.name,
              p.category,
              p.price::float8 AS price,
              i.quantity AS stock_quantity,
              p.created_at
       FROM products p
       INNER JOIN inventory i ON i.product_id = p.id
       ORDER BY p.name`,
    );

    return result.rows.map((row) => this.mapRow(row));
  }

  public async findById(id: number): Promise<Product> {
    const result = await database.query<ProductRow>(
      `SELECT p.id,
              p.name,
              p.category,
              p.price::float8 AS price,
              i.quantity AS stock_quantity,
              p.created_at
       FROM products p
       INNER JOIN inventory i ON i.product_id = p.id
       WHERE p.id = $1`,
      [id],
    );

    const row = result.rows[0];
    if (!row) {
      throw new NotFoundError('Produto', id);
    }

    return this.mapRow(row);
  }

  public async update(id: number, data: ProductData): Promise<Product> {
    const name = ensureNonEmptyString(data.name, 'nome');
    const category = ensureNonEmptyString(data.category, 'categoria');
    const price = ensurePositiveNumber(data.price, 'preço');

    const result = await database.query<ProductRow>(
      `WITH updated AS (
         UPDATE products
         SET name = $2, category = $3, price = $4, updated_at = NOW()
         WHERE id = $1
         RETURNING id, name, category, price, created_at
       )
       SELECT u.id,
              u.name,
              u.category,
              u.price::float8 AS price,
              i.quantity AS stock_quantity,
              u.created_at
       FROM updated u
       INNER JOIN inventory i ON i.product_id = u.id`,
      [id, name, category, price],
    );

    const row = result.rows[0];
    if (!row) {
      throw new NotFoundError('Produto', id);
    }

    return this.mapRow(row);
  }

  public async delete(id: number): Promise<void> {
    try {
      const result = await database.query<{ id: number }>(
        `DELETE FROM products
         WHERE id = $1
         RETURNING id`,
        [id],
      );

      if (result.rowCount === 0) {
        throw new NotFoundError('Produto', id);
      }
    } catch (error) {
      if (error instanceof NotFoundError) {
        throw error;
      }
      if (isPostgreSqlError(error) && error.code === '23503') {
        throw new ConflictError(
          `O produto ${id} possui pedidos e não pode ser removido.`,
        );
      }
      throw error;
    }
  }

  private mapRow(row: ProductRow | undefined): Product {
    if (!row) {
      throw new Error('Produto não retornado pela consulta.');
    }

    return new Product(
      row.id,
      row.name,
      row.category,
      Number(row.price),
      row.stock_quantity,
      row.created_at,
    );
  }
}

export const productRepository = new ProductRepository();
