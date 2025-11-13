// src/app/core/service/classification.service.ts
import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

import {
  ClassType,
  ProcurementType,
  ClassificationCategory,
  PriorityLevel,
} from '../enum';

import { ClassificationDto } from '../model/interfaces/classification.dto';
import { ClassificationVM } from '../model/classes/classification.model';

/* ---------- API roots ---------- */
const HOST = 'https://localhost:7286';
const ROOT = 'CMESManagement';
const CLASS = `${HOST}/${ROOT}/Classification`;

/* ---------- API wrapper ---------- */
type ApiResponse<T> =
  | { succeeded: boolean; message?: string | null; statusCode?: number | string; data: T; errors?: any; meta?: any }
  | T;

const unwrap = <T>(res: ApiResponse<T>): T =>
  res && typeof res === 'object' && 'data' in (res as any)
    ? ((res as any).data as T)
    : (res as T);

/* ---------- Helpers ---------- */
const toIso = (v: Date | string | null | undefined) =>
  v == null ? null : v instanceof Date ? v.toISOString() : v;

/* ---------- Payloads ---------- */
export type AddClassificationPayload = {
  code: string;
  description?: string | null;
  classType: ClassType;
  procurementType: ProcurementType;
  category: ClassificationCategory;
  priority: PriorityLevel;
  validityStartDate: Date | string;
  validityEndDate?: Date | string | null;
};

export type UpdateClassificationPayload = {
  id: number;
  code: string; // immuable côté service
  description?: string | null;
  classType: ClassType; // immuable côté service
  procurementType: ProcurementType;
  category: ClassificationCategory;
  priority: PriorityLevel;
  validityStartDate: Date | string;
  validityEndDate?: Date | string | null;
};

/* ---------- Material Links Type ---------- */
export interface MaterialLinkDto {
  materialName: string;
}

/* ---------- Service ---------- */
@Injectable({ providedIn: 'root' })
export class ClassificationService {
  private http = inject(HttpClient);

  /* ===== LIST ===== */
  list(): Observable<ClassificationVM[]> {
    const url = `${CLASS}/List`;
    return this.http.get<ApiResponse<ClassificationDto[]>>(url).pipe(
      map(unwrap),
      map(dtos => (Array.isArray(dtos) ? dtos.map(ClassificationVM.fromDto) : [])),
    );
  }

  /* ===== DETAILS ===== */
  getById(id: number): Observable<ClassificationVM> {
    const url = `${CLASS}/${id}`;
    return this.http.get<ApiResponse<ClassificationDto>>(url).pipe(
      map(unwrap),
      map(ClassificationVM.fromDto),
    );
  }

  getByCode(code: string): Observable<ClassificationVM> {
    const url = `${CLASS}/ByCode/${encodeURIComponent(code)}`;
    return this.http.get<ApiResponse<ClassificationDto>>(url).pipe(
      map(unwrap),
      map(ClassificationVM.fromDto),
    );
  }

  /* ===== FILTERS ===== */
  getByClassType(classType: ClassType): Observable<ClassificationVM[]> {
    const url = `${CLASS}/ByType/${encodeURIComponent(classType)}`;
    return this.http.get<ApiResponse<ClassificationDto[]>>(url).pipe(
      map(unwrap),
      map(dtos => (Array.isArray(dtos) ? dtos.map(ClassificationVM.fromDto) : [])),
    );
  }

  getActiveAt(atUtc: Date | string): Observable<ClassificationVM[]> {
    const iso = atUtc instanceof Date ? atUtc.toISOString() : atUtc;
    const url = `${CLASS}/ActiveAt/${encodeURIComponent(iso)}`;
    return this.http.get<ApiResponse<ClassificationDto[]>>(url).pipe(
      map(unwrap),
      map(dtos => (Array.isArray(dtos) ? dtos.map(ClassificationVM.fromDto) : [])),
    );
  }

  /* ===== SEARCH (alignée backend) ===== */
  search(opts: {
    query?: string;
    classType?: ClassType;
    procurementType?: ProcurementType;
    category?: ClassificationCategory;
    priority?: PriorityLevel;
    validOnUtc?: Date | string;
    skip?: number;
    take?: number;
  } = {}): Observable<ClassificationVM[]> {
    let params = new HttpParams();
    if (opts.query) params = params.set('query', opts.query);
    if (opts.classType) params = params.set('classType', String(opts.classType));
    if (opts.procurementType) params = params.set('procurementType', String(opts.procurementType));
    if (opts.category) params = params.set('category', String(opts.category));
    if (opts.priority) params = params.set('priority', String(opts.priority));
    if (opts.validOnUtc) {
      const iso = opts.validOnUtc instanceof Date ? opts.validOnUtc.toISOString() : opts.validOnUtc;
      params = params.set('validOnUtc', iso);
    }
    if (opts.skip != null) params = params.set('skip', String(opts.skip));
    if (opts.take != null) params = params.set('take', String(opts.take));

    const url = `${CLASS}/Search`;
    return this.http.get<ApiResponse<ClassificationDto[]>>(url, { params }).pipe(
      map(unwrap),
      map(dtos => (Array.isArray(dtos) ? dtos.map(ClassificationVM.fromDto) : [])),
    );
    }

  /* ===== CODES ===== */
  getCodes(): Observable<string[]> {
    const url = `${CLASS}/Codes`;
    return this.http.get<ApiResponse<string[]>>(url).pipe(
      map(unwrap),
      map(list => (Array.isArray(list) ? list : [])),
    );
  }

  /* ===== MATERIAL LINKS ===== */
  getMaterialLinks(classificationCode: string): Observable<MaterialLinkDto[]> {
    const url = `${CLASS}/${encodeURIComponent(classificationCode)}/Materials`;
    return this.http.get<ApiResponse<MaterialLinkDto[]>>(url).pipe(
      map(unwrap),
      map(list => (Array.isArray(list) ? list : [])),
    );
  }

  /* ===== CREATE ===== */
  create(p: AddClassificationPayload): Observable<string> {
    const url = `${CLASS}/Create`;
    const body = {
      code: p.code?.trim(),
      description: p.description?.trim() ?? null,
      classType: p.classType,
      procurementType: p.procurementType,
      category: p.category,
      priority: p.priority,
      validityStartDate: toIso(p.validityStartDate) ?? new Date().toISOString(),
      validityEndDate: toIso(p.validityEndDate ?? null),
    };
    return this.http.post<ApiResponse<string>>(url, body).pipe(map(unwrap));
  }

  /* ===== UPDATE ===== */
  update(p: UpdateClassificationPayload): Observable<string> {
    const url = `${CLASS}/Edit`;
    const body = {
      id: p.id,
      code: p.code?.trim(),
      description: p.description?.trim() ?? null,
      classType: p.classType,
      procurementType: p.procurementType,
      category: p.category,
      priority: p.priority,
      validityStartDate: toIso(p.validityStartDate) ?? new Date().toISOString(),
      validityEndDate: toIso(p.validityEndDate ?? null),
    };
    return this.http.put<ApiResponse<string>>(url, body).pipe(map(unwrap));
  }

  /* ===== DELETE ===== */
  delete(id: number): Observable<string> {
    const url = `${CLASS}/${id}`;
    return this.http.delete<ApiResponse<string>>(url).pipe(map(unwrap));
  }

  /* ===== Conversions pratiques ===== */
  toVM(dto: ClassificationDto): ClassificationVM { return ClassificationVM.fromDto(dto); }
  toDto(vm: ClassificationVM): ClassificationDto { return vm.toDto(); }
}
