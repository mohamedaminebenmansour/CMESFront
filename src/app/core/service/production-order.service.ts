// src/app/core/service/production-order.service.ts
import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

import {
  UnitOfMeasure,
  ProductionOrderStatus,
} from '../enum';

import { ProductionOrderDto } from '../model/interfaces/production-order.dto';
import { ProductionOrderVM } from '../model/classes/production-order.model';

/* ---------- API roots ---------- */
const HOST = 'https://localhost:7286';
const ROOT = 'CMESManagement';
const PO = `${HOST}/${ROOT}/ProductionOrder`;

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

/* ---------- Payloads (calqués sur Add/Update*Command) ---------- */
export type AddProductionOrderPayload = {
  status: ProductionOrderStatus;

  plannedQuantity: number;
  unit: UnitOfMeasure;
  unitFactorToPv: number;
  producedQuantity?: number;

  plannedStartDate?: Date | string | null;
  plannedEndDate?: Date | string | null;
  actualStartDate?: Date | string | null;
  actualEndDate?: Date | string | null;

  priority: number;
  plantCode: string;
  remarks?: string | null;

  materialName: string;
  productionVersionCode: string;
  processCode: string;

  reference?: string | null;
  scrapAllowancePercent?: number | null;
};

export type UpdateProductionOrderPayload = {
  id: number;
  orderNumber?: string | null;

  status: ProductionOrderStatus;

  plannedQuantity: number;
  unit: UnitOfMeasure;
  unitFactorToPv: number;
  producedQuantity?: number;

  plannedStartDate?: Date | string | null;
  plannedEndDate?: Date | string | null;
  actualStartDate?: Date | string | null;
  actualEndDate?: Date | string | null;

  priority: number;
  plantCode: string;
  remarks?: string | null;

  // immuables côté service (doivent matcher l’existant)
  materialName: string;
  productionVersionCode: string;
  processCode: string;

  reference?: string | null;
  scrapAllowancePercent?: number | null;
};

/* ---------- Service ---------- */
@Injectable({ providedIn: 'root' })
export class ProductionOrderService {
  private http = inject(HttpClient);

  /* ===== LIST ===== */
  list(): Observable<ProductionOrderVM[]> {
    const url = `${PO}/List`;
    return this.http.get<ApiResponse<ProductionOrderDto[]>>(url).pipe(
      map(unwrap),
      map(dtos => (Array.isArray(dtos) ? dtos.map(ProductionOrderVM.fromDto) : []))
    );
  }

  /* ===== DETAILS ===== */
  getById(id: number): Observable<ProductionOrderVM> {
    const url = `${PO}/${id}`;
    return this.http.get<ApiResponse<ProductionOrderDto>>(url).pipe(
      map(unwrap),
      map(ProductionOrderVM.fromDto)
    );
  }

  getByOrderNumber(orderNumber: string): Observable<ProductionOrderVM> {
    const url = `${PO}/ByNumber/${encodeURIComponent(orderNumber)}`;
    return this.http.get<ApiResponse<ProductionOrderDto>>(url).pipe(
      map(unwrap),
      map(ProductionOrderVM.fromDto)
    );
  }

  /* ===== FILTERS ===== */
  byMaterial(materialName: string): Observable<ProductionOrderVM[]> {
    const url = `${PO}/ByMaterial/${encodeURIComponent(materialName)}`;
    return this.http.get<ApiResponse<ProductionOrderDto[]>>(url).pipe(
      map(unwrap),
      map(dtos => (Array.isArray(dtos) ? dtos.map(ProductionOrderVM.fromDto) : []))
    );
  }

  byPvCode(productionVersionCode: string): Observable<ProductionOrderVM[]> {
    const url = `${PO}/ByPv/${encodeURIComponent(productionVersionCode)}`;
    return this.http.get<ApiResponse<ProductionOrderDto[]>>(url).pipe(
      map(unwrap),
      map(dtos => (Array.isArray(dtos) ? dtos.map(ProductionOrderVM.fromDto) : []))
    );
  }

  byPlant(plantCode: string): Observable<ProductionOrderVM[]> {
    const url = `${PO}/ByPlant/${encodeURIComponent(plantCode)}`;
    return this.http.get<ApiResponse<ProductionOrderDto[]>>(url).pipe(
      map(unwrap),
      map(dtos => (Array.isArray(dtos) ? dtos.map(ProductionOrderVM.fromDto) : []))
    );
  }

