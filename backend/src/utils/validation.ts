import { AppError } from '../errors/AppError';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function requireNonEmptyString(value: unknown, fieldName: string, minLength = 1): string {
  const str = typeof value === 'string' ? value.trim() : '';
  if (str.length < minLength) {
    throw new AppError(
      minLength > 1
        ? `${fieldName} must be at least ${minLength} characters long`
        : `${fieldName} is required`,
      400
    );
  }
  return str;
}

export function requireValidEmail(value: unknown): string {
  const email = typeof value === 'string' ? value.trim().toLowerCase() : '';
  if (!EMAIL_REGEX.test(email)) {
    throw new AppError('A valid email address is required', 400);
  }
  return email;
}

export function requirePositiveInt(value: unknown, fieldName: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 1) {
    throw new AppError(`${fieldName} must be a whole number of at least 1`, 400);
  }
  return value;
}

export function requireNonNegativeNumber(value: unknown, fieldName: string): number {
  if (typeof value !== 'number' || Number.isNaN(value) || !Number.isFinite(value) || value < 0) {
    throw new AppError(`${fieldName} must be a non-negative number`, 400);
  }
  return value;
}

export function requireNonNegativeInt(value: unknown, fieldName: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
    throw new AppError(`${fieldName} must be a whole number of 0 or more`, 400);
  }
  return value;
}

export function requireValidIsoDate(value: unknown, fieldName: string): string {
  if (typeof value !== 'string' || !value.trim()) {
    throw new AppError(`${fieldName} is required`, 400);
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    throw new AppError(`${fieldName} must be a valid date and time`, 400);
  }
  return parsed.toISOString();
}
