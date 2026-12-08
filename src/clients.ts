import { database } from './database';
import { ConflictError, isPostgreSqlError, NotFoundError } from './errors';
import { Client, type ClientData } from './types';
import { ensureNonEmptyString, ensureValidEmail } from './validation';

interface ClientRow {
  id: number;
  name: string;
  email: string;
  created_at: Date;
}

/**
 * Responsável pelo CRUD de clientes.
 */
export class ClientRepository {
  public async create(data: ClientData): Promise<Client> {
    const name = ensureNonEmptyString(data.name, 'nome');
    const email = ensureValidEmail(data.email);

    try {
      const result = await database.query<ClientRow>(
        `INSERT INTO clients (name, email)
         VALUES ($1, $2)
         RETURNING id, name, email, created_at`,
        [name, email],
      );

      return this.mapRow(result.rows[0]);
    } catch (error) {
      if (isPostgreSqlError(error) && error.code === '23505') {
        throw new ConflictError(`Já existe um cliente com o e-mail ${email}.`);
      }
      throw error;
    }
  }

  public async findAll(): Promise<Client[]> {
    const result = await database.query<ClientRow>(
      `SELECT id, name, email, created_at
       FROM clients
       ORDER BY name`,
    );

    return result.rows.map((row) => this.mapRow(row));
  }

  public async findById(id: number): Promise<Client> {
    const result = await database.query<ClientRow>(
      `SELECT id, name, email, created_at
       FROM clients
       WHERE id = $1`,
      [id],
    );

    const row = result.rows[0];
    if (!row) {
      throw new NotFoundError('Cliente', id);
    }

    return this.mapRow(row);
  }

  public async update(id: number, data: ClientData): Promise<Client> {
    const name = ensureNonEmptyString(data.name, 'nome');
    const email = ensureValidEmail(data.email);

    try {
      const result = await database.query<ClientRow>(
        `UPDATE clients
         SET name = $1, email = $2, updated_at = NOW()
         WHERE id = $3
         RETURNING id, name, email, created_at`,
        [name, email, id],
      );

      const row = result.rows[0];
      if (!row) {
        throw new NotFoundError('Cliente', id);
      }

      return this.mapRow(row);
    } catch (error) {
      if (error instanceof NotFoundError) {
        throw error;
      }
      if (isPostgreSqlError(error) && error.code === '23505') {
        throw new ConflictError(`Já existe um cliente com o e-mail ${email}.`);
      }
      throw error;
    }
  }

  public async delete(id: number): Promise<void> {
    try {
      const result = await database.query<{ id: number }>(
        `DELETE FROM clients
         WHERE id = $1
         RETURNING id`,
        [id],
      );

      if (result.rowCount === 0) {
        throw new NotFoundError('Cliente', id);
      }
    } catch (error) {
      if (error instanceof NotFoundError) {
        throw error;
      }
      if (isPostgreSqlError(error) && error.code === '23503') {
        throw new ConflictError(
          `O cliente ${id} possui pedidos e não pode ser removido.`,
        );
      }
      throw error;
    }
  }

  private mapRow(row: ClientRow | undefined): Client {
    if (!row) {
      throw new Error('Cliente não retornado pela consulta.');
    }

    return new Client(row.id, row.name, row.email, row.created_at);
  }
}

export const clientRepository = new ClientRepository();
