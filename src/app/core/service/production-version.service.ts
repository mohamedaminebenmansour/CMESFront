// src/app/core/service/production-version.service.ts
import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { map } from 'rxjs/operators';
import { Observable } from 'rxjs';

import {
  Usage,
  RoutingStatus,
  UnitOfMeasure,
  ProcurementType,
} from '../enum';

import { ProductionVersionDto } from '../model/interfaces/production-version.dto';
import { ProductionVersionVM } from '../model/classes/production-version.model';

/* ---------- API root ---------- */
const HOST = 'https://localhost:7286';
const ROOT = 'CMESManagement';
const PV = `${HOST}/${ROOT}/ProductionVersion`;

/* ---------- Standardized API Response ---------- */
type ApiResponse<T> =
  | { succeeded: boolean; message?: string | null; statusCode?: number | string; data: T; errors?: any; meta?: any }
  | T;

const unwrap = <T>(res: ApiResponse<T>): T =>
  res && typeof res === 'object' && 'data' in (res as any)
    ? (res as any).data as T
    : (res as T);

/* ---------- Helpers ---------- */
const toIso = (v: string | Date | null | undefined) =>
  v == null ? null : (v instanceof Date ? v.toISOString() : v);

/* ---------- Payloads ---------- */
export type AddProductionVersionPayload = {
  // FKs textuelles (requis)
  materialName: string;
  bomHeaderNumber: string;
  routingCode: string;
  plantCode: string;

  // métier
  validFrom: string | Date;          // non-null
  validTo?: string | Date | null;

  fromLotSize: number;
  toLotSize: number;

  // enums
  status: RoutingStatus;
  priority?: number | null;
  usage: Usage;

  // ADD: côté API = ProcurementTypeOverride
  procurementTypeOverride?: ProcurementType | null;

  // UoM + facteurs
  unit: UnitOfMeasure;
  unitFactorToBom: number;
  unitFactorToRouting: number;
};

export type UpdateProductionVersionPayload = {
  // identifiant
  id: number;

  // code immuable (optionnel, s’il est envoyé il doit matcher l’existant)
  code?: string | null;

  // FKs immuables (doivent matcher l’existant)
  materialName: string;
  bomHeaderNumber: string;
  routingCode: string;
  plantCode: string;

  // métier
  validFrom: string | Date;          // non-null
  validTo?: string | Date | null;

  fromLotSize: number;
  toLotSize: number;

  // UoM + facteurs
  unit: UnitOfMeasure;
  unitFactorToBom: number;
  unitFactorToRouting: number;

  // enums
  status: RoutingStatus;
  priority?: number | null;
  usage: Usage;

  // UPDATE: côté API = ProcurementType (sans “Override”)
  procurementType?: ProcurementType | null;
};

/* ---------- Service ---------- */
@Injectable({ providedIn: 'root' })
export class ProductionVersionService {
  private http = inject(HttpClient);

  /* ===== LIST ===== */
  list(): Observable<ProductionVersionVM[]> {
    const url = `${PV}/List`;
    return this.http.get<ApiResponse<ProductionVersionDto[]>>(url).pipe(
      map(unwrap),
      map(dtos => Array.isArray(dtos) ? dtos.map(ProductionVersionVM.fromDto) : [])
    );
  }

  /* ===== DETAILS BY ID ===== */
  getById(id: number): Observable<ProductionVersionVM> {
    const url = `${PV}/${id}`;
    return this.http.get<ApiResponse<ProductionVersionDto>>(url).pipe(
      map(unwrap),
      map(ProductionVersionVM.fromDto)
    );
  }

  /* ===== DETAILS BY CODE ===== */
  getByCode(code: string): Observable<ProductionVersionVM> {
    const url = `${PV}/ByCode/${encodeURIComponent(code)}`;
    return this.http.get<ApiResponse<ProductionVersionDto>>(url).pipe(
      map(unwrap),
      map(ProductionVersionVM.fromDto)
    );
  }

  /* ===== EXISTS BY CODE ===== */
  existsByCode(code: string): Observable<boolean> {
    const url = `${PV}/Exists/${encodeURIComponent(code)}`;
    return this.http.get<ApiResponse<boolean>>(url).pipe(
      map(unwrap),
      map(v => !!v)
    );
  }

  /* ===== GET ALL CODES ===== */
  getCodes(): Observable<string[]> {
    const url = `${PV}/Codes`;
    return this.http.get<ApiResponse<string[]>>(url).pipe(
      map(unwrap),
      map(list => Array.isArray(list) ? list : [])
    );
  }

