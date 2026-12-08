import { productRepository } from '../products';
import { expectError, formatCurrency, printTitle } from './presentation';
import type { DemoProducts } from './types';

export async function demonstrateProducts(): Promise<DemoProducts> {
  printTitle('2. GERENCIAMENTO DE PRODUTOS');

  const notebook = await productRepository.create({
    name: 'Notebook',
    category: 'Informática',
    price: 3500,
  });
  const mouseCreated = await productRepository.create({
    name: 'Mouse',
    category: 'Periféricos',
    price: 80,
  });
  const keyboard = await productRepository.create({
    name: 'Teclado Mecânico',
    category: 'Periféricos',
    price: 150,
  });
  const monitor = await productRepository.create({
    name: 'Monitor 24 polegadas',
    category: 'Informática',
    price: 1200,
  });
  const cable = await productRepository.create({
    name: 'Cabo HDMI',
    category: 'Acessórios',
    price: 35,
  });

  const mouse = await productRepository.update(mouseCreated.id, {
    name: 'Mouse Sem Fio',
    category: 'Periféricos',
    price: 95,
  });

  console.log('Produtos cadastrados (todos iniciam com estoque zero):');
  console.table(
    [notebook, mouse, keyboard, monitor, cable].map((product) => ({
      ID: product.id,
      Nome: product.name,
      Categoria: product.category,
      Preço: formatCurrency(product.price),
      Estoque: product.stockQuantity,
    })),
  );

  const found = await productRepository.findById(notebook.id);
  console.log(
    `[OK] Consulta por ID: #${found.id} - ${found.name} (${formatCurrency(
      found.price,
    )})`,
  );

  console.log(
    `[OK] Produto atualizado: #${mouse.id} - ${mouse.name} por ${formatCurrency(
      mouse.price,
    )}`,
  );

  const temporary = await productRepository.create({
    name: 'Produto Temporário',
    category: 'Teste',
    price: 10,
  });
  await productRepository.delete(temporary.id);
  console.log(`[OK] Produto temporário #${temporary.id} removido.`);

  const allProducts = await productRepository.findAll();
  console.log(`[OK] Listagem final: ${allProducts.length} produtos.`);

  await expectError('Cadastrar produto com preço inválido', () =>
    productRepository.create({
      name: 'Produto Inválido',
      category: 'Teste',
      price: 0,
    }),
  );

  await expectError('Atualizar produto inexistente', () =>
    productRepository.update(999_999, {
      name: 'Inexistente',
      category: 'Teste',
      price: 10,
    }),
  );

  return { notebook, mouse, keyboard, monitor, cable };
}
