// src/app/core/service/work-center.service.ts
import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { map } from 'rxjs/operators';
import { Observable } from 'rxjs';

import { WorkCenterDto } from '../model/interfaces/work-center.dto';
import { WorkCenterVM } from '../model/classes/work-center.model';

import {
  WorkCenterCategory,
  WorkCenterTimeCategory,
  WorkCenterFunctionality,
  TimeUnit,
  Currency,
  Status,
} from '../enum';

/* ================= API ROOTS ================= */
const HOST = 'https://localhost:7286';
const ROOT = 'CMESManagement';
const WC = `${HOST}/${ROOT}/WorkCenter`;

/* ================= API RESPONSE WRAPPER ================= */
type ApiResponse<T> =
  | { succeeded: boolean; message?: string | null; statusCode?: number | string; data: T; errors?: any; meta?: any }
  | T;

const unwrap = <T>(res: ApiResponse<T>): T =>
  res && typeof res === 'object' && 'data' in (res as any)
    ? (res as any).data as T
    : (res as T);

/* ================= PAYLOADS ================= */
export type AddWorkCenterPayload = {
  plantCode: string; // ✅ string FK vers Plant.Code
  name: string;
  description?: string | null;

  category: WorkCenterCategory;
  timeCategory: WorkCenterTimeCategory;

  timeUnit: TimeUnit;
  setupTime: number;
  machineTime: number;
  laborTime: number;

  machineCost: number;
  setupCost: number;
  laborCost: number;

  currency: Currency;
  status: Status;
  functionality?: WorkCenterFunctionality | null;
};

export type UpdateWorkCenterPayload = AddWorkCenterPayload & {
  id: number;
};

/* ================= HELPERS ================= */
function baseWritableBody(d: WorkCenterDto) {
  return {
    plantCode: d.plantCode,
    name: (d.name ?? '').trim(),
    description: d.description?.trim() || null,

    category: d.category,
    timeCategory: d.timeCategory,
    timeUnit: d.timeUnit,

    setupTime: +d.setupTime || 0,
    machineTime: +d.machineTime || 0,
    laborTime: +d.laborTime || 0,

    machineCost: +d.machineCost || 0,
    setupCost: +d.setupCost || 0,
    laborCost: +d.laborCost || 0,

    currency: d.currency,
    status: d.status,
    functionality: d.functionality ?? null,
  };
}

function toCreateBody(d: WorkCenterDto) { return baseWritableBody(d); }
function toUpdateBody(d: WorkCenterDto) { return { id: d.id, ...baseWritableBody(d) }; }

function vmToCreateBody(vm: WorkCenterVM) { return toCreateBody(vm.toDto()); }
function vmToUpdateBody(vm: WorkCenterVM) { return toUpdateBody(vm.toDto()); }

/* ================= SERVICE ================= */
@Injectable({ providedIn: 'root' })
export class WorkCenterService {
  private http = inject(HttpClient);

  list(): Observable<WorkCenterVM[]> {
    return this.http.get<ApiResponse<WorkCenterDto[]>>(`${WC}/List`).pipe(
      map(unwrap),
      map(dtos => Array.isArray(dtos) ? dtos.map(WorkCenterVM.fromDto) : [])
    );
  }

  getById(id: number): Observable<WorkCenterVM> {
    return this.http.get<ApiResponse<WorkCenterDto>>(`${WC}/${id}`).pipe(
      map(unwrap),
      map(WorkCenterVM.fromDto)
    );
  }

  getByName(name: string, includeDetails = false): Observable<WorkCenterVM> {
    return this.http.get<ApiResponse<WorkCenterDto>>(
      `${WC}/ByName/${encodeURIComponent(name)}?includeDetails=${includeDetails}`
    ).pipe(map(unwrap), map(WorkCenterVM.fromDto));
  }

  existsByName(name: string): Observable<boolean> {
    return this.http.get<ApiResponse<boolean>>(`${WC}/Exists/${encodeURIComponent(name)}`)
      .pipe(map(unwrap), map(v => !!v));
  }

  getNames(): Observable<string[]> {
    return this.http.get<ApiResponse<string[]>>(`${WC}/Names`)
      .pipe(map(unwrap), map(list => Array.isArray(list) ? list : []));
  }

  createFromDto(dto: WorkCenterDto): Observable<string> {
    return this.http.post<ApiResponse<string>>(`${WC}/Create`, toCreateBody(dto)).pipe(map(unwrap));
  }

  createFromVM(vm: WorkCenterVM): Observable<string> {
    return this.http.post<ApiResponse<string>>(`${WC}/Create`, vmToCreateBody(vm)).pipe(map(unwrap));
  }

  /** ✅ payload avec plantCode */
  create(payload: AddWorkCenterPayload): Observable<string> {
    const body: AddWorkCenterPayload = {
      ...payload,
      name: (payload.name ?? '').trim(),
      description: payload.description?.trim() || null,
      setupTime: +payload.setupTime || 0,
      machineTime: +payload.machineTime || 0,
      laborTime: +payload.laborTime || 0,
      machineCost: +payload.machineCost || 0,
      setupCost: +payload.setupCost || 0,
      laborCost: +payload.laborCost || 0,
      functionality: payload.functionality ?? null,
    };
    return this.http.post<ApiResponse<string>>(`${WC}/Create`, body).pipe(map(unwrap));
  }

  updateFromDto(dto: WorkCenterDto): Observable<string> {
    return this.http.put<ApiResponse<string>>(`${WC}/Edit`, toUpdateBody(dto)).pipe(map(unwrap));
  }

  updateFromVM(vm: WorkCenterVM): Observable<string> {
    return this.http.put<ApiResponse<string>>(`${WC}/Edit`, vmToUpdateBody(vm)).pipe(map(unwrap));
  }

  /** ✅ payload avec plantCode */
  update(payload: UpdateWorkCenterPayload): Observable<string> {
    const body: UpdateWorkCenterPayload = {
      ...payload,
      name: (payload.name ?? '').trim(),
      description: payload.description?.trim() || null,
      setupTime: +payload.setupTime || 0,
      machineTime: +payload.machineTime || 0,
      laborTime: +payload.laborTime || 0,
      machineCost: +payload.machineCost || 0,
      setupCost: +payload.setupCost || 0,
      laborCost: +payload.laborCost || 0,
      functionality: payload.functionality ?? null,
    };
    return this.http.put<ApiResponse<string>>(`${WC}/Edit`, body).pipe(map(unwrap));
  }

  delete(id: number): Observable<string> {
    return this.http.delete<ApiResponse<string>>(`${WC}/${id}`).pipe(map(unwrap));
  }

  toVM(dto: WorkCenterDto): WorkCenterVM {
    const d: WorkCenterDto = {
      ...dto,
      name: (dto.name ?? '').trim(),
      description: dto.description?.trim() || null,
      setupTime: +dto.setupTime || 0,
      machineTime: +dto.machineTime || 0,
      laborTime: +dto.laborTime || 0,
      machineCost: +dto.machineCost || 0,
      setupCost: +dto.setupCost || 0,
      laborCost: +dto.laborCost || 0,
      workCenterCapacityCount: dto.workCenterCapacityCount ?? 0,
      routingOperationCount: dto.routingOperationCount ?? 0,
    };
    return WorkCenterVM.fromDto(d);
  }
}
