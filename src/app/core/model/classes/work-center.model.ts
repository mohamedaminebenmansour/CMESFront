import {
  WorkCenterCategory,
  WorkCenterTimeCategory,
  WorkCenterFunctionality,
  TimeUnit,
  Currency,
  Status,
} from '../../enum';
import { WorkCenterDto } from '../interfaces/work-center.dto';

const toDate = (v?: string | null) => (v ? new Date(v) : new Date());

/**
 * ViewModel représentant un centre de travail.
 * Sert d’abstraction entre le backend (.NET) et l’UI Angular.
 */
export class WorkCenterVM {
  constructor(
    public readonly id: number,
    public readonly plantCode: string, // ✅ FK texte vers Plant.Code

    public readonly name: string,
    public readonly description: string | null,

    public readonly category: WorkCenterCategory,
    public readonly timeCategory: WorkCenterTimeCategory,
    public readonly unit: TimeUnit,

    public readonly setupTime: number,
    public readonly machineTime: number,
    public readonly laborTime: number,

    public readonly machineCost: number,
    public readonly setupCost: number,
    public readonly laborCost: number,

    public readonly currency: Currency,
    public readonly status: Status,
    public readonly functionality: WorkCenterFunctionality | null,

    public readonly createdAt: Date,
    public readonly createdBy: string,
    public readonly updatedAt: Date,
    public readonly updatedBy: string,

    public readonly workCenterCapacityCount: number,
    public readonly routingOperationCount: number
  ) {}

  /* ===========================================================
   *                DTO ↔ VM MAPPING
   * ===========================================================
   */

  static fromDto(d: WorkCenterDto): WorkCenterVM {
    return new WorkCenterVM(
      d.id,
      d.plantCode, // ✅ cohérent avec backend

      d.name,
      d.description ?? null,

      d.category,
      d.timeCategory,
      d.timeUnit,

      Number(d.setupTime ?? 0),
      Number(d.machineTime ?? 0),
      Number(d.laborTime ?? 0),

      Number(d.machineCost ?? 0),
      Number(d.setupCost ?? 0),
      Number(d.laborCost ?? 0),

      d.currency,
      d.status,
      d.functionality ?? null,

      toDate(d.createdDate),
      d.createdBy,
      toDate(d.lastModifiedDate),
      d.lastModifiedBy,

      Number(d.workCenterCapacityCount ?? 0),
      Number(d.routingOperationCount ?? 0)
    );
  }

  toDto(): WorkCenterDto {
    return {
      id: this.id,
      plantCode: this.plantCode, // ✅ cohérent avec backend

      name: this.name,
      description: this.description ?? null,

      category: this.category,
      timeCategory: this.timeCategory,
      timeUnit: this.unit,

      setupTime: this.setupTime,
      machineTime: this.machineTime,
      laborTime: this.laborTime,

      machineCost: this.machineCost,
      setupCost: this.setupCost,
      laborCost: this.laborCost,

      currency: this.currency,
      status: this.status,
      functionality: this.functionality ?? null,

      createdDate: this.createdAt.toISOString(),
      createdBy: this.createdBy,
      lastModifiedDate: this.updatedAt.toISOString(),
      lastModifiedBy: this.updatedBy,

      workCenterCapacityCount: this.workCenterCapacityCount,
      routingOperationCount: this.routingOperationCount,
    };
  }

  /* ===========================================================
   *                HELPERS / DERIVED VALUES
   * ===========================================================
   */

  /** Coût total (dans la devise courante) */
  get totalCost(): number {
    return +(this.machineCost + this.setupCost + this.laborCost).toFixed(4);
  }

  /** Temps total (dans l’unité courante) */
  get totalTime(): number {
    return +(this.setupTime + this.machineTime + this.laborTime).toFixed(4);
  }

  /** Raccourci pour afficher l’unité (s, min, h) */
  get unitShort(): string {
    switch (this.unit) {
      case TimeUnit.Seconds:
        return 's';
      case TimeUnit.Minutes:
        return 'min';
      case TimeUnit.Hours:
        return 'h';
      default:
        return String(this.unit);
    }
  }

  /** Libellé compact pour les listes/cartes */
  get displayLabel(): string {
    const func = this.functionality ?? '-';
    return `${this.name} • ${this.category} • ${func}`;
  }

  get hasCapacities(): boolean {
    return (this.workCenterCapacityCount ?? 0) > 0;
  }

  get hasRoutingOps(): boolean {
    return (this.routingOperationCount ?? 0) > 0;
  }

  /* ===========================================================
   *                IMMUTABLE CLONE (PATCH)
   * ===========================================================
   */

  /**
   * Retourne un clone immuable avec les champs modifiés.
   * Exemple :
   *   const updated = original.with({ name: 'WC-02', status: Status.Inactive });
   */
  with(patch: Partial<WorkCenterVM>): WorkCenterVM {
    return new WorkCenterVM(
      patch.id ?? this.id,
      patch.plantCode ?? this.plantCode,

      patch.name ?? this.name,
      patch.description ?? this.description,

      patch.category ?? this.category,
      patch.timeCategory ?? this.timeCategory,
      patch.unit ?? this.unit,

      patch.setupTime ?? this.setupTime,
      patch.machineTime ?? this.machineTime,
      patch.laborTime ?? this.laborTime,

      patch.machineCost ?? this.machineCost,
      patch.setupCost ?? this.setupCost,
      patch.laborCost ?? this.laborCost,

      patch.currency ?? this.currency,
      patch.status ?? this.status,
      patch.functionality ?? this.functionality,

      patch.createdAt ?? this.createdAt,
      patch.createdBy ?? this.createdBy,
      patch.updatedAt ?? this.updatedAt,
      patch.updatedBy ?? this.updatedBy,

      patch.workCenterCapacityCount ?? this.workCenterCapacityCount,
      patch.routingOperationCount ?? this.routingOperationCount
    );
  }
}
