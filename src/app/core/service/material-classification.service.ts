// src/app/core/service/material-classification.service.ts
import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams, HttpErrorResponse } from '@angular/common/http';
import { Observable, of, throwError } from 'rxjs';
import { map, catchError } from 'rxjs/operators';

import { MaterialClassificationDto } from '../model/interfaces/material-classification.dto';
import { MaterialClassificationVM } from '../model/classes/material-classification.model';

/* ---------- API roots ---------- */
const HOST = 'https://localhost:7286';
const ROOT = 'CMESManagement';
const MC = `${HOST}/${ROOT}/MaterialClassification`;

/* ---------- API wrapper ---------- */
type ApiResponse<T> =
  | { succeeded: boolean; message?: string | null; statusCode?: number | string; data: T; errors?: any; meta?: any }
  | T;

const unwrap = <T>(res: ApiResponse<T>): T =>
  res && typeof res === 'object' && 'data' in (res as any)
    ? (res as any).data as T
    : (res as T);

/* ---------- Helpers ---------- */
const toIso = (v: Date | string | null | undefined) =>
  v == null ? null : (v instanceof Date ? v.toISOString() : v);

/* ---------- Payloads ---------- */
export type AddMaterialClassificationPayload = {
  materialName: string;
  classificationCode: string;
  validFrom: Date | string;
  validTo?: Date | string | null;
  isPrimary: boolean;
};

export type UpdateMaterialClassificationPayload = {
  id: number;
  code: string;                // requis et doit matcher côté serveur (lecture seule)
  materialName: string;        // immuable côté service
  classificationCode: string;  // immuable côté service
  validFrom: Date | string;
  validTo?: Date | string | null;
  isPrimary: boolean;
};

/* ---------- Service ---------- */
@Injectable({ providedIn: 'root' })
export class MaterialClassificationService {
  private http = inject(HttpClient);

  /* ===== LIST ===== */
  list(): Observable<MaterialClassificationVM[]> {
    const url = `${MC}/List`;
    return this.http.get<ApiResponse<MaterialClassificationDto[]>>(url).pipe(
      map(unwrap),
      map(dtos => (Array.isArray(dtos) ? dtos.map(MaterialClassificationVM.fromDto) : []))
    );
  }

  /* ===== DETAILS ===== */
  getById(id: number): Observable<MaterialClassificationVM> {
    const url = `${MC}/${id}`;
    return this.http.get<ApiResponse<MaterialClassificationDto>>(url).pipe(
      map(unwrap),
      map(MaterialClassificationVM.fromDto)
    );
  }

  getByCode(code: string): Observable<MaterialClassificationVM> {
    const url = `${MC}/ByCode/${encodeURIComponent(code)}`;
    return this.http.get<ApiResponse<MaterialClassificationDto>>(url).pipe(
      map(unwrap),
      map(MaterialClassificationVM.fromDto)
    );
  }

  /* ===== FILTERS ===== */
  byMaterial(materialName: string): Observable<MaterialClassificationVM[]> {
    const url = `${MC}/ByMaterial/${encodeURIComponent(materialName)}`;
    return this.http.get<ApiResponse<MaterialClassificationDto[]>>(url).pipe(
      map(unwrap),
      map(dtos => (Array.isArray(dtos) ? dtos.map(MaterialClassificationVM.fromDto) : []))
    );
  }

  byClassification(classificationCode: string): Observable<MaterialClassificationVM[]> {
    const url = `${MC}/ByClassification/${encodeURIComponent(classificationCode)}`;
    return this.http.get<ApiResponse<MaterialClassificationDto[]>>(url).pipe(
      map(unwrap),
      map(dtos => (Array.isArray(dtos) ? dtos.map(MaterialClassificationVM.fromDto) : []))
    );
  }

  /** Retourne le lien “primaire” pour un matériau, ou null si 404 */
  getPrimaryForMaterial(materialName: string): Observable<MaterialClassificationVM | null> {
    const url = `${MC}/${encodeURIComponent(materialName)}/Primary`;
    return this.http.get<ApiResponse<MaterialClassificationDto>>(url).pipe(
      map(unwrap),
      map(dto => dto ? MaterialClassificationVM.fromDto(dto) : null),
      catchError((err: HttpErrorResponse) =>
        err.status === 404 ? of(null) : throwError(() => err)
      )
    );
  }

