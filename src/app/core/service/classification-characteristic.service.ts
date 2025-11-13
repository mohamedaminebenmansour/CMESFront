// src/app/core/service/classification-characteristic.service.ts
import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

import { ClassificationCharacteristicDto } from '../model/interfaces/classification-characteristic.dto';
import { ClassificationCharacteristicVM, isClassificationCharacteristicDto } from '../model/classes/classification-characteristic.model';

// ---------- API roots ----------
const HOST = 'https://localhost:7286';
const ROOT = 'CMESManagement';
const CC = `${HOST}/${ROOT}/ClassificationCharacteristic`;

// ---------- API wrapper ----------
type ApiResponse<T> =
  | { succeeded: boolean; message?: string | null; statusCode?: number | string; data: T; errors?: any; meta?: any }
  | T;

const unwrap = <T>(res: ApiResponse<T>): T =>
  res && typeof res === 'object' && 'data' in (res as any)
    ? (res as any).data as T
    : (res as T);

// ---------- Helpers ----------
const toIso = (v: Date | string | null | undefined) =>
  v == null ? null : (v instanceof Date ? v.toISOString() : v);
const bool = (v: boolean | null | undefined) => !!v;

// ---------- Payloads ----------
export type AddClassificationCharacteristicPayload = {
  classificationCode: string;
  characteristicCode: string;
  validFrom: Date | string;
  validTo?: Date | string | null;
  isPrimary: boolean;
};

export type UpdateClassificationCharacteristicPayload = {
  id: number;
  code: string; // read-only côté serveur (doit matcher)
  classificationCode: string; // immutable
  characteristicCode: string;  // immutable
  validFrom: Date | string;
  validTo?: Date | string | null;
  isPrimary: boolean;
};

// ========== Service ==========
@Injectable({ providedIn: 'root' })
export class ClassificationCharacteristicService {
  private http = inject(HttpClient);

  /* ===== LIST ===== */
  list(): Observable<ClassificationCharacteristicVM[]> {
    const url = `${CC}/List`;
    return this.http.get<ApiResponse<ClassificationCharacteristicDto[]>>(url).pipe(
      map(unwrap),
      map(dtos => (Array.isArray(dtos) ? dtos.filter(isClassificationCharacteristicDto).map(d => ClassificationCharacteristicVM.fromDto(d)) : []))
    );
  }

  /* ===== GET BY ID ===== */
  getById(id: number): Observable<ClassificationCharacteristicVM> {
    const url = `${CC}/${id}`;
    return this.http.get<ApiResponse<ClassificationCharacteristicDto>>(url).pipe(
      map(unwrap),
      map(d => ClassificationCharacteristicVM.safeFromDto(d))
    );
  }

  /* ===== GET BY CODE (AK) ===== */
  getByCode(code: string): Observable<ClassificationCharacteristicVM> {
    const url = `${CC}/ByCode/${encodeURIComponent(code)}`;
    return this.http.get<ApiResponse<ClassificationCharacteristicDto>>(url).pipe(
      map(unwrap),
      map(d => ClassificationCharacteristicVM.safeFromDto(d))
    );
  }

  /* ===== BY CLASSIFICATION ===== */
  byClassification(classificationCode: string): Observable<ClassificationCharacteristicVM[]> {
    const url = `${CC}/ByClassification/${encodeURIComponent(classificationCode)}`;
    return this.http.get<ApiResponse<ClassificationCharacteristicDto[]>>(url).pipe(
      map(unwrap),
      map(dtos => (Array.isArray(dtos) ? dtos.filter(isClassificationCharacteristicDto).map(d => ClassificationCharacteristicVM.fromDto(d)) : []))
    );
  }

  /* ===== BY CHARACTERISTIC ===== */
  byCharacteristic(characteristicCode: string): Observable<ClassificationCharacteristicVM[]> {
    const url = `${CC}/ByCharacteristic/${encodeURIComponent(characteristicCode)}`;
    return this.http.get<ApiResponse<ClassificationCharacteristicDto[]>>(url).pipe(
      map(unwrap),
      map(dtos => (Array.isArray(dtos) ? dtos.filter(isClassificationCharacteristicDto).map(d => ClassificationCharacteristicVM.fromDto(d)) : []))
    );
  }

  /* ===== PRIMARY FOR CLASSIFICATION ===== */
  primaryForClassification(classificationCode: string): Observable<ClassificationCharacteristicVM> {
    const url = `${CC}/${encodeURIComponent(classificationCode)}/Primary`;
    return this.http.get<ApiResponse<ClassificationCharacteristicDto>>(url).pipe(
      map(unwrap),
      map(d => ClassificationCharacteristicVM.safeFromDto(d))
    );
  }

