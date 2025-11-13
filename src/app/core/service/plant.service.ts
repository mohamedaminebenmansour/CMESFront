// src/app/core/service/plant.service.ts
import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { map } from 'rxjs';
import { Currency, TimeZoneId } from '../enum';            // ⬅️ ajoute TimeZoneId
import { PlantDto } from '../model/interfaces/plant.dto';
import { PlantVM } from '../model/classes/plant.model';

/* ---------- API root ---------- */
const HOST = 'https://localhost:7286';
const ROOT = 'CMESManagement';
const PLANT = `${HOST}/${ROOT}/Plant`;

/* ---------- Standardized API Response ---------- */
type ApiResponse<T> =
  | { succeeded: boolean; message?: string | null; statusCode?: number | string; data: T; errors?: any; meta?: any }
  | T;

function unwrap<T>(res: ApiResponse<T>): T {
  return (res && typeof res === 'object' && 'data' in (res as any))
    ? (res as any).data as T
    : (res as T);
}

/* ---------- Payloads (nouveau schéma) ---------- */
export type AddPlantPayload = {
  code: string;
  name: string;
  address?: string | null;
  city?: string | null;
  country?: string | null;
  currency: Currency;
  timeZoneId: TimeZoneId;     // ⬅️ enum
};

export type UpdatePlantPayload = {
  id: number;
  code: string;
  name: string;
  address?: string | null;
  city?: string | null;
  country?: string | null;
  currency: Currency;
  timeZoneId: TimeZoneId;     // ⬅️ enum
};

@Injectable({ providedIn: 'root' })
export class PlantService {
  private http = inject(HttpClient);

  /* ---------- LIST ---------- */
  getAll() {
    const url = `${PLANT}/List`;
    return this.http.get<ApiResponse<PlantDto[]>>(url).pipe(
      map(unwrap),
      map(dtos => Array.isArray(dtos) ? dtos.map(PlantVM.fromDto) : [])
    );
  }

  /* ---------- DETAILS (BY ID) ---------- */
  getById(id: number) {
    const url = `${PLANT}/${id}`;
    return this.http.get<ApiResponse<PlantDto>>(url).pipe(
      map(unwrap),
      map(PlantVM.fromDto)
    );
  }

  /* ---------- DETAILS (BY CODE) ---------- */
  getByCode(code: string, includeDetails = false) {
    const url = `${PLANT}/ByCode/${encodeURIComponent(code)}?includeDetails=${includeDetails}`;
    return this.http.get<ApiResponse<PlantDto>>(url).pipe(
      map(unwrap),
      map(PlantVM.fromDto)
    );
  }

  /* ---------- EXISTS (BY CODE) ---------- */
  existsByCode(code: string) {
    const url = `${PLANT}/Exists/${encodeURIComponent(code)}`;
    return this.http.get<ApiResponse<boolean>>(url).pipe(
      map(unwrap),
      map(v => !!v)
    );
  }

  /* ---------- GET ALL CODES ---------- */
  getCodes() {
    const url = `${PLANT}/Codes`;
    return this.http.get<ApiResponse<string[]>>(url).pipe(
      map(unwrap),
      map(list => Array.isArray(list) ? list : [])
    );
  }

  /* ---------- CREATE ---------- */
  create(p: AddPlantPayload) {
    const url = `${PLANT}/Create`;
    const body = {
      code: p.code?.trim(),
      name: p.name?.trim(),
      address: p.address?.trim() ?? null,
      city: p.city?.trim() ?? null,
      country: p.country?.trim() ?? null,
      currency: p.currency,
      timeZoneId: p.timeZoneId,     // ⬅️ enum envoyé tel quel
    };
    return this.http.post<ApiResponse<string>>(url, body).pipe(map(unwrap)); // => string (message)
  }

  /* ---------- UPDATE ---------- */
  update(p: UpdatePlantPayload) {
    const url = `${PLANT}/Edit`;
    const body = {
      id: p.id,
      code: p.code?.trim(),
      name: p.name?.trim(),
      address: p.address?.trim() ?? null,
      city: p.city?.trim() ?? null,
      country: p.country?.trim() ?? null,
      currency: p.currency,
      timeZoneId: p.timeZoneId,     // ⬅️ enum envoyé tel quel
    };
    return this.http.put<ApiResponse<string>>(url, body).pipe(map(unwrap)); // => string (message)
  }

  /* ---------- DELETE ---------- */
  delete(id: number) {
    const url = `${PLANT}/${id}`;
    return this.http.delete<ApiResponse<string>>(url).pipe(map(unwrap));
  }
}