  activeForMaterialAt(materialName: string, atUtc: Date | string): Observable<MaterialClassificationVM[]> {
    const iso = atUtc instanceof Date ? atUtc.toISOString() : atUtc;
    const url = `${MC}/${encodeURIComponent(materialName)}/ActiveAt/${encodeURIComponent(iso)}`;
    return this.http.get<ApiResponse<MaterialClassificationDto[]>>(url).pipe(
      map(unwrap),
      map(dtos => (Array.isArray(dtos) ? dtos.map(MaterialClassificationVM.fromDto) : []))
    );
  }

  activeForClassificationAt(classificationCode: string, atUtc: Date | string): Observable<MaterialClassificationVM[]> {
    const iso = atUtc instanceof Date ? atUtc.toISOString() : atUtc;
    const url = `${MC}/ByClassification/${encodeURIComponent(classificationCode)}/ActiveAt/${encodeURIComponent(iso)}`;
    return this.http.get<ApiResponse<MaterialClassificationDto[]>>(url).pipe(
      map(unwrap),
      map(dtos => (Array.isArray(dtos) ? dtos.map(MaterialClassificationVM.fromDto) : []))
    );
  }

  /* ===== SEARCH ===== */
  search(opts: {
    query?: string;
    materialName?: string;
    classificationCode?: string;
    isPrimary?: boolean;
    validOnUtc?: Date | string;
    skip?: number;
    take?: number;
  } = {}): Observable<MaterialClassificationVM[]> {
    let params = new HttpParams();
    if (opts.query) params = params.set('query', opts.query);
    if (opts.materialName) params = params.set('materialName', opts.materialName);
    if (opts.classificationCode) params = params.set('classificationCode', opts.classificationCode);
    if (typeof opts.isPrimary === 'boolean') params = params.set('isPrimary', String(opts.isPrimary));
    if (opts.validOnUtc) {
      const iso = opts.validOnUtc instanceof Date ? opts.validOnUtc.toISOString() : opts.validOnUtc;
      params = params.set('validOnUtc', iso);
    }
    if (opts.skip != null) params = params.set('skip', String(opts.skip));
    if (opts.take != null) params = params.set('take', String(opts.take));

    const url = `${MC}/Search`;
    return this.http.get<ApiResponse<MaterialClassificationDto[]>>(url, { params }).pipe(
      map(unwrap),
      map(dtos => (Array.isArray(dtos) ? dtos.map(MaterialClassificationVM.fromDto) : []))
    );
  }

  /* ===== CODES ===== */
  getCodes(): Observable<string[]> {
    const url = `${MC}/Codes`;
    return this.http.get<ApiResponse<string[]>>(url).pipe(
      map(unwrap),
      map(list => (Array.isArray(list) ? list : []))
    );
  }

  /* ===== CREATE ===== */
  create(p: AddMaterialClassificationPayload): Observable<string> {
    const url = `${MC}/Create`;
    const body = {
      materialName: p.materialName?.trim(),
      classificationCode: p.classificationCode?.trim(),
      validFrom: toIso(p.validFrom) ?? new Date().toISOString(),
      validTo: toIso(p.validTo ?? null),
      isPrimary: !!p.isPrimary,
    };
    return this.http.post<ApiResponse<string>>(url, body).pipe(map(unwrap));
  }

  /* ===== UPDATE ===== */
  update(p: UpdateMaterialClassificationPayload): Observable<string> {
    const url = `${MC}/Edit`;
    const body = {
      id: p.id,
      code: p.code?.trim(), // doit matcher la valeur stockée
      materialName: p.materialName?.trim(),           // immuable (contrôlé serveur)
      classificationCode: p.classificationCode?.trim(), // immuable (contrôlé serveur)
      validFrom: toIso(p.validFrom) ?? new Date().toISOString(),
      validTo: toIso(p.validTo ?? null),
      isPrimary: !!p.isPrimary,
    };
    return this.http.put<ApiResponse<string>>(url, body).pipe(map(unwrap));
  }

  /* ===== DELETE ===== */
  delete(id: number): Observable<string> {
    const url = `${MC}/${id}`;
    return this.http.delete<ApiResponse<string>>(url).pipe(map(unwrap));
  }

  /* ===== Conversions pratiques ===== */
  toVM(dto: MaterialClassificationDto): MaterialClassificationVM {
    return MaterialClassificationVM.fromDto(dto);
  }

  toDto(vm: MaterialClassificationVM): MaterialClassificationDto {
    return vm.toDto();
  }
}
