import { HttpParams } from '@angular/common/http';

/** Builds query parameters, skipping empty values so optional filters are simply left out. */
export function buildParams(values: Record<string, string | number | boolean | null | undefined>): HttpParams {
  let params = new HttpParams();
  for (const [key, value] of Object.entries(values)) {
    if (value !== null && value !== undefined && value !== '') {
      params = params.set(key, value);
    }
  }
  return params;
}
