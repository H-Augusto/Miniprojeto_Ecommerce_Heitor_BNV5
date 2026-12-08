/**
 * Erros de negócio da aplicação.
 *
 * O main.ts captura esses erros e os transforma em mensagens amigáveis,
 * sem interromper o restante do roteiro de demonstração.
 */

export class AppError extends Error {
  constructor(
    message: string,
    public readonly code: string = 'APPLICATION_ERROR',
  ) {
    super(message);
    this.name = new.target.name;
  }
}

export class ValidationError extends AppError {
  constructor(message: string) {
    super(message, 'VALIDATION_ERROR');
  }
}

export class NotFoundError extends AppError {
  constructor(entity: string, identifier: number | string) {
    super(`${entity} não encontrado(a): ${identifier}`, 'NOT_FOUND');
  }
}

export class ConflictError extends AppError {
  constructor(message: string) {
    super(message, 'CONFLICT');
  }
}

interface PostgreSqlError {
  code?: string;
  constraint?: string;
  detail?: string;
}

export function isPostgreSqlError(error: unknown): error is PostgreSqlError {
  return error instanceof Error && 'code' in error;
}

export function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  return String(error);
}
