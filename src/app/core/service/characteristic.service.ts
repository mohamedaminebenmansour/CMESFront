// src/app/core/service/characteristic.service.ts
import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { map, catchError } from 'rxjs/operators';

import { CharacteristicDto } from '../model/interfaces/characteristic.dto';
import { CharacteristicVM, isCharacteristicDto } from '../model/classes/characteristic.model';
import { CharacteristicDataType } from '../enum/characteristic-data-type.enum';
import { UnitOfMeasure } from '../enum/unit-of-measure.enum';

// ---------- API roots ----------
const HOST = 'https://localhost:7286';
const ROOT = 'CMESManagement';
const CH = `${HOST}/${ROOT}/Characteristic`;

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

const toNum = (v: number | string | null | undefined) =>
  v == null ? null : (typeof v === 'number' ? v : Number(v));

// ---------- Payloads (alignés avec Add/UpdateCharacteristicCommand côté C#) ----------
export type AddCharacteristicPayload = {
  code: string;
  description?: string | null;

  characteristicDataType: CharacteristicDataType;
  unitOfMeasure: UnitOfMeasure;

  multipleValuesAllowed: boolean;
  allowNegativeValues: boolean;
  defaultValue?: string | null;

  // Numeric
  numericMin?: number | null;
  numericMax?: number | null;
  decimalPlaces?: number | null;

  // Text
  maxCharLength?: number | null;
  caseSensitive?: boolean | null;

  // Date
  dateMin?: Date | string | null;
  dateMax?: Date | string | null;

  // Validity
  activeFrom?: Date | string | null;
  activeTo?: Date | string | null;
};

export type UpdateCharacteristicPayload = AddCharacteristicPayload & {
  id: number;
  // note: Code est IMMUTABLE côté service, mais on l’envoie pour cohérence
};

// ---------- Service ----------
@Injectable({ providedIn: 'root' })
export class CharacteristicService {
  private http = inject(HttpClient);

  /* ===== LIST ===== */
  list(): Observable<CharacteristicVM[]> {
    const url = `${CH}/List`;
    return this.http.get<ApiResponse<CharacteristicDto[]>>(url).pipe(
      map(unwrap),
      map(dtos => (Array.isArray(dtos) ? dtos.filter(isCharacteristicDto).map(d => CharacteristicVM.fromDto(d)) : []))
    );
  }

  /* ===== DETAILS ===== */
  getById(id: number): Observable<CharacteristicVM> {
    const url = `${CH}/${id}`;
    return this.http.get<ApiResponse<CharacteristicDto>>(url).pipe(
      map(unwrap),
      map(d => CharacteristicVM.safeFromDto(d))
    );
  }

  getByCode(code: string): Observable<CharacteristicVM> {
    const url = `${CH}/ByCode/${encodeURIComponent(code)}`;
    return this.http.get<ApiResponse<CharacteristicDto>>(url).pipe(
      map(unwrap),
      map(d => CharacteristicVM.safeFromDto(d))
    );
  }

  /* ===== ACTIVE AT (UTC) ===== */
  activeAt(atUtc: Date | string): Observable<CharacteristicVM[]> {
    const iso = atUtc instanceof Date ? atUtc.toISOString() : atUtc;
    const url = `${CH}/ActiveAt/${encodeURIComponent(iso)}`;
    return this.http.get<ApiResponse<CharacteristicDto[]>>(url).pipe(
      map(unwrap),
      map(dtos => (Array.isArray(dtos) ? dtos.filter(isCharacteristicDto).map(d => CharacteristicVM.fromDto(d)) : []))
    );
  }

