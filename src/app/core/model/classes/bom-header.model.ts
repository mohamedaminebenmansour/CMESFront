// model/classes/bom-header.model.ts
import { Status, UnitOfMeasure, BomVariant } from '../../enum';
import { BomHeaderDto } from '../interfaces/bom-header.dto';

// helper cohérent avec MaterialVM
const toDate = (v: string | null | undefined) => (v ? new Date(v) : new Date());

export class BomHeaderVM {
  constructor(
    public readonly id: number,
    public readonly bomNumber: string,
    public readonly description: string | null,

    public readonly status: Status,
    public readonly unit: UnitOfMeasure,
    public readonly baseQty: number,

    public readonly variant: BomVariant,

    public readonly validFrom: Date,
    public readonly validTo: Date,

    public readonly createdAt: Date,
    public readonly createdBy: string,
    public readonly updatedAt: Date,
    public readonly updatedBy: string,

    public readonly materialName: string
  ) {}

  /* ---------- Mapping ---------- */
  static fromDto(d: BomHeaderDto): BomHeaderVM {
    return new BomHeaderVM(
      d.id,
      d.bomNumber,
      d.description ?? null,

      d.bomStatus,
      d.unit,
      Number(d.baseQuantity ?? 0),

      d.variant,

      toDate(d.validFrom),
      toDate(d.validTo),

      toDate(d.createdDate),
      d.createdBy,
      toDate(d.lastModifiedDate),
      d.lastModifiedBy,

      d.materialName
    );
  }

  toDto(): BomHeaderDto {
    return {
      id: this.id,

      bomNumber: this.bomNumber,
      description: this.description ?? null,

      bomStatus: this.status,
      unit: this.unit,
      baseQuantity: this.baseQty,

      variant: this.variant,

      validFrom: this.validFrom.toISOString(),
      validTo: this.validTo.toISOString(),

      createdDate: this.createdAt.toISOString(),
      createdBy: this.createdBy,
      lastModifiedDate: this.updatedAt.toISOString(),
      lastModifiedBy: this.updatedBy,

      materialName: this.materialName
    };
  }

  /* ---------- Helpers UI ---------- */

  /** BOM valide “aujourd’hui” (entre validFrom & validTo, inclus) */
  get isInValidityWindow(): boolean {
    const now = Date.now();
    return this.validFrom.getTime() <= now && now <= this.validTo.getTime();
  }

  get isExpired(): boolean {
    return Date.now() > this.validTo.getTime();
  }

  get isUpcoming(): boolean {
    return Date.now() < this.validFrom.getTime();
  }

  /** Actif = statut Active ET dans la fenêtre de validité */
  get isActive(): boolean {
    return this.status === Status.Active && this.isInValidityWindow;
  }

  /** Libellé compact (gère enums string *ou* numériques) */
  get displayLabel(): string {
    const qty = (this.baseQty ?? 0).toLocaleString(undefined, { maximumFractionDigits: 4 });
    const unit =
      typeof this.unit === 'string' ? this.unit : UnitOfMeasure[this.unit];
    const variant =
      typeof this.variant === 'string' ? this.variant : BomVariant[this.variant];
    return `${this.bomNumber} • ${variant} • ${qty} ${unit}`;
  }

  /** Range lisible (yyyy-MM-dd → yyyy-MM-dd) */
  get validityRange(): string {
    const fmt = (d: Date) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    return `${fmt(this.validFrom)} → ${fmt(this.validTo)}`;
  }
}
