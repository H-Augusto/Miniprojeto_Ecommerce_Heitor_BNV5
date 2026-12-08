// Script auxiliar para criar o banco e executar database/schema.sql.
// Uso: npm run db:setup
// Requer que o PostgreSQL esteja em execução e que o usuário do .env tenha
// permissão para criar banco de dados.
require('dotenv').config({ quiet: true });

const fs = require('node:fs');
const path = require('node:path');
const { Client } = require('pg');

const connection = {
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 5432),
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || undefined,
  ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : undefined,
};

const databaseName = process.env.DB_NAME || 'virtual_store_manager';

async function databaseExists(adminClient, name) {
  const result = await adminClient.query(
    'SELECT 1 FROM pg_database WHERE datname = $1',
    [name],
  );
  return result.rowCount > 0;
}

async function main() {
  const admin = new Client({ ...connection, database: 'postgres' });
  await admin.connect();

  try {
    if (!(await databaseExists(admin, databaseName))) {
      // O nome vem do .env e é validado antes de ser interpolado.
      if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(databaseName)) {
        throw new Error(`Nome de banco inválido: ${databaseName}`);
      }
      await admin.query(`CREATE DATABASE "${databaseName}"`);
      console.log(`Banco "${databaseName}" criado.`);
    } else {
      console.log(`Banco "${databaseName}" já existe.`);
    }
  } finally {
    await admin.end();
  }

  const client = new Client({ ...connection, database: databaseName });
  await client.connect();

  try {
    const schema = fs.readFileSync(
      path.join(__dirname, '..', 'database', 'schema.sql'),
      'utf8',
    );
    await client.query(schema);
    console.log('Estrutura criada/recriada com sucesso a partir de database/schema.sql.');
    console.log('Tabelas: clients, products, inventory, orders, order_items, payments, inventory_movements.');
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error('Falha ao preparar o banco de dados.');
  console.error(error.message);
  process.exitCode = 1;
});
