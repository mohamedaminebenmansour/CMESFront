// src/app/core/service/material.service.ts
import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { map, switchMap, catchError } from 'rxjs/operators';

import { MaterialDto } from '../model/interfaces/material.dto';
import { MaterialVM } from '../model/classes/material.model';
import {
  IndustrySector,
  ProcurementType,
  UnitOfMeasure,
  Status,
  MaterialType
} from '../enum';

/* ---------- API Roots ---------- */
const HOST = 'https://localhost:7286';
const ROOT = 'CMESManagement';
const MATERIAL = `${HOST}/${ROOT}/Material`;

/* ---------- API wrapper ---------- */
type ApiResponse<T> =
  | { succeeded: boolean; message?: string | null; statusCode?: number | string; data: T; errors?: any; meta?: any }
  | T;

const unwrap = <T>(res: ApiResponse<T>): T =>
  res && typeof res === 'object' && 'data' in (res as any)
    ? (res as any).data as T
    : (res as T);

/* ---------- Payloads ---------- */
export type AddMaterialPayload = {
  materialName: string;
  description?: string | null;
  processCode?: string | null;                 // ✅ remplace categoryName
  industrySector: IndustrySector;
  procurementType: ProcurementType;
  baseUnitOfMeasurement: UnitOfMeasure;
  materialStatus: Status;
  materialType: MaterialType;
  manufacturer?: string | null;
};

export type UpdateMaterialPayload = AddMaterialPayload & { id: number };

@Injectable({ providedIn: 'root' })
export class MaterialService {
  private http = inject(HttpClient);

  /* ========== READ ========== */

  /** Liste complète en VM (utilisée ailleurs dans l’app) */
  getAll(): Observable<MaterialVM[]> {
    const url = `${MATERIAL}/List`;
    return this.http.get<ApiResponse<MaterialDto[]>>(url).pipe(
      map(unwrap),
      map(dtos => (Array.isArray(dtos) ? dtos.map(MaterialVM.fromDto) : []))
    );
  }

  /** Variante DTO brute (utilisée par le fallback smart ci-dessous) */
  private getAllDto(): Observable<MaterialDto[]> {
    const url = `${MATERIAL}/List`;
    return this.http.get<ApiResponse<MaterialDto[]>>(url).pipe(
      map(unwrap),
      map(list => (Array.isArray(list) ? list : [])),
      catchError(() => of<MaterialDto[]>([]))
    );
  }

  getById(id: number): Observable<MaterialVM> {
    const url = `${MATERIAL}/${id}`;
    return this.http.get<ApiResponse<MaterialDto>>(url).pipe(
      map(unwrap),
      map(MaterialVM.fromDto)
    );
  }

  /**
   * GET /Material/Names
   * Filtrage optionnel: ?status=Active&types=FinishedProduct,SemiFinished,Scrap
   */
  getNamesFiltered(options?: { status?: Status; types?: MaterialType[] }): Observable<string[]> {
    let params = new HttpParams();
    if (options?.status) params = params.set('status', String(options.status));
    if (options?.types?.length) params = params.set('types', options.types.join(','));

    const url = `${MATERIAL}/Names`;
    return this.http.get<ApiResponse<string[]>>(url, { params }).pipe(
      map(unwrap),
      map((list: unknown) => (Array.isArray(list) ? list.filter((x): x is string => typeof x === 'string') : [])),
      catchError(() => of<string[]>([])) // → on déclenche le fallback si vide/erreur
    );
  }

  /** Version “smart” : essaie /Names, sinon retombe sur /List + filtre front */
  getActiveSfgFertScrapNamesSmart(): Observable<string[]> {
    return this.getNamesFiltered({
      status: Status.Active,
      types: [MaterialType.SemiFinished, MaterialType.FinishedProduct, MaterialType.Scrap],
    }).pipe(
      switchMap((list: string[]) => {
        if (Array.isArray(list) && list.length > 0) return of(list);
        // Fallback: /List (DTO) puis filtre côté front
        return this.getAllDto().pipe(
          map(dtos =>
            dtos
              .filter(d =>
                d.materialStatus === Status.Active &&
                (d.materialType === MaterialType.SemiFinished ||
                 d.materialType === MaterialType.FinishedProduct ||
                 d.materialType === MaterialType.Scrap)
              )
              .map(d => d.materialName)
          )
        );
      }),
      // dédoublonnage + tri
      map(names => Array.from(new Set((names ?? []).filter((n): n is string => typeof n === 'string' && n.length > 0)))
                       .sort((a, b) => a.localeCompare(b)))
    );
  }

  /** Ancienne méthode (reste dispo si tu la références déjà) */
  getActiveSfgFertScrapNames(): Observable<string[]> {
    return this.getNamesFiltered({
      status: Status.Active,
      types: [MaterialType.SemiFinished, MaterialType.FinishedProduct, MaterialType.Scrap],
    });
  }

  existsByName(name: string): Observable<boolean> {
    const url = `${MATERIAL}/Exists/${encodeURIComponent(name)}`;
    return this.http.get<ApiResponse<boolean>>(url).pipe(
      map(unwrap),
      map(v => !!v)
    );
  }

  /* ========== WRITE ========== */

  /** Create ([FromBody]) → JSON (pas FormData) */
  create(payload: AddMaterialPayload): Observable<string> {
    const url = `${MATERIAL}/Create`;
    const body: AddMaterialPayload = {
      ...payload,
      materialName: (payload.materialName ?? '').trim(),
      description: payload.description?.trim() || null,
      manufacturer: payload.manufacturer?.trim() || null,
      processCode: payload.processCode?.trim() || null,   // ✅ optionnel
    };
    return this.http.post<ApiResponse<string>>(url, body).pipe(map(unwrap));
  }

  /** Update ([FromBody]) */
  update(payload: UpdateMaterialPayload): Observable<string> {
    const url = `${MATERIAL}/Edit`;
    const body: UpdateMaterialPayload = {
      ...payload,
      materialName: (payload.materialName ?? '').trim(),
      description: payload.description?.trim() || null,
      manufacturer: payload.manufacturer?.trim() || null,
      processCode: payload.processCode?.trim() || null,
    };
    return this.http.put<ApiResponse<string>>(url, body).pipe(map(unwrap));
  }

  delete(id: number): Observable<string> {
    const url = `${MATERIAL}/${id}`;
    return this.http.delete<ApiResponse<string>>(url).pipe(map(unwrap));
  }
}
