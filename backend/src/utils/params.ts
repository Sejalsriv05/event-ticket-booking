import { AppError } from '../errors/AppError';

export function parsePositiveIntParam(rawValue: string, label: string): number {
  const parsed = Number(rawValue);
  if (!Number.isInteger(parsed) || parsed < 1) {
    throw new AppError(`Invalid ${label}`, 400);
  }
  return parsed;
}
