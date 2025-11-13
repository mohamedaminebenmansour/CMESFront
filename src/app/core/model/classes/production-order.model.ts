// src/app/core/model/classes/production-order.model.ts
import {
  UnitOfMeasure, UOM_LABEL,
  ProductionOrderStatus, PRODUCTION_ORDER_STATUS_CLASS
} from '../../enum';

import { ProductionOrderDto } from '../interfaces/production-order.dto';

const toDate = (v?: string | null) => (v ? new Date(v) : null);

export class ProductionOrderVM {
  constructor(
    public readonly id: number,
    public orderNumber: string,

    // FKs textuelles
    public readonly materialName: string,
    public readonly productionVersionCode: string,
    public readonly processCode: string,
    public plantCode: string,

    // Métier
    public status: ProductionOrderStatus,
    public plannedQuantity: number,
    public unit: UnitOfMeasure,
    public unitFactorToPv: number,
    public producedQuantity: number,
    public priority: number,
    public remarks: string | null,

    // Supplément
    public reference: string | null,
    public scrapAllowancePercent: number | null,

    // Dates
    public plannedStartDate: Date | null,
    public plannedEndDate: Date | null,
    public actualStartDate: Date | null,
    public actualEndDate: Date | null,

    // Audit
    public readonly createdAt: Date,
    public readonly createdBy: string,
    public updatedAt: Date,
    public updatedBy: string,
  ) {}

  /* ---------- Mapping ---------- */

  static fromDto(d: ProductionOrderDto): ProductionOrderVM {
    return new ProductionOrderVM(
      d.id,
      d.orderNumber,

      d.materialName,
      d.productionVersionCode,
      d.processCode,
      d.plantCode,

      d.status,
      Number(d.plannedQuantity),
      d.unit,
      Number(d.unitFactorToPv),
      Number(d.producedQuantity),
      Number(d.priority),
      d.remarks ?? null,

      d.reference ?? null,
      (d.scrapAllowancePercent ?? null) as number | null,

      toDate(d.plannedStartDate),
      toDate(d.plannedEndDate),
      toDate(d.actualStartDate),
      toDate(d.actualEndDate),

      new Date(d.createdDate),
      d.createdBy,
      new Date(d.lastModifiedDate),
      d.lastModifiedBy,
    );
  }

  toDto(): ProductionOrderDto {
    return {
      id: this.id,
      orderNumber: this.orderNumber,

      materialName: this.materialName,
      productionVersionCode: this.productionVersionCode,
      processCode: this.processCode,
      plantCode: this.plantCode,

      status: this.status,
      plannedQuantity: this.plannedQuantity,
      unit: this.unit,
      unitFactorToPv: this.unitFactorToPv,
      producedQuantity: this.producedQuantity,
      priority: this.priority,
      remarks: this.remarks,

      reference: this.reference,
      scrapAllowancePercent: this.scrapAllowancePercent ?? null,

      plannedStartDate: this.plannedStartDate?.toISOString() ?? null,
      plannedEndDate: this.plannedEndDate?.toISOString() ?? null,
      actualStartDate: this.actualStartDate?.toISOString() ?? null,
      actualEndDate: this.actualEndDate?.toISOString() ?? null,

      createdDate: this.createdAt.toISOString(),
      createdBy: this.createdBy,
      lastModifiedDate: this.updatedAt.toISOString(),
      lastModifiedBy: this.updatedBy,
    };
  }

  /* ---------- Helpers d’affichage ---------- */

  get unitLabel(): string { return UOM_LABEL[this.unit]; }

  /** Status displayed as-is (no translation). */
  get statusLabel(): string { return this.status; }

  /** Optional CSS class per status (kept). */
  get statusClass(): string { return PRODUCTION_ORDER_STATUS_CLASS[this.status]; }

  /** Quantité convertie dans l’UoM de la PV. */
  get quantityInPvUom(): number {
    return this.plannedQuantity * this.unitFactorToPv;
  }

  /** Fenêtres texte. */
  get plannedWindowLabel(): string {
    if (this.plannedStartDate && this.plannedEndDate) {
      return `${this.plannedStartDate.toLocaleString()} → ${this.plannedEndDate.toLocaleString()}`;
    }
    if (this.plannedStartDate) return `${this.plannedStartDate.toLocaleString()} → (open)`;
    if (this.plannedEndDate)   return `(unspecified) → ${this.plannedEndDate.toLocaleString()}`;
    return '(not set)';
  }

  get actualWindowLabel(): string {
    if (this.actualStartDate && this.actualEndDate) {
      return `${this.actualStartDate.toLocaleString()} → ${this.actualEndDate.toLocaleString()}`;
    }
    if (this.actualStartDate) return `${this.actualStartDate.toLocaleString()} → (open)`;
    if (this.actualEndDate)   return `(unspecified) → ${this.actualEndDate.toLocaleString()}`;
    return '(not set)';
  }

  /** États pratiques. */
  get isCreated(): boolean { return this.status === ProductionOrderStatus.Created; }
  get isInProgress(): boolean { return this.status === ProductionOrderStatus.InProgress; }
  get isCompleted(): boolean { return this.status === ProductionOrderStatus.Completed; }
  get isCancelled(): boolean { return this.status === ProductionOrderStatus.Cancelled; }

  /** Pour listes/menu. */
  get keyLabel(): string {
    return `${this.orderNumber} • ${this.materialName} • ${this.processCode} • ${this.plantCode}`;
  }
  get displayLabel(): string {
    return `${this.orderNumber} — ${this.materialName} (${this.unitLabel})`;
  }
}
