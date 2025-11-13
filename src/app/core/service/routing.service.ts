// src/app/core/service/routing.service.ts
import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { map } from 'rxjs/operators';
import { Observable } from 'rxjs';

import { RoutingStatus, Usage, UnitOfMeasure } from '../enum';
import { RoutingDto } from '../model/interfaces/routing.dto';
import { RoutingVM } from '../model/classes/routing.model';

/* ---------- API root ---------- */
const HOST = 'https://localhost:7286';
const ROOT = 'CMESManagement';
const ROUTING = `${HOST}/${ROOT}/Routing`;

/* ---------- Standardized API Response ---------- */
type ApiResponse<T> =
  | { succeeded: boolean; message?: string | null; statusCode?: number | string; data: T; errors?: any; meta?: any }
  | T;

const unwrap = <T>(res: ApiResponse<T>): T =>
  res && typeof res === 'object' && 'data' in (res as any)
    ? (res as any).data as T
    : (res as T);

/* ---------- Payloads (commandes POST/PUT) ---------- */
export type AddRoutingPayload = {
  description?: string | null;
  materialName: string;
  plantCode: string;

  usage: Usage;                 // enum (string-enum)
  status: RoutingStatus;        // enum (string-enum)

  fromLotSize: number;
  toLotSize: number;
  isMainRouting: boolean;

  unit: UnitOfMeasure;

  validFromUtc: string | Date;       // ISO string ou Date
  validToUtc?: string | Date | null; // ISO string / Date / null
};

export type UpdateRoutingPayload = AddRoutingPayload & {
  id: number;
  code: string; // immuable côté domaine (doit matcher l’existant)
};

/* ---------- Details shape (miroir C# GetSingleRoutingResponse) ---------- */
export interface GetSingleRoutingResponse {
  id: number;

  code: string;
  description?: string | null;

  materialName: string;
  plantCode: string;

  /** enums as strings from API; you can switch these to Usage/RoutingStatus if that endpoint returns enum literals */
  usage: Usage;
  status: RoutingStatus;

  fromLotSize: number;
  toLotSize: number;
  isMainRouting: boolean;

  /** NEW: unit coming from API */
  unit: UnitOfMeasure;

  validFromUtc: string;        // ISO
  validToUtc?: string | null;  // ISO | null

  createdDate: string;
  createdBy: string;
  lastModifiedDate: string;
  lastModifiedBy: string;

  operationCount: number;

  // Laisse "any" si tu n'as pas encore d'interface TS des opérations
  operations?: Array<any>;
}

/* ---------- Helpers ---------- */
const toIso = (v: string | Date | null | undefined) =>
  v == null ? null : (v instanceof Date ? v.toISOString() : v);

@Injectable({ providedIn: 'root' })
export class RoutingService {
  private http = inject(HttpClient);

  /* ===== LIST ===== */
  list(includeDetails = false): Observable<RoutingVM[]> {
    const url = `${ROUTING}/List`;
    return this.http.get<ApiResponse<RoutingDto[]>>(url).pipe(
      map(unwrap),
      map(dtos => Array.isArray(dtos) ? dtos.map(RoutingVM.fromDto) : [])
    );
  }

  /* ===== DETAILS BY ID (mappé vers VM) ===== */
  getById(id: number, includeDetails = true): Observable<RoutingVM> {
    const url = `${ROUTING}/${id}?includeDetails=${includeDetails}`;
    return this.http.get<ApiResponse<RoutingDto>>(url).pipe(
      map(unwrap),
      map(RoutingVM.fromDto)
    );
  }

  /* ===== DETAILS natifs (GetSingleRoutingResponse) ===== */
  getDetails(id: number): Observable<GetSingleRoutingResponse> {
    const url = `${ROUTING}/${id}?includeDetails=true`;
    return this.http.get<ApiResponse<GetSingleRoutingResponse>>(url).pipe(map(unwrap));
  }

  /* ===== DETAILS BY CODE ===== */
  getByCode(code: string, includeDetails = false): Observable<RoutingVM> {
    const url = `${ROUTING}/ByCode/${encodeURIComponent(code)}?includeDetails=${includeDetails}`;
    return this.http.get<ApiResponse<RoutingDto>>(url).pipe(
      map(unwrap),
      map(RoutingVM.fromDto)
    );
  }

  /* ===== EXISTS BY CODE (bool) ===== */
  existsByCode(code: string): Observable<boolean> {
    const url = `${ROUTING}/Exists/${encodeURIComponent(code)}`;
    return this.http.get<ApiResponse<boolean>>(url).pipe(
      map(unwrap),
      map(v => !!v)
    );
  }

  /* ===== GET ALL CODES ===== */
  getCodes(): Observable<string[]> {
    const url = `${ROUTING}/Codes`;
    return this.http.get<ApiResponse<string[]>>(url).pipe(
      map(unwrap),
      map(list => Array.isArray(list) ? list : [])
    );
  }

