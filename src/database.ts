import dotenv from 'dotenv';

dotenv.config({ quiet: true });
import {
  Pool,
  type PoolClient,
  type QueryResult,
  type QueryResultRow,
} from 'pg';

interface ConnectionInfo {
  database: string;
  user: string;
  serverVersion: string;
}

/**
 * Centraliza a conexão com o PostgreSQL.
 *
 * Toda a aplicação usa este singleton. As credenciais vêm do .env, nunca
 * ficam escritas no código-fonte.
 */
export class Database {
  private readonly pool: Pool;

  constructor() {
    this.pool = new Pool({
      host: process.env.DB_HOST ?? 'localhost',
      port: Number(process.env.DB_PORT ?? 5432),
      user: process.env.DB_USER ?? 'postgres',
      password: process.env.DB_PASSWORD ?? undefined,
      database: process.env.DB_NAME ?? 'virtual_store_manager',
      ssl:
        process.env.DB_SSL === 'true'
          ? { rejectUnauthorized: false }
          : undefined,
      max: 10,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
    });

    this.pool.on('error', (error) => {
      console.error('Erro inesperado na conexão com o PostgreSQL:', error);
    });
  }

  /**
   * Valida a conexão e retorna informações úteis para o terminal.
   */
  public async testConnection(): Promise<ConnectionInfo> {
    const result = await this.query<{
      database: string;
      user: string;
      server_version: string;
    }>(
      `SELECT current_database() AS database,
              current_user AS user,
              current_setting('server_version') AS server_version`,
    );

    const row = result.rows[0];
    if (!row) {
      throw new Error('Não foi possível obter informações da conexão.');
    }

    return {
      database: row.database,
      user: row.user,
      serverVersion: row.server_version,
    };
  }

  /**
   * Executa uma consulta parametrizada (evita SQL injection) e devolve o
   * resultado tipado.
   */
  public async query<T extends QueryResultRow = QueryResultRow>(
    text: string,
    values: readonly unknown[] = [],
  ): Promise<QueryResult<T>> {
    return this.pool.query<T>(text, values as unknown[]);
  }

  /**
   * Executa uma função dentro de uma transação.
   *
   * Se qualquer operação lançar erro, o ROLLBACK desfaz tudo. Isso é essencial
   * para pedidos: baixa de estoque e criação do pedido precisam ser atômicas.
   */
  public async withTransaction<T>(
    operation: (client: PoolClient) => Promise<T>,
  ): Promise<T> {
    const client = await this.pool.connect();

    try {
      await client.query('BEGIN');
      const result = await operation(client);
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  public async close(): Promise<void> {
    await this.pool.end();
  }
}

export const database = new Database();
