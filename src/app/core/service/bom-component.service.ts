import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { map } from 'rxjs/operators';
import { Observable } from 'rxjs';

import { UnitOfMeasure } from '../enum';
import { BomComponentDto } from '../model/interfaces/bom-component.dto';
import { BomComponentVM } from '../model/classes/bom-component.model'; // ✅ IMPORT VM

const HOST = 'https://localhost:7286';
const ROOT = 'CMESManagement';
const BOMC = `${HOST}/${ROOT}/BomComponent`;

/* ---------- API envelope (même pattern que BomHeaderService) ---------- */
type ApiResponse<T> =
  | { succeeded: boolean; message?: string | null; statusCode?: number | string; data: T; errors?: any; meta?: any }
  | T;

const unwrap = <T>(res: ApiResponse<T>): T =>
  (res && typeof res === 'object' && 'data' in (res as any))
    ? (res as any).data as T
    : (res as T);

/* ---------- Payloads ---------- */
export type AddBomComponentPayload = {
  bomHeaderNumber: string;
  sequence: number;
  description?: string | null;

  quantity: number;
  unitOfMeasurement: UnitOfMeasure;

  materialName?: string | null;       // au moins l’un des deux
  subComponentNumber?: string | null; // (parent)

  scrapPercentage?: number;           // 0..100 (optionnel, défaut 0)
};

export type UpdateBomComponentPayload = {
  id: number;
  componentNumber: string;
  bomHeaderNumber: string;

  sequence: number;
  description?: string | null;

  quantity: number;
  unitOfMeasurement: UnitOfMeasure;

  materialName?: string | null;
  subComponentNumber?: string | null;

  scrapPercentage?: number;
};

/* ---------- Service ---------- */
@Injectable({ providedIn: 'root' })
export class BomComponentService {
  private http = inject(HttpClient);

  /** ✅ Récupère tous les composants d’un BOM par son numéro (retourne des VM, pratique pour l’UI) */
  getByBomNumber(bomHeaderNumber: string) {
    const url = `${BOMC}/ByBom/${encodeURIComponent(bomHeaderNumber)}`; // ✅ BOMC (pas BCOMP)
    return this.http.get<ApiResponse<BomComponentDto[]>>(url).pipe(
      map(unwrap),
      map(dtos => (Array.isArray(dtos) ? dtos.map(BomComponentVM.fromDto) : []))
    );
  }

  /** Liste des composants pour un BOM header (DTO brut si tu en as besoin ailleurs) */
  getByBomHeaderNumber(bomHeaderNumber: string): Observable<BomComponentDto[]> {
    const url = `${BOMC}/ByBom/${encodeURIComponent(bomHeaderNumber)}`;
    return this.http.get<ApiResponse<BomComponentDto[]>>(url).pipe(map(unwrap));
  }

  /** Détails d’un composant par Id (inclut les enfants si l’API les renvoie) */
  getById(id: number): Observable<BomComponentDto> {
    const url = `${BOMC}/${id}`;
    return this.http.get<ApiResponse<BomComponentDto>>(url).pipe(map(unwrap));
  }

  /** Création (AddBomComponentCommand) */
  create(p: AddBomComponentPayload): Observable<string> {
    const url = `${BOMC}/Create`;
    const body: AddBomComponentPayload = {
      ...p,
      description: p.description ?? null,
      materialName: (p.materialName ?? '')?.trim() || null,
      subComponentNumber: (p.subComponentNumber ?? '')?.trim() || null,
      scrapPercentage: p.scrapPercentage ?? 0
    };
    return this.http.post<ApiResponse<string>>(url, body).pipe(map(unwrap));
  }

  /** Mise à jour (UpdateBomComponentCommand) */
  update(p: UpdateBomComponentPayload): Observable<string> {
    const url = `${BOMC}/Edit`;
    const body: UpdateBomComponentPayload = {
      ...p,
      description: p.description ?? null,
      materialName: (p.materialName ?? '')?.trim() || null,
      subComponentNumber: (p.subComponentNumber ?? '')?.trim() || null,
      scrapPercentage: p.scrapPercentage ?? 0
    };
    return this.http.put<ApiResponse<string>>(url, body).pipe(map(unwrap));
  }

  /** Suppression par Id */
  delete(id: number): Observable<string> {
    const url = `${BOMC}/${id}`;
    return this.http.delete<ApiResponse<string>>(url).pipe(map(unwrap));
  }

  /* ---------- Helpers UI ---------- */

  /** Aplatit une hiérarchie en tableau simple. */
  flatten(root: BomComponentDto): BomComponentDto[] {
    const kids = root.childComponents ?? [];
    return [root, ...kids.flatMap(k => this.flatten(k))];
  }

  /** Nettoie/normalise les DTO avant affichage. */
  sanitize(list: BomComponentDto[]): BomComponentDto[] {
    return (list ?? []).map(c => ({
      ...c,
      description: c.description?.trim() || null,
      materialName: c.materialName?.trim() || null,
      subComponentNumber: c.subComponentNumber?.trim() || null,
      scrapPercentage: c.scrapPercentage ?? 0
    }));
  }
}