  /* ===== SEARCH ===== */
  search(params: {
    query?: string;
    materialName?: string;
    routingCode?: string;
    bomHeaderNumber?: string;
    plantCode?: string;
    skip?: number;
    take?: number;
  }): Observable<ProductionVersionVM[]> {
    let httpParams = new HttpParams();
    if (params.query) httpParams = httpParams.set('query', params.query);
    if (params.materialName) httpParams = httpParams.set('materialName', params.materialName);
    if (params.routingCode) httpParams = httpParams.set('routingCode', params.routingCode);
    if (params.bomHeaderNumber) httpParams = httpParams.set('bomHeaderNumber', params.bomHeaderNumber);
    if (params.plantCode) httpParams = httpParams.set('plantCode', params.plantCode);
    if (params.skip != null) httpParams = httpParams.set('skip', String(params.skip));
    if (params.take != null) httpParams = httpParams.set('take', String(params.take));

    const url = `${PV}/Search`;
    return this.http.get<ApiResponse<ProductionVersionDto[]>>(url, { params: httpParams }).pipe(
      map(unwrap),
      map(dtos => Array.isArray(dtos) ? dtos.map(ProductionVersionVM.fromDto) : [])
    );
  }

  /* ===== BY MATERIAL ===== */
  getByMaterial(materialName: string): Observable<ProductionVersionVM[]> {
    const url = `${PV}/ByMaterial/${encodeURIComponent(materialName)}`;
    return this.http.get<ApiResponse<ProductionVersionDto[]>>(url).pipe(
      map(unwrap),
      map(dtos => Array.isArray(dtos) ? dtos.map(ProductionVersionVM.fromDto) : [])
    );
  }

  /* ===== BY ROUTING ===== */
  getByRouting(routingCode: string): Observable<ProductionVersionVM[]> {
    const url = `${PV}/ByRouting/${encodeURIComponent(routingCode)}`;
    return this.http.get<ApiResponse<ProductionVersionDto[]>>(url).pipe(
      map(unwrap),
      map(dtos => Array.isArray(dtos) ? dtos.map(ProductionVersionVM.fromDto) : [])
    );
  }

  /* ===== BY BOM ===== */
  getByBom(bomHeaderNumber: string): Observable<ProductionVersionVM[]> {
    const url = `${PV}/ByBom/${encodeURIComponent(bomHeaderNumber)}`;
    return this.http.get<ApiResponse<ProductionVersionDto[]>>(url).pipe(
      map(unwrap),
      map(dtos => Array.isArray(dtos) ? dtos.map(ProductionVersionVM.fromDto) : [])
    );
  }

  /* ===== CREATE ===== */
  create(p: AddProductionVersionPayload): Observable<string> {
    const url = `${PV}/Create`;
    const body = {
      materialName: p.materialName?.trim(),
      bomHeaderNumber: p.bomHeaderNumber?.trim(),
      routingCode: p.routingCode?.trim(),
      plantCode: p.plantCode?.trim(),

      validFrom: toIso(p.validFrom) ?? new Date().toISOString(),
      validTo: toIso(p.validTo ?? null),

      fromLotSize: +p.fromLotSize || 0,
      toLotSize: +p.toLotSize || 0,

      status: p.status,
      priority: p.priority ?? null,
      usage: p.usage,

      // IMPORTANT: correspond à ton AddCommand côté API
      procurementTypeOverride: p.procurementTypeOverride ?? null,

      unit: p.unit,
      unitFactorToBom: +p.unitFactorToBom || 0,
      unitFactorToRouting: +p.unitFactorToRouting || 0,
    };
    return this.http.post<ApiResponse<string>>(url, body).pipe(map(unwrap));
  }

  /* ===== UPDATE ===== */
  update(p: UpdateProductionVersionPayload): Observable<string> {
    const url = `${PV}/Edit`; // si ton endpoint est /Update, remplace ici
    const body = {
      id: p.id,
      code: p.code?.trim() ?? null,                // immuable, si fourni doit matcher

      // FKs immuables (doivent matcher l’existant)
      materialName: p.materialName?.trim(),
      bomHeaderNumber: p.bomHeaderNumber?.trim(),
      routingCode: p.routingCode?.trim(),
      plantCode: p.plantCode?.trim(),

      validFrom: toIso(p.validFrom) ?? new Date().toISOString(),
      validTo: toIso(p.validTo ?? null),

      fromLotSize: +p.fromLotSize || 0,
      toLotSize: +p.toLotSize || 0,

      status: p.status,
      priority: p.priority ?? null,
      usage: p.usage,

      // IMPORTANT: correspond à UpdateProductionVersionCommand (Property = ProcurementType)
      procurementType: p.procurementType ?? null,

      unit: p.unit,
      unitFactorToBom: +p.unitFactorToBom || 0,
      unitFactorToRouting: +p.unitFactorToRouting || 0,
    };
    return this.http.put<ApiResponse<string>>(url, body).pipe(map(unwrap));
  }

  /* ===== DELETE ===== */
  delete(id: number): Observable<string> {
    const url = `${PV}/${id}`;
    return this.http.delete<ApiResponse<string>>(url).pipe(map(unwrap));
  }

  /* ===== Conversions pratiques VM<->DTO (optionnel) ===== */
  toVM(dto: ProductionVersionDto): ProductionVersionVM { return ProductionVersionVM.fromDto(dto); }
  toDto(vm: ProductionVersionVM): ProductionVersionDto { return vm.toDto(); }
}
