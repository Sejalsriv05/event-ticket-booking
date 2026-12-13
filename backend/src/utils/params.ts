import { AppError } from '../errors/AppError';

export function parsePositiveIntParam(
  rawValue: string | string[] | undefined,
  label: string
): number {
  const str = Array.isArray(rawValue) ? rawValue[0] : rawValue;
  const parsed = Number(str);
  if (!str || !Number.isInteger(parsed) || parsed < 1) {
    throw new AppError(`Invalid ${label}`, 400);
  }
  return parsed;
}