  /* ===== SEARCH =====
     GET .../Search?query=&dataType=&unit=&activeOnUtc=&skip=&take=
  */
  search(opts: {
    query?: string;
    dataType?: CharacteristicDataType | null;
    unit?: UnitOfMeasure | null;
    activeOnUtc?: Date | string | null;
    skip?: number;
    take?: number;
  } = {}): Observable<CharacteristicVM[]> {
    let params = new HttpParams();
    if (opts.query) params = params.set('query', opts.query);
    if (typeof opts.dataType === 'number') params = params.set('dataType', String(opts.dataType));
    if (typeof opts.unit === 'number') params = params.set('unit', String(opts.unit));
    if (opts.activeOnUtc) {
      params = params.set('activeOnUtc', opts.activeOnUtc instanceof Date ? opts.activeOnUtc.toISOString() : opts.activeOnUtc);
    }
    if (opts.skip != null) params = params.set('skip', String(opts.skip));
    if (opts.take != null) params = params.set('take', String(opts.take));

    const url = `${CH}/Search`;
    return this.http.get<ApiResponse<CharacteristicDto[]>>(url, { params }).pipe(
      map(unwrap),
      map(dtos => (Array.isArray(dtos) ? dtos.filter(isCharacteristicDto).map(d => CharacteristicVM.fromDto(d)) : []))
    );
  }

  /* ===== CODES ===== */
  getCodes(): Observable<string[]> {
    const url = `${CH}/Codes`;
    return this.http.get<ApiResponse<string[]>>(url).pipe(
      map(unwrap),
      map(list => (Array.isArray(list) ? list : []))
    );
  }

  /* ===== CREATE ===== */
  create(p: AddCharacteristicPayload): Observable<string> {
    const url = `${CH}/Create`;
    const body = {
      code: p.code?.trim(),
      description: p.description ?? null,

      characteristicDataType: p.characteristicDataType,
      unitOfMeasure: p.unitOfMeasure,

      multipleValuesAllowed: !!p.multipleValuesAllowed,
      allowNegativeValues: !!p.allowNegativeValues,
      defaultValue: p.defaultValue ?? null,

      // Numeric
      numericMin: toNum(p.numericMin),
      numericMax: toNum(p.numericMax),
      decimalPlaces: toNum(p.decimalPlaces),

      // Text
      maxCharLength: toNum(p.maxCharLength),
      caseSensitive: p.caseSensitive ?? null,

      // Date
      dateMin: toIso(p.dateMin ?? null),
      dateMax: toIso(p.dateMax ?? null),

      // Validity
      activeFrom: toIso(p.activeFrom ?? null),
      activeTo: toIso(p.activeTo ?? null),
    };

    return this.http.post<ApiResponse<string>>(url, body).pipe(map(unwrap));
  }

  /* ===== UPDATE ===== */
  update(p: UpdateCharacteristicPayload): Observable<string> {
    const url = `${CH}/Edit`;
    const body = {
      id: p.id,
      code: p.code?.trim(),
      description: p.description ?? null,

      characteristicDataType: p.characteristicDataType,
      unitOfMeasure: p.unitOfMeasure,

      multipleValuesAllowed: !!p.multipleValuesAllowed,
      allowNegativeValues: !!p.allowNegativeValues,
      defaultValue: p.defaultValue ?? null,

      numericMin: toNum(p.numericMin),
      numericMax: toNum(p.numericMax),
      decimalPlaces: toNum(p.decimalPlaces),

      maxCharLength: toNum(p.maxCharLength),
      caseSensitive: p.caseSensitive ?? null,

      dateMin: toIso(p.dateMin ?? null),
      dateMax: toIso(p.dateMax ?? null),

      activeFrom: toIso(p.activeFrom ?? null),
      activeTo: toIso(p.activeTo ?? null),
    };

    return this.http.put<ApiResponse<string>>(url, body).pipe(map(unwrap));
  }

  /* ===== DELETE ===== */
  delete(id: number): Observable<string> {
    const url = `${CH}/${id}`;
    return this.http.delete<ApiResponse<string>>(url).pipe(map(unwrap));
  }

  /* ===== Conversions pratiques ===== */
  toVM(dto: CharacteristicDto): CharacteristicVM {
    return CharacteristicVM.safeFromDto(dto);
  }

  toDto(vm: CharacteristicVM): CharacteristicDto {
    return vm.toDto();
  }
}
