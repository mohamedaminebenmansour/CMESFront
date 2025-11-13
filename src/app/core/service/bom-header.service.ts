import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { map } from 'rxjs';
import { Status, UnitOfMeasure, BomVariant } from '../enum';
import { BomHeaderDto } from '../model/interfaces/bom-header.dto';
import { BomHeaderVM } from '../model/classes/bom-header.model';

const HOST = 'https://localhost:7286';
const ROOT = 'CMESManagement';
const BOM  = `${HOST}/${ROOT}/BomHeader`;

type ApiResponse<T> =
  | { succeeded: boolean; message?: string | null; statusCode?: number | string; data: T; errors?: any; meta?: any }
  | T;

function unwrap<T>(res: ApiResponse<T>): T {
  return (res && typeof res === 'object' && 'data' in (res as any))
    ? (res as any).data as T
    : (res as T);
}

/* ---------- Payloads ---------- */
export type AddBomHeaderPayload = {
  description?: string | null;
  bomStatus: Status;
  unit: UnitOfMeasure;
  baseQuantity: number;
  variant: BomVariant;
  validFrom: string | Date;
  validTo: string | Date;
  materialName: string;
};

export type UpdateBomHeaderPayload = {
  id: number;
  bomNumber: string;      // immuable (assertion)
  description?: string | null;
  bomStatus: Status;
  unit: UnitOfMeasure;
  baseQuantity: number;
  variant: BomVariant;    // immuable (assertion)
  validFrom: string | Date;
  validTo: string | Date;
  materialName: string;   // immuable (assertion)
};

@Injectable({ providedIn: 'root' })
export class BomHeaderService {
  private http = inject(HttpClient);

  private toIso(v: string | Date) {
    return v instanceof Date ? v.toISOString() : v;
  }

  /* LIST */
  getAll() {
    const url = `${BOM}/List`;
    return this.http.get<ApiResponse<BomHeaderDto[]>>(url).pipe(
      map(unwrap),
      map(dtos => Array.isArray(dtos) ? dtos.map(BomHeaderVM.fromDto) : [])
    );
  }

  /* DETAILS */
  getById(id: number) {
    const url = `${BOM}/${id}`;
    return this.http.get<ApiResponse<BomHeaderDto>>(url).pipe(
      map(unwrap),
      map(BomHeaderVM.fromDto)
    );
  }

  /* CREATE (action .NET [FromForm]) */
  create(p: AddBomHeaderPayload) {
    const url = `${BOM}/Create`;
    const fd = new FormData();
    if (p.description != null) fd.append('Description', p.description);
    fd.append('BomStatus', String(p.bomStatus));
    fd.append('Unit', String(p.unit));
    fd.append('BaseQuantity', String(p.baseQuantity));
    fd.append('Variant', String(p.variant));
    fd.append('ValidFrom', this.toIso(p.validFrom));
    fd.append('ValidTo', this.toIso(p.validTo));
    fd.append('MaterialName', p.materialName);
    return this.http.post<ApiResponse<string>>(url, fd).pipe(map(unwrap)); // => string
  }

  /* UPDATE (action .NET [FromBody], Id dans le body) */
  update(p: UpdateBomHeaderPayload) {
    const url = `${BOM}/Edit`;
    const body: UpdateBomHeaderPayload = {
      ...p,
      validFrom: this.toIso(p.validFrom),
      validTo: this.toIso(p.validTo)
    };
    return this.http.put<ApiResponse<string>>(url, body).pipe(map(unwrap)); // => string
  }

  /* DELETE */
  delete(id: number) {
    const url = `${BOM}/${id}`;
    return this.http.delete<ApiResponse<string>>(url).pipe(map(unwrap));
  }



  // zedthom zyeda 
  /* GET by BomNumber */
getByNumber(bomNumber: string) {
  const url = `${BOM}/ByNumber/${encodeURIComponent(bomNumber)}`;
  return this.http.get<ApiResponse<BomHeaderDto>>(url).pipe(
    map(unwrap),
    map(BomHeaderVM.fromDto)
  );
}

/* GET all BomNumbers */
getNumbers() {
  const url = `${BOM}/Numbers`;
  return this.http.get<ApiResponse<string[]>>(url).pipe(
    map(unwrap),
    map(list => Array.isArray(list) ? list : [])
  );
}

/* GET exists by BomNumber (bool) */
exists(bomNumber: string) {
  const url = `${BOM}/Exists/${encodeURIComponent(bomNumber)}`;
  return this.http.get<ApiResponse<boolean>>(url).pipe(
    map(unwrap),
    map(v => !!v)
  );
}

}
