import { ValidationError } from './errors';
import { roundCurrency } from './types';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function ensureNonEmptyString(value: string, field: string): string {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new ValidationError(`O campo "${field}" é obrigatório.`);
  }
  return value.trim();
}

export function ensureValidEmail(value: string): string {
  const email = ensureNonEmptyString(value, 'e-mail').toLowerCase();
  if (!EMAIL_PATTERN.test(email)) {
    throw new ValidationError(`E-mail inválido: ${value}`);
  }
  return email;
}

export function ensurePositiveInteger(value: number, field: string): number {
  if (!Number.isInteger(value) || value <= 0) {
    throw new ValidationError(`O campo "${field}" deve ser um inteiro maior que zero.`);
  }
  return value;
}

export function ensurePositiveNumber(value: number, field: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    throw new ValidationError(`O campo "${field}" deve ser um número maior que zero.`);
  }
  return value;
}

export function ensureCurrency(value: number, field: string): number {
  return roundCurrency(ensurePositiveNumber(value, field));
}
