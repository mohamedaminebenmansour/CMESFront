// src/app/core/service/routing-operation.service.ts
import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { map } from 'rxjs/operators';
import { Observable } from 'rxjs';

import { TimeUnit, UnitOfMeasure } from '../enum';
import { RoutingOperationDto } from '../model/interfaces/routing-operation.dto';
import { RoutingOperationVM } from '../model/classes/routing-operation.model';

/* ---------- API root ---------- */
const HOST = 'https://localhost:7286';
const ROOT = 'CMESManagement';
const OP   = `${HOST}/${ROOT}/RoutingOperation`;

/* ---------- Envelope ---------- */
type ApiResponse<T> =
  | { succeeded: boolean; message?: string | null; statusCode?: number | string; data: T; errors?: any; meta?: any }
  | T;

const unwrap = <T>(res: ApiResponse<T>): T =>
  (res && typeof res === 'object' && 'data' in (res as any))
    ? (res as any).data as T
    : (res as T);

/* ---------- Payloads (Commands) ---------- */
export type AddRoutingOperationPayload = {
  routingCode: string;
  workCenterName: string;

  operationNumber: string;
  description?: string | null;

  plantCode: string;

  sequence: number;

  setupTime: number;
  machineTime: number;
  laborTime: number;

  timeUnit: TimeUnit;
  baseQuantity: number;
  unitOfMeasure: UnitOfMeasure;
};

export type UpdateRoutingOperationPayload = {
  id: number;
  code: string ;

  // immuables (doivent matcher l’existant côté domaine/service)
  routingCode: string;
  operationNumber: string;
  plantCode: string;

  // modifiables
  workCenterName: string;
  description?: string | null;
  sequence: number;

  setupTime: number;
  machineTime: number;
  laborTime: number;

  timeUnit: TimeUnit;
  baseQuantity: number;
  unitOfMeasure: UnitOfMeasure;
};

@Injectable({ providedIn: 'root' })
export class RoutingOperationService {
  private http = inject(HttpClient);

  /* ===== LIST ===== */
  list(): Observable<RoutingOperationVM[]> {
    const url = `${OP}/List`;
    return this.http.get<ApiResponse<RoutingOperationDto[]>>(url).pipe(
      map(unwrap),
      map(dtos => Array.isArray(dtos) ? dtos.map(RoutingOperationVM.fromDto) : [])
    );
  }

  /* ===== BY ID ===== */
  getById(id: number): Observable<RoutingOperationVM> {
    const url = `${OP}/${id}`;
    return this.http.get<ApiResponse<RoutingOperationDto>>(url).pipe(
      map(unwrap),
      map(RoutingOperationVM.fromDto)
    );
  }

  /* ===== BY CODE ===== */
  getByCode(code: string): Observable<RoutingOperationVM> {
    const url = `${OP}/ByCode/${encodeURIComponent(code)}`;
    return this.http.get<ApiResponse<RoutingOperationDto>>(url).pipe(
      map(unwrap),
      map(RoutingOperationVM.fromDto)
    );
  }

  /* ===== BY ROUTING ===== */
  byRoutingCode(routingCode: string): Observable<RoutingOperationVM[]> {
    const url = `${OP}/ByRouting/${encodeURIComponent(routingCode)}`;
    return this.http.get<ApiResponse<RoutingOperationDto[]>>(url).pipe(
      map(unwrap),
      map(dtos => Array.isArray(dtos) ? dtos.map(RoutingOperationVM.fromDto) : [])
    );
  }

  /* ===== SEARCH ===== */
  search(params: {
    query?: string;
    routingCode?: string;
    workCenterName?: string;
    plantCode?: string;
    skip?: number;
    take?: number;
  }): Observable<RoutingOperationVM[]> {
    const q = new URLSearchParams();
    if (params.query) q.set('query', params.query);
    if (params.routingCode) q.set('routingCode', params.routingCode);
    if (params.workCenterName) q.set('workCenterName', params.workCenterName);
    if (params.plantCode) q.set('plantCode', params.plantCode);
    q.set('skip', String(params.skip ?? 0));
    q.set('take', String(params.take ?? 100));

    const url = `${OP}/Search?${q.toString()}`;
    return this.http.get<ApiResponse<RoutingOperationDto[]>>(url).pipe(
      map(unwrap),
      map(dtos => Array.isArray(dtos) ? dtos.map(RoutingOperationVM.fromDto) : [])
    );
  }

  /* ===== CODES ===== */
  getCodes(): Observable<string[]> {
    const url = `${OP}/Codes`;
    return this.http.get<ApiResponse<string[]>>(url).pipe(
      map(unwrap),
      map(list => Array.isArray(list) ? list : [])
    );
  }

  getCodesByRouting(routingCode: string): Observable<string[]> {
    const url = `${OP}/Codes/ByRouting/${encodeURIComponent(routingCode)}`;
    return this.http.get<ApiResponse<string[]>>(url).pipe(
      map(unwrap),
      map(list => Array.isArray(list) ? list : [])
    );
  }

  /* ===== CREATE ===== */
  create(p: AddRoutingOperationPayload): Observable<string> {
    const url = `${OP}/Create`;
    const body: AddRoutingOperationPayload = {
      ...p,
      routingCode: p.routingCode?.trim(),
      workCenterName: p.workCenterName?.trim(),
      plantCode: p.plantCode?.trim(),
      operationNumber: p.operationNumber?.trim(),
      description: p.description?.trim() ?? null,

      sequence: +p.sequence || 0,
      setupTime: +p.setupTime || 0,
      machineTime: +p.machineTime || 0,
      laborTime: +p.laborTime || 0,
      baseQuantity: +p.baseQuantity || 0
    };
    return this.http.post<ApiResponse<string>>(url, body).pipe(map(unwrap));
  }

  /* ===== UPDATE ===== */
  update(p: UpdateRoutingOperationPayload): Observable<string> {
    const url = `${OP}/Edit`;
    const body: UpdateRoutingOperationPayload = {
      ...p,
      routingCode: p.routingCode?.trim(),
      workCenterName: p.workCenterName?.trim(),
      plantCode: p.plantCode?.trim(),
      operationNumber: p.operationNumber?.trim(),
      description: p.description?.trim() ?? null,

      sequence: +p.sequence || 0,
      setupTime: +p.setupTime || 0,
      machineTime: +p.machineTime || 0,
      laborTime: +p.laborTime || 0,
      baseQuantity: +p.baseQuantity || 0
    };
    return this.http.put<ApiResponse<string>>(url, body).pipe(map(unwrap));
  }

  /* ===== DELETE ===== */
  delete(id: number): Observable<string> {
    const url = `${OP}/${id}`;
    return this.http.delete<ApiResponse<string>>(url).pipe(map(unwrap));
  }

  /* ====== Helpers UI optionnels ====== */

  /** Estime le temps total (setup + variable) pour une quantité Q selon la logique BaseQuantity. */
  estimateTotalTime(op: RoutingOperationVM, quantity: number): number {
    return op.totalTimeFor(quantity);
  }
}
