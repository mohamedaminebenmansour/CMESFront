// src/app/core/service/process.service.ts
import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { map } from 'rxjs/operators';
import { Observable } from 'rxjs';

import { ProcessDto } from '../model/interfaces/process.dto';
import { ProcessVM } from '../model/classes/process.model';
import {
  Status,
  ProcessType,
  TimeUnit,
  Currency,
} from '../enum';

/* ---------- API Roots ---------- */
const HOST = 'https://localhost:7286';
const ROOT = 'CMESManagement';
const PROCESS = `${HOST}/${ROOT}/Process`;

/* ---------- API wrapper ---------- */
type ApiResponse<T> =
  | { succeeded: boolean; message?: string | null; statusCode?: number | string; data: T; errors?: any; meta?: any }
  | T;

const unwrap = <T>(res: ApiResponse<T>): T =>
  res && typeof res === 'object' && 'data' in (res as any)
    ? (res as any).data as T
    : (res as T);

/* ---------- Payloads ---------- */
export type AddProcessPayload = {
  code: string;
  name: string;
  description?: string | null;

  status: Status;
  processType: ProcessType;

  effectiveFrom?: string | null;  // ISO
  effectiveTo?: string | null;    // ISO

  timeUnit: TimeUnit;
  setupTime?: number | null;
  laborTime?: number | null;
  stdCycleTime?: number | null;

  currency: Currency;
  setupCost?: number | null;
  laborCost?: number | null;
  cycleCost?: number | null;
};

export type UpdateProcessPayload = AddProcessPayload & {
  id: number;
};

/* ---------- Helpers ---------- */
function toCreateBody(p: AddProcessPayload) {
  return {
    code: (p.code ?? '').trim(),
    name: (p.name ?? '').trim(),
    description: p.description?.trim() ?? null,

    status: p.status,
    processType: p.processType,

    effectiveFrom: p.effectiveFrom ?? null,
    effectiveTo: p.effectiveTo ?? null,

    timeUnit: p.timeUnit,
    setupTime: p.setupTime ?? null,
    laborTime: p.laborTime ?? null,
    stdCycleTime: p.stdCycleTime ?? null,

    currency: p.currency,
    setupCost: p.setupCost ?? null,
    laborCost: p.laborCost ?? null,
    cycleCost: p.cycleCost ?? null,
  };
}

function toUpdateBody(p: UpdateProcessPayload) {
  return { id: p.id, ...toCreateBody(p) };
}

/* ---------- Service ---------- */
@Injectable({ providedIn: 'root' })
export class ProcessService {
  private http = inject(HttpClient);

  /** Liste synthétique → VM mappées */
  getAll(): Observable<ProcessVM[]> {
    const url = `${PROCESS}/List`;
    return this.http.get<ApiResponse<ProcessDto[]>>(url).pipe(
      map(unwrap),
      map(dtos => (Array.isArray(dtos) ? dtos.map(ProcessVM.fromDto) : []))
    );
  }

  /** Détail par ID (includeDetails = true par défaut côté controller) */
  getById(id: number, includeDetails = true): Observable<ProcessVM> {
    const url = `${PROCESS}/${id}?includeDetails=${includeDetails}`;
    return this.http.get<ApiResponse<ProcessDto>>(url).pipe(
      map(unwrap),
      map(ProcessVM.fromDto)
    );
  }

  /** Détail par Code (AK) */
  getByCode(code: string, includeDetails = false): Observable<ProcessVM> {
    const url = `${PROCESS}/ByCode/${encodeURIComponent(code)}?includeDetails=${includeDetails}`;
    return this.http.get<ApiResponse<ProcessDto>>(url).pipe(
      map(unwrap),
      map(ProcessVM.fromDto)
    );
  }

  /** Existence par Code (AK) */
  existsByCode(code: string): Observable<boolean> {
    const url = `${PROCESS}/Exists/${encodeURIComponent(code)}`;
    return this.http.get<ApiResponse<boolean>>(url).pipe(
      map(unwrap),
      map(v => !!v)
    );
  }

  /** Tous les Codes (option: filtrer côté API par Status si tu ajoutes un paramètre) */
  getCodes(): Observable<string[]> {
    const url = `${PROCESS}/Codes`;
    return this.http.get<ApiResponse<string[]>>(url).pipe(
      map(unwrap),
      map(list => (Array.isArray(list) ? list : []))
    );
  }

  /** Recherche (si tu ajoutes un endpoint Search côté API) */
  search(opts: { query?: string; status?: Status; type?: ProcessType; skip?: number; take?: number } = {}) {
    let params = new HttpParams();
    if (opts.query) params = params.set('query', opts.query);
    if (opts.status) params = params.set('status', opts.status);
    if (opts.type) params = params.set('type', opts.type);
    if (opts.skip != null) params = params.set('skip', String(opts.skip));
    if (opts.take != null) params = params.set('take', String(opts.take));
    const url = `${PROCESS}/Search`;
    return this.http.get<ApiResponse<ProcessDto[]>>(url, { params }).pipe(
      map(unwrap),
      map(dtos => (Array.isArray(dtos) ? dtos.map(ProcessVM.fromDto) : []))
    );
  }

  /** Create → message backend */
  create(payload: AddProcessPayload): Observable<string> {
    const url = `${PROCESS}/Create`;
    return this.http.post<ApiResponse<string>>(url, toCreateBody(payload)).pipe(map(unwrap));
  }

  /** Update → message backend */
  update(payload: UpdateProcessPayload): Observable<string> {
    const url = `${PROCESS}/Edit`;
    return this.http.put<ApiResponse<string>>(url, toUpdateBody(payload)).pipe(map(unwrap));
  }

  /** Delete → message backend */
  delete(id: number): Observable<string> {
    const url = `${PROCESS}/${id}`;
    return this.http.delete<ApiResponse<string>>(url).pipe(map(unwrap));
  }
}
