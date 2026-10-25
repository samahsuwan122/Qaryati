export class GeographyError extends Error {
  constructor(public status: number, public code: string, message: string) { super(message); }
}
export function positiveId(value: unknown): number {
  if (typeof value !== 'string' || !/^\d+$/.test(value) || !Number.isInteger(Number(value)) || Number(value) < 1 || Number(value) > 2147483647)
    throw new GeographyError(400, 'VALIDATION_ERROR', 'ID must be a positive PostgreSQL integer.');
  return Number(value);
}
export interface NameInput { name: string; language: string; name_type: string; source_id?: number | null; notes?: string | null }
export interface NeighborInput { related_village_id: number; relation_type: string; distance_km?: number | null; notes?: string | null }
export function geographyInput(body: unknown, kind: 'names' | 'neighbors', patch = false): Record<string, unknown> {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new GeographyError(400, 'VALIDATION_ERROR', 'Body must be an object.');
  const data = body as Record<string, unknown>;
  const required = patch ? [] : kind === 'names' ? ['name', 'language', 'name_type'] : ['related_village_id', 'relation_type'];
  const allowed = kind === 'names' ? ['name', 'language', 'name_type', 'source_id', 'notes'] : ['relation_type', 'distance_km', 'notes', ...(!patch ? ['related_village_id'] : [])];
  if (!Object.keys(data).length || Object.keys(data).some(k => !allowed.includes(k)) || required.some(k => !(k in data)))
    throw new GeographyError(400, 'VALIDATION_ERROR', 'Missing or unsupported fields.');
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(data)) {
    if (key === 'source_id' || key === 'related_village_id') {
      if (!(key === 'source_id' && value === null) && (typeof value !== 'number' || !Number.isInteger(value) || value < 1 || value > 2147483647))
        throw new GeographyError(400, 'VALIDATION_ERROR', `${key} must be a positive integer.`);
    } else if (key === 'distance_km') {
      if (value !== null && (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 999999.99 || Math.abs(value * 100 - Math.round(value * 100)) > 1e-7))
        throw new GeographyError(400, 'VALIDATION_ERROR', 'distance_km must be between 0 and 999999.99 with at most two decimal places.');
    } else if (!(key === 'notes' && value === null) && (typeof value !== 'string' || !value.trim())) {
      throw new GeographyError(400, 'VALIDATION_ERROR', `${key} must be a non-empty string.`);
    }
    result[key] = typeof value === 'string' ? value.trim() : value;
  }
  return result;
}
