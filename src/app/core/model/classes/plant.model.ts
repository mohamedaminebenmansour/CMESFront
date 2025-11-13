import { Currency, CURRENCY_LABEL, TimeZoneId, TIME_ZONE_ID_LABEL } from '../../enum';
import { PlantDto } from '../interfaces/plant.dto';

export type WorkCenterMini = { id: number; name: string; code?: string | null };

const toDate = (v: string | null | undefined) => (v ? new Date(v) : new Date());

export class PlantVM {
  constructor(
    public readonly id: number,
    public readonly code: string,
    public readonly name: string,

    public readonly address: string | null,
    public readonly city: string | null,
    public readonly country: string | null,
    public readonly timeZoneId: TimeZoneId,

    public readonly currency: Currency,

    public readonly createdAt: Date,
    public readonly createdBy: string,
    public readonly updatedAt: Date,
    public readonly updatedBy: string,

    public readonly workCenterCount: number = 0,
    public readonly workcenters: WorkCenterMini[] = []   // ⬅️ NEW
  ) {}

  static fromDto(d: PlantDto): PlantVM {
    return new PlantVM(
      d.id,
      d.code,
      d.name,
      d.address ?? null,
      d.city ?? null,
      d.country ?? null,
      d.timeZoneId,
      d.currency,
      toDate(d.createdDate),
      d.createdBy,
      toDate(d.lastModifiedDate),
      d.lastModifiedBy,
      Number(d.workCenterCount ?? (d.workcenters?.length ?? 0)),   // si la liste est présente
      [...(d.workcenters ?? [])]                                   // ⬅️ NEW
    );
  }

  toDto(): PlantDto {
    return {
      id: this.id,
      code: this.code,
      name: this.name,
      address: this.address ?? null,
      city: this.city ?? null,
      country: this.country ?? null,
      timeZoneId: this.timeZoneId,
      currency: this.currency,
      createdDate: this.createdAt.toISOString(),
      createdBy: this.createdBy,
      lastModifiedDate: this.updatedAt.toISOString(),
      lastModifiedBy: this.updatedBy,
      workCenterCount: this.workCenterCount,
      workcenters: this.workcenters,                               // ⬅️ NEW
    };
  }

  // Helpers
  get currencyLabel(): string { return CURRENCY_LABEL[this.currency]; }
  get addressLabel(): string { return this.address ?? '—'; }
  get cityLabel(): string { return this.city ?? '—'; }
  get countryLabel(): string { return this.country ?? '—'; }
  get timeZoneIdLabel(): string { return TIME_ZONE_ID_LABEL[this.timeZoneId]; }

  get displayLabel(): string { return `${this.code} • ${this.name}`; }
  get fullDescription(): string {
    return `${this.name} (${this.code}) — ${this.cityLabel}, ${this.countryLabel} • ${this.currencyLabel}`;
  }
}
