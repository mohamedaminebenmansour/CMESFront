// src/app/core/models/view-models/process.vm.ts
import {
  Currency, CURRENCY_LABEL,
  Status, STATUS_LABEL,
  TimeUnit, TIME_UNIT_LABEL,
  ProcessType, PROCESS_TYPE_LABEL,
} from '../../enum';
import { ProcessDto } from '../interfaces/process.dto';
import { MaterialDto } from '../interfaces/material.dto';

const toDate = (v?: string | null) => (v ? new Date(v) : new Date());

export class ProcessVM {
  constructor(
    public readonly id: number,
    public readonly code: string,     // immuable côté back
    public name: string,
    public description: string | null,

    public status: Status,
    public processType: ProcessType,

    public effectiveFrom: Date | null,
    public effectiveTo: Date | null,

    public timeUnit: TimeUnit,
    public setupTime: number | null,
    public laborTime: number | null,
    public stdCycleTime: number | null,

    public currency: Currency,
    public setupCost: number | null,
    public laborCost: number | null,
    public cycleCost: number | null,

    // Audit
    public readonly createdAt: Date,
    public readonly createdBy: string,
    public readonly updatedAt: Date,
    public readonly updatedBy: string,

    // Matériaux liés (pleins DTOs)
    public readonly materialCount: number = 0,
    public readonly materials: MaterialDto[] = []
  ) {}

  /* ---------- Factory ---------- */
  static fromDto(d: ProcessDto): ProcessVM {
    // Certains endpoints renvoient "material" (singulier), d’autres "materials" (liste)
    const list = (d as any).materials as MaterialDto[] | undefined;
    const single = d.material as MaterialDto | undefined;

    const materials: MaterialDto[] = Array.isArray(list)
      ? list
      : single ? [single] : [];

    return new ProcessVM(
      d.id,
      d.code,
      d.name,
      d.description ?? null,

      d.status,
      d.processType,

      toDate(d.effectiveFrom ?? null),
      toDate(d.effectiveTo ?? null),

      d.timeUnit,
      d.setupTime ?? null,
      d.laborTime ?? null,
      d.stdCycleTime ?? null,

      d.currency,
      d.setupCost ?? null,
      d.laborCost ?? null,
      d.cycleCost ?? null,

      toDate(d.createdDate),
      d.createdBy,
      toDate(d.lastModifiedDate ?? null),
      d.lastModifiedBy ?? '',

      Number(d.materialCount ?? materials.length),
      materials
    );
  }

  /* ---------- DTO round-trip ---------- */
  toDto(): ProcessDto {
    // Attention: la plupart des endpoints de création/édition ne s’attendent PAS
    // à recevoir les materials dans le payload. On renvoie donc le shape ProcessDto,
    // et on laisse l’API ignorer "material"/"materials" si non utilisés.
    const dto: ProcessDto = {
      id: this.id,
      code: this.code,
      name: this.name,
      description: this.description ?? null,

      status: this.status,
      processType: this.processType,

      effectiveFrom: this.effectiveFrom ? this.effectiveFrom.toISOString() : null,
      effectiveTo: this.effectiveTo ? this.effectiveTo.toISOString() : null,

      timeUnit: this.timeUnit,
      setupTime: this.setupTime,
      laborTime: this.laborTime,
      stdCycleTime: this.stdCycleTime,

      currency: this.currency,
      setupCost: this.setupCost,
      laborCost: this.laborCost,
      cycleCost: this.cycleCost,

      createdDate: this.createdAt.toISOString(),
      createdBy: this.createdBy,
      lastModifiedDate: this.updatedAt?.toISOString?.() ?? null,
      lastModifiedBy: this.updatedBy ?? null,

      materialCount: this.materialCount,

      // Si ton ProcessDto définit 'material' (singulier), on peut mettre le premier de la liste.
      // Sinon, laisse-le à undefined et gère côté interface si besoin.
      material: this.materials[0] as any, // <- optionnel selon ton contrat exact
    };

    return dto;
  }

  /* ---------- Labels ---------- */
  get statusLabel(): string { return STATUS_LABEL[this.status]; }
  get processTypeLabel(): string { return PROCESS_TYPE_LABEL[this.processType]; }
  get timeUnitLabel(): string { return TIME_UNIT_LABEL[this.timeUnit]; }
  get currencyLabel(): string { return CURRENCY_LABEL[this.currency]; }

  /* ---------- Helpers ---------- */
  get validityLabel(): string {
    const from = this.effectiveFrom ? this.effectiveFrom.toISOString().slice(0, 10) : '—';
    const to = this.effectiveTo ? this.effectiveTo.toISOString().slice(0, 10) : '—';
    return `${from} → ${to}`;
  }

  get timesLabel(): string {
    const p: string[] = [];
    if (this.setupTime != null) p.push(`Setup: ${this.setupTime}`);
    if (this.laborTime != null) p.push(`Labor: ${this.laborTime}`);
    if (this.stdCycleTime != null) p.push(`Cycle: ${this.stdCycleTime}`);
    return p.join(' • ') || '—';
  }

  get costsLabel(): string {
    const p: string[] = [];
    if (this.setupCost != null) p.push(`Setup: ${this.setupCost}`);
    if (this.laborCost != null) p.push(`Labor: ${this.laborCost}`);
    if (this.cycleCost != null) p.push(`Cycle: ${this.cycleCost}`);
    return p.join(' • ') || '—';
  }

  get displayLabel(): string { return `${this.code} • ${this.name}`; }
  get fullDescription(): string {
    return `${this.name} (${this.code}) — ${this.processTypeLabel} • ${this.statusLabel} • ${this.currencyLabel}`;
  }
}
