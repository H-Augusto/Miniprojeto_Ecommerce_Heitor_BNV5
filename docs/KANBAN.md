# Kanban — Virtual Store Manager

Board simples versionado junto com o projeto. Também pode ser copiado para o GitHub Projects, Trello ou outra ferramenta.

## Backlog / próximos passos

| Tarefa | Responsável | Observação |
| --- | --- | --- |
| Gravar vídeo de apresentação | Heitor Augusto | Seguir `docs/ROTEIRO_VIDEO.md` |
| Publicar vídeo (YouTube não listado, Drive ou similar) | Heitor Augusto | Inserir o link no README e no AVA |
| Preencher o link do Kanban no README | Heitor Augusto | Este arquivo pode ser usado como referência |
| Entregar no AVA | Heitor Augusto | Enviar link do repositório e do vídeo |

## Em andamento

| Tarefa | Responsável | Branch |
| --- | --- | --- |
| — | — | — |

## Concluído

| Tarefa | Responsável | Evidência |
| --- | --- | --- |
| Estrutura base do projeto (Node, TypeScript, `pg`, `dotenv`) | Heitor Augusto | `feat/setup` |
| Script SQL do banco e relacionamentos | Heitor Augusto | `feat/setup`, `database/schema.sql` |
| CRUD de clientes | Heitor Augusto | `feat/clients`, `src/clients.ts` |
| CRUD de produtos | Heitor Augusto | `feat/products`, `src/products.ts` |
| Controle de estoque e movimentações | Heitor Augusto | `feat/inventory`, `src/inventory.ts` |
| Pedidos, baixa de estoque e cancelamento | Heitor Augusto | `feat/orders`, `src/orders.ts` |
| Pagamentos | Heitor Augusto | `feat/payments`, `src/payment.ts` |
| Relatórios gerenciais com SQL relacional | Heitor Augusto | `feat/reports`, `src/reports.ts` |
| Roteiro de demonstração no `main.ts` | Heitor Augusto | `feat/demo`, `src/main.ts` |
| Refatoração do roteiro em módulos de demonstração | Heitor Augusto | `refactor/demo-modules`, `src/demo/` |
| README e documentação | Heitor Augusto | `feat/docs`, `README.md` |
| Roteiro do vídeo e decisões técnicas | Heitor Augusto | `feat/docs`, `docs/ROTEIRO_VIDEO.md` |

## Fluxo utilizado

```text
main
  └── develop
        ├── feat/setup
        ├── feat/clients
        ├── feat/products
        ├── feat/inventory
        ├── feat/orders
        ├── feat/payments
        ├── feat/reports
        ├── feat/demo
        ├── feat/docs
        ├── docs/kanban
        └── refactor/demo-modules
```

Cada funcionalidade foi desenvolvida em sua branch, commitada com mensagem semântica e integrada na `develop` por meio de merge. Ao final, a `develop` foi integrada na `main`.
