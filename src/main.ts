import { database } from './database';
import { runDemo } from './demo';
import { getErrorMessage } from './errors';

/**
 * Ponto de entrada da aplicação.
 *
 * Responsabilidades: conectar ao PostgreSQL, executar o roteiro de
 * demonstração e encerrar a conexão. As operações de cada domínio ficam nos
 * módulos específicos em src/ e o roteiro de apresentação em src/demo/.
 */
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

    await runDemo();

    console.log(`\n${'='.repeat(78)}`);
    console.log('DEMONSTRAÇÃO CONCLUÍDA COM SUCESSO');
    console.log('='.repeat(78));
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
