import { clientRepository } from '../clients';
import { expectError, printTitle } from './presentation';
import type { DemoClients } from './types';

export async function demonstrateClients(): Promise<DemoClients> {
  printTitle('1. GERENCIAMENTO DE CLIENTES');

  const ana = await clientRepository.create({
    name: 'Ana Souza',
    email: 'ana.souza@email.com',
  });
  const bruno = await clientRepository.create({
    name: 'Bruno Lima',
    email: 'bruno.lima@email.com',
  });
  const carla = await clientRepository.create({
    name: 'Carla Mendes',
    email: 'carla.mendes@email.com',
  });

  console.log('Clientes cadastrados com sucesso:');
  console.table(
    [ana, bruno, carla].map((client) => ({
      ID: client.id,
      Nome: client.name,
      'E-mail': client.email,
    })),
  );

  const found = await clientRepository.findById(ana.id);
  console.log(
    `[OK] Consulta por ID: #${found.id} - ${found.name} <${found.email}>`,
  );

  const updated = await clientRepository.update(carla.id, {
    name: 'Carla Mendes Silva',
    email: 'carla.silva@email.com',
  });
  console.log(
    `[OK] Cliente atualizado: #${updated.id} - ${updated.name} <${updated.email}>`,
  );

  const temporary = await clientRepository.create({
    name: 'Cliente Temporário',
    email: 'temporario@email.com',
  });
  await clientRepository.delete(temporary.id);
  console.log(`[OK] Cliente temporário #${temporary.id} removido.`);

  const allClients = await clientRepository.findAll();
  console.log(`[OK] Listagem final: ${allClients.length} clientes.`);

  await expectError('Cadastrar cliente com e-mail duplicado', () =>
    clientRepository.create({
      name: 'Outra Ana',
      email: 'ANA.SOUZA@email.com',
    }),
  );

  await expectError('Consultar cliente inexistente', () =>
    clientRepository.findById(999_999),
  );

  return { ana, bruno, carla: updated };
}