  byProcess(processCode: string): Observable<ProductionOrderVM[]> {
    const url = `${PO}/ByProcess/${encodeURIComponent(processCode)}`;
    return this.http.get<ApiResponse<ProductionOrderDto[]>>(url).pipe(
      map(unwrap),
      map(dtos => (Array.isArray(dtos) ? dtos.map(ProductionOrderVM.fromDto) : []))
    );
  }

  /* ===== SEARCH ===== */
  search(opts: {
    query?: string;
    materialName?: string;
    productionVersionCode?: string;
    plantCode?: string;
    processCode?: string;
    status?: ProductionOrderStatus;
    skip?: number;
    take?: number;
  } = {}): Observable<ProductionOrderVM[]> {
    let params = new HttpParams();
    if (opts.query) params = params.set('query', opts.query);
    if (opts.materialName) params = params.set('materialName', opts.materialName);
    if (opts.productionVersionCode) params = params.set('productionVersionCode', opts.productionVersionCode);
    if (opts.plantCode) params = params.set('plantCode', opts.plantCode);
    if (opts.processCode) params = params.set('processCode', opts.processCode);
    if (opts.status) params = params.set('status', String(opts.status));
    if (opts.skip != null) params = params.set('skip', String(opts.skip));
    if (opts.take != null) params = params.set('take', String(opts.take));

    const url = `${PO}/Search`;
    return this.http.get<ApiResponse<ProductionOrderDto[]>>(url, { params }).pipe(
      map(unwrap),
      map(dtos => (Array.isArray(dtos) ? dtos.map(ProductionOrderVM.fromDto) : []))
    );
  }

  /* ===== ORDER NUMBERS ===== */
  getOrderNumbers(): Observable<string[]> {
    const url = `${PO}/OrderNumbers`;
    return this.http.get<ApiResponse<string[]>>(url).pipe(
      map(unwrap),
      map(list => (Array.isArray(list) ? list : []))
    );
  }

  /* ===== CREATE ===== */
  create(p: AddProductionOrderPayload): Observable<string> {
    const url = `${PO}/Create`;
    const body = {
      status: p.status,

      plannedQuantity: +p.plannedQuantity || 0,
      unit: p.unit,
      unitFactorToPv: +p.unitFactorToPv || 0,
      producedQuantity: +p.producedQuantity! || 0,

      plannedStartDate: toIso(p.plannedStartDate),
      plannedEndDate: toIso(p.plannedEndDate),
      actualStartDate: toIso(p.actualStartDate),
      actualEndDate: toIso(p.actualEndDate),

      priority: +p.priority || 1,
      plantCode: p.plantCode?.trim(),
      remarks: p.remarks?.trim() ?? null,

      materialName: p.materialName?.trim(),
      productionVersionCode: p.productionVersionCode?.trim(),
      processCode: p.processCode?.trim(),

      reference: p.reference?.trim() ?? null,
      scrapAllowancePercent: p.scrapAllowancePercent ?? null,
    };
    return this.http.post<ApiResponse<string>>(url, body).pipe(map(unwrap));
  }

  /* ===== UPDATE ===== */
  update(p: UpdateProductionOrderPayload): Observable<string> {
    const url = `${PO}/Edit`;
    const body = {
      id: p.id,
      orderNumber: p.orderNumber?.trim() ?? null,

      status: p.status,

      plannedQuantity: +p.plannedQuantity || 0,
      unit: p.unit,
      unitFactorToPv: +p.unitFactorToPv || 0,
      producedQuantity: +p.producedQuantity! || 0,

      plannedStartDate: toIso(p.plannedStartDate),
      plannedEndDate: toIso(p.plannedEndDate),
      actualStartDate: toIso(p.actualStartDate),
      actualEndDate: toIso(p.actualEndDate),

      priority: +p.priority || 1,
      plantCode: p.plantCode?.trim(),
      remarks: p.remarks?.trim() ?? null,

      // immuables (doivent matcher l’existant)
      materialName: p.materialName?.trim(),
      productionVersionCode: p.productionVersionCode?.trim(),
      processCode: p.processCode?.trim(),

      reference: p.reference?.trim() ?? null,
      scrapAllowancePercent: p.scrapAllowancePercent ?? null,
    };
    return this.http.put<ApiResponse<string>>(url, body).pipe(map(unwrap));
  }

  /* ===== DELETE ===== */
  delete(id: number): Observable<string> {
    const url = `${PO}/${id}`;
    return this.http.delete<ApiResponse<string>>(url).pipe(map(unwrap));
  }

  /* ===== Conversions optionnelles ===== */
  toVM(dto: ProductionOrderDto): ProductionOrderVM { return ProductionOrderVM.fromDto(dto); }
  toDto(vm: ProductionOrderVM): ProductionOrderDto { return vm.toDto(); }
}