  /* ===== CREATE ===== */
  create(p: AddRoutingPayload): Observable<string> {
    const url = `${ROUTING}/Create`;
    const body = {
      description: p.description?.trim() ?? null,
      materialName: p.materialName?.trim(),
      plantCode: p.plantCode?.trim(),

      usage: p.usage,
      status: p.status,

      fromLotSize: +p.fromLotSize || 0,
      toLotSize: +p.toLotSize || 0,
      isMainRouting: !!p.isMainRouting,

      // NEW: send unit
      unit: p.unit,

      validFromUtc: toIso(p.validFromUtc) ?? new Date().toISOString(),
      validToUtc: toIso(p.validToUtc ?? null)
    };
    return this.http.post<ApiResponse<string>>(url, body).pipe(map(unwrap));
  }

  /* ===== UPDATE ===== */
  update(p: UpdateRoutingPayload): Observable<string> {
    const url = `${ROUTING}/Edit`;
    const body = {
      id: p.id,
      code: p.code?.trim(),                 // immuable (doit matcher)
      description: p.description?.trim() ?? null,
      materialName: p.materialName?.trim(), // immuable (doit matcher)
      plantCode: p.plantCode?.trim(),       // immuable (doit matcher)

      usage: p.usage,
      status: p.status,

      fromLotSize: +p.fromLotSize || 0,
      toLotSize: +p.toLotSize || 0,
      isMainRouting: !!p.isMainRouting,

      // NEW: send unit
      unit: p.unit,

      validFromUtc: toIso(p.validFromUtc) ?? new Date().toISOString(),
      validToUtc: toIso(p.validToUtc ?? null)
    };
    return this.http.put<ApiResponse<string>>(url, body).pipe(map(unwrap));
  }

  /* ===== DELETE ===== */
  delete(id: number): Observable<string> {
    const url = `${ROUTING}/${id}`;
    return this.http.delete<ApiResponse<string>>(url).pipe(map(unwrap));
  }

  /* ===== SEARCH (query/plant/material + pagination) ===== */
  search(params: {
    query?: string;
    plantCode?: string;
    materialName?: string;
    includeDetails?: boolean;
    skip?: number;
    take?: number;
  }): Observable<RoutingVM[]> {
    const q = new URLSearchParams();
    if (params.query) q.set('query', params.query);
    if (params.plantCode) q.set('plantCode', params.plantCode);
    if (params.materialName) q.set('materialName', params.materialName);
    q.set('includeDetails', String(params.includeDetails ?? false));
    q.set('skip', String(params.skip ?? 0));
    q.set('take', String(params.take ?? 100));

    const url = `${ROUTING}/Search?${q.toString()}`;
    return this.http.get<ApiResponse<RoutingDto[]>>(url).pipe(
      map(unwrap),
      map(dtos => Array.isArray(dtos) ? dtos.map(RoutingVM.fromDto) : [])
    );
  }

  /* ===== BY MATERIAL ===== */
  getByMaterial(materialName: string, includeDetails = false): Observable<RoutingVM[]> {
    const url = `${ROUTING}/ByMaterial/${encodeURIComponent(materialName)}?includeDetails=${includeDetails}`;
    return this.http.get<ApiResponse<RoutingDto[]>>(url).pipe(
      map(unwrap),
      map(dtos => Array.isArray(dtos) ? dtos.map(RoutingVM.fromDto) : [])
    );
  }

  /* ===== BY MATERIAL IN PLANT ===== */
  getByMaterialInPlant(materialName: string, plantCode: string, includeDetails = false): Observable<RoutingVM[]> {
    const url = `${ROUTING}/ByMaterial/${encodeURIComponent(materialName)}/Plant/${encodeURIComponent(plantCode)}?includeDetails=${includeDetails}`;
    return this.http.get<ApiResponse<RoutingDto[]>>(url).pipe(
      map(unwrap),
      map(dtos => Array.isArray(dtos) ? dtos.map(RoutingVM.fromDto) : [])
    );
  }

  /* ===== COUNT ALTERNATIVES ===== */
  getAlternativesCount(materialName: string, plantCode: string): Observable<number> {
    const url = `${ROUTING}/AlternativesCount/${encodeURIComponent(materialName)}/Plant/${encodeURIComponent(plantCode)}`;
    return this.http.get<ApiResponse<number>>(url).pipe(map(unwrap));
  }

  /* ===== Conversions pratiques VM <-> Dto (si besoin) ===== */
  toVM(dto: RoutingDto): RoutingVM { return RoutingVM.fromDto(dto); }
  toDto(vm: RoutingVM): RoutingDto { return vm.toDto(); }
}
