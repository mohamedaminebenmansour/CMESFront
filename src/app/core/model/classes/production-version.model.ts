// src/app/core/model/classes/production-version.model.ts
import {
  Usage, USAGE_LABEL,
  RoutingStatus, ROUTING_STATUS_LABEL,
  UnitOfMeasure, UOM_LABEL,
  ProcurementType, PROCUREMENT_LABEL
} from '../../enum';

import { ProductionVersionDto } from '../interfaces/production-version.dto';

const toDate = (v: string | null | undefined) => (v ? new Date(v) : new Date());

export class ProductionVersionVM {
  constructor(
    // identifiants
    public readonly id: number,
    public readonly code: string,

    // FKs textuelles
    public readonly materialName: string,
    public readonly bomHeaderNumber: string,
    public readonly routingCode: string,
    public readonly plantCode: string,

    // métier
    public readonly validFrom: Date,
    public readonly validTo: Date | null,

    public readonly fromLotSize: number,
    public readonly toLotSize: number,

    public readonly status: RoutingStatus,
    public readonly priority: number | null,
    public readonly usage: Usage,
    public readonly procurementTypeOverride: ProcurementType | null,

    // UoM + facteurs
    public readonly unit: UnitOfMeasure,
    public readonly unitFactorToBom: number,
    public readonly unitFactorToRouting: number,

    // audit
    public readonly createdAt: Date,
    public readonly createdBy: string,
    public readonly updatedAt: Date,
    public readonly updatedBy: string,
  ) {}

  /* -------- Mapping -------- */

  static fromDto(d: ProductionVersionDto): ProductionVersionVM {
    return new ProductionVersionVM(
      d.id,
      d.code,

      d.materialName,
      d.bomHeaderNumber,
      d.routingCode,
      d.plantCode,

      toDate(d.validFrom),
      d.validTo ? new Date(d.validTo) : null,

      d.fromLotSize,
      d.toLotSize,

      d.status as RoutingStatus,
      (d.priority ?? null),
      d.usage as Usage,
      (d.procurementTypeOverride ?? null) as ProcurementType | null,

      d.unit as UnitOfMeasure,
      d.unitFactorToBom,
      d.unitFactorToRouting,

      toDate(d.createdDate),
      d.createdBy,
      toDate(d.lastModifiedDate),
      d.lastModifiedBy,
    );
  }

  toDto(): ProductionVersionDto {
    return {
      id: this.id,
      code: this.code,

      materialName: this.materialName,
      bomHeaderNumber: this.bomHeaderNumber,
      routingCode: this.routingCode,
      plantCode: this.plantCode,

      validFrom: this.validFrom.toISOString(),
      validTo: this.validTo ? this.validTo.toISOString() : null,

      fromLotSize: this.fromLotSize,
      toLotSize: this.toLotSize,

      status: this.status,
      priority: this.priority,
      usage: this.usage,
      procurementTypeOverride: this.procurementTypeOverride,

      unit: this.unit,
      unitFactorToBom: this.unitFactorToBom,
      unitFactorToRouting: this.unitFactorToRouting,

      createdDate: this.createdAt.toISOString(),
      createdBy: this.createdBy,
      lastModifiedDate: this.updatedAt.toISOString(),
      lastModifiedBy: this.updatedBy,
    };
  }

  /* -------- Helpers d’affichage -------- */

  get usageLabel(): string { return USAGE_LABEL[this.usage]; }
  get statusLabel(): string { return ROUTING_STATUS_LABEL[this.status]; }
  get unitLabel(): string   { return UOM_LABEL[this.unit]; }
  get procurementLabel(): string {
    return this.procurementTypeOverride != null
      ? PROCUREMENT_LABEL[this.procurementTypeOverride]
      : '—';
  }

  get lotWindowLabel(): string {
    return `${this.fromLotSize} → ${this.toLotSize} ${this.unitLabel}`;
  }

  get keyLabel(): string {
    // clé fonctionnelle lisible
    return `${this.materialName} • ${this.bomHeaderNumber} • ${this.routingCode} • ${this.plantCode}`;
  }

  get displayLabel(): string {
    return `${this.code} — ${this.keyLabel}`;
  }
}
