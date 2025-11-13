import { UnitOfMeasure, TimeUnit } from '../../enum';
import { RoutingOperationDto } from '../interfaces/routing-operation.dto';

const toDate = (v?: string | null) => (v ? new Date(v) : new Date());

/** ViewModel pour l’UI – sans objet WorkCenter */
export class RoutingOperationVM {
  constructor(
    public readonly id: number,
    public readonly code: string,

    public readonly routingCode: string,
    public readonly operationNumber: string,
    public readonly description: string | null,

    public readonly plantCode: string,

    public readonly sequence: number,

    public readonly setupTime: number,
    public readonly machineTime: number,
    public readonly laborTime: number,

    public readonly timeUnit: TimeUnit | string,
    public readonly baseQuantity: number,
    public readonly uom: UnitOfMeasure | string,

    public readonly createdAt: Date,
    public readonly createdBy: string,
    public readonly updatedAt: Date,
    public readonly updatedBy: string,

    public readonly workCenterName: string
  ) {}

  /* ---------- Mapping ---------- */
  static fromDto(d: RoutingOperationDto): RoutingOperationVM {
    return new RoutingOperationVM(
      d.id,
      d.code,

      d.routingCode,
      d.operationNumber,
      d.description ?? null,

      d.plantCode,

      d.sequence,

      Number(d.setupTime ?? 0),
      Number(d.machineTime ?? 0),
      Number(d.laborTime ?? 0),

      d.timeUnit,
      Number(d.baseQuantity ?? 0),
      d.unitOfMeasure,

      toDate(d.createdDate),
      d.createdBy,
      toDate(d.lastModifiedDate),
      d.lastModifiedBy,

      d.workCenterName
    );
  }

  toDto(): RoutingOperationDto {
    return {
      id: this.id,
      code: this.code,

      routingCode: this.routingCode,
      operationNumber: this.operationNumber,
      description: this.description ?? null,

      plantCode: this.plantCode,

      sequence: this.sequence,

      setupTime: this.setupTime,
      machineTime: this.machineTime,
      laborTime: this.laborTime,

      timeUnit: this.timeUnit,
      baseQuantity: this.baseQuantity,
      unitOfMeasure: this.uom,

      createdDate: this.createdAt.toISOString(),
      createdBy: this.createdBy,
      lastModifiedDate: this.updatedAt.toISOString(),
      lastModifiedBy: this.updatedBy,

      workCenterName: this.workCenterName
    };
  }

  /* ---------- Helpers UI / calculs ---------- */

  /** Temps variable par unité (si baseQuantity > 0). */
  get timePerUnit(): number {
    const denom = this.baseQuantity || 1;
    return (this.machineTime + this.laborTime) / denom;
  }

  /** Temps total estimé pour une quantité Q (même UoM). */
  totalTimeFor(quantity: number): number {
    const q = Math.max(0, Number(quantity) || 0);
    const denom = this.baseQuantity || 1;
    return this.setupTime + (q / denom) * (this.machineTime + this.laborTime);
  }

  /** Libellé compact pour listes. */
  get display(): string {
    const tUnit = String(this.timeUnit);
    const uom = String(this.uom);
    return `#${this.sequence} — ${this.operationNumber} @ ${this.workCenterName} [${this.baseQuantity} ${uom} → ${(this.machineTime + this.laborTime)} ${tUnit}]`;
  }
}