  /* ===== ACTIVE FOR CLASSIFICATION AT (UTC) ===== */
  activeForClassificationAt(classificationCode: string, atUtc: Date | string): Observable<ClassificationCharacteristicVM[]> {
    const iso = atUtc instanceof Date ? atUtc.toISOString() : atUtc;
    const url = `${CC}/ByClassification/${encodeURIComponent(classificationCode)}/ActiveAt/${encodeURIComponent(iso)}`;
    return this.http.get<ApiResponse<ClassificationCharacteristicDto[]>>(url).pipe(
      map(unwrap),
      map(dtos => (Array.isArray(dtos) ? dtos.filter(isClassificationCharacteristicDto).map(d => ClassificationCharacteristicVM.fromDto(d)) : []))
    );
  }

  /* ===== ACTIVE FOR CHARACTERISTIC AT (UTC) ===== */
  activeForCharacteristicAt(characteristicCode: string, atUtc: Date | string): Observable<ClassificationCharacteristicVM[]> {
    const iso = atUtc instanceof Date ? atUtc.toISOString() : atUtc;
    const url = `${CC}/ByCharacteristic/${encodeURIComponent(characteristicCode)}/ActiveAt/${encodeURIComponent(iso)}`;
    return this.http.get<ApiResponse<ClassificationCharacteristicDto[]>>(url).pipe(
      map(unwrap),
      map(dtos => (Array.isArray(dtos) ? dtos.filter(isClassificationCharacteristicDto).map(d => ClassificationCharacteristicVM.fromDto(d)) : []))
    );
  }

  /* ===== EXACT LINK (ClassificationCode + CharacteristicCode) ===== */
  link(classificationCode: string, characteristicCode: string): Observable<ClassificationCharacteristicVM> {
    const url = `${CC}/ByClassification/${encodeURIComponent(classificationCode)}/ByCharacteristic/${encodeURIComponent(characteristicCode)}`;
    return this.http.get<ApiResponse<ClassificationCharacteristicDto>>(url).pipe(
      map(unwrap),
      map(d => ClassificationCharacteristicVM.safeFromDto(d))
    );
  }

  /* ===== SEARCH =====
     GET .../Search?query=&classificationCode=&characteristicCode=&isPrimary=&validOnUtc=&skip=&take=
  */
  search(opts: {
    query?: string;
    classificationCode?: string | null;
    characteristicCode?: string | null;
    isPrimary?: boolean | null;
    validOnUtc?: Date | string | null;
    skip?: number;
    take?: number;
  } = {}): Observable<ClassificationCharacteristicVM[]> {
    let params = new HttpParams();
    if (opts.query) params = params.set('query', opts.query);
    if (opts.classificationCode) params = params.set('classificationCode', opts.classificationCode);
    if (opts.characteristicCode) params = params.set('characteristicCode', opts.characteristicCode);
    if (typeof opts.isPrimary === 'boolean') params = params.set('isPrimary', String(bool(opts.isPrimary)));
    if (opts.validOnUtc) params = params.set('validOnUtc', opts.validOnUtc instanceof Date ? opts.validOnUtc.toISOString() : opts.validOnUtc);
    if (opts.skip != null) params = params.set('skip', String(opts.skip));
    if (opts.take != null) params = params.set('take', String(opts.take));

    const url = `${CC}/Search`;
    return this.http.get<ApiResponse<ClassificationCharacteristicDto[]>>(url, { params }).pipe(
      map(unwrap),
      map(dtos => (Array.isArray(dtos) ? dtos.filter(isClassificationCharacteristicDto).map(d => ClassificationCharacteristicVM.fromDto(d)) : []))
    );
  }

  /* ===== ALL CODES ===== */
  getCodes(): Observable<string[]> {
    const url = `${CC}/Codes`;
    return this.http.get<ApiResponse<string[]>>(url).pipe(
      map(unwrap),
      map(list => (Array.isArray(list) ? list : []))
    );
  }

  /* ===== CREATE ===== */
  create(p: AddClassificationCharacteristicPayload): Observable<string> {
    const url = `${CC}/Create`;
    const body = {
      classificationCode: p.classificationCode?.trim(),
      characteristicCode: p.characteristicCode?.trim(),
      validFrom: toIso(p.validFrom),
      validTo: toIso(p.validTo ?? null),
      isPrimary: bool(p.isPrimary),
    };
    return this.http.post<ApiResponse<string>>(url, body).pipe(map(unwrap));
  }

  /* ===== UPDATE ===== */
  update(p: UpdateClassificationCharacteristicPayload): Observable<string> {
    const url = `${CC}/Edit`;
    const body = {
      id: p.id,
      code: p.code?.trim(), // doit matcher la valeur existante (read-only côté service)
      classificationCode: p.classificationCode?.trim(), // immutable (vérifié côté serveur/validator)
      characteristicCode: p.characteristicCode?.trim(),  // immutable
      validFrom: toIso(p.validFrom),
      validTo: toIso(p.validTo ?? null),
      isPrimary: bool(p.isPrimary),
    };
    return this.http.put<ApiResponse<string>>(url, body).pipe(map(unwrap));
  }

  /* ===== DELETE ===== */
  delete(id: number): Observable<string> {
    const url = `${CC}/${id}`;
    return this.http.delete<ApiResponse<string>>(url).pipe(map(unwrap));
  }
}
