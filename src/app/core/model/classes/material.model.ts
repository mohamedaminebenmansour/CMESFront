// model/classes/material.model.ts
import {
  IndustrySector, ProcurementType, UnitOfMeasure, Status, MaterialType
} from '../../enum'; // ou '../../enum' si tu préfères
import { MaterialDto } from '../interfaces/material.dto';

const toDate = (v: string | null | undefined) => (v ? new Date(v) : new Date());

export class MaterialVM {
  constructor(
    public readonly id: number,
    public readonly name: string,
    public readonly description: string | null,
    public readonly processCode: string | null,

    public readonly sector: IndustrySector,
    public readonly procurement: ProcurementType,
    public readonly uom: UnitOfMeasure,
    public readonly status: Status,
    public readonly type: MaterialType,
    public readonly manufacturer: string | null,
    public readonly createdAt: Date,
    public readonly createdBy: string,
    public readonly updatedAt: Date,
    public readonly updatedBy: string
  ) {}

  static fromDto(d: MaterialDto): MaterialVM {
    return new MaterialVM(
      d.id,
      d.materialName,
      d.description ?? null,
      d.processCode ?? null,
      d.industrySector,
      d.procurementType,
      d.baseUnitOfMeasurement,
      d.materialStatus,
      d.materialType,
      d.manufacturer ?? null,
      toDate(d.createdDate),
      d.createdBy,
      toDate(d.lastModifiedDate),
      d.lastModifiedBy
    );
  }

  /** Utile si tu veux renvoyer un PUT/POST (ex: update) en réutilisant le VM */
  toDto(): MaterialDto {
    return {
      id: this.id,
      materialName: this.name,
      description: this.description ?? null,
      processCode: this.processCode ?? null, // 🔁

      industrySector: this.sector,
      procurementType: this.procurement,
      baseUnitOfMeasurement: this.uom,
      materialStatus: this.status,
      materialType: this.type,
      manufacturer: this.manufacturer ?? null,
      createdDate: this.createdAt.toISOString(),
      createdBy: this.createdBy,
      lastModifiedDate: this.updatedAt.toISOString(),
      lastModifiedBy: this.updatedBy
    };
  }

  get displayLabel() {
    return `${this.id} — ${this.name} (${this.type})`;
  }
}
