// model/classes/bom-component.model.ts
import { UnitOfMeasure, UOM_LABEL } from '../../enum';
import { MaterialVM } from './material.model';
import { BomComponentDto } from '../interfaces/bom-component.dto';

const toDate = (v?: string | null) => (v ? new Date(v) : new Date());

export class BomComponentVM {
  constructor(
    public readonly id: number,
    public readonly componentNumber: string,
    public readonly sequence: number,
    public readonly description: string | null,

    public readonly quantity: number,
    public readonly uom: UnitOfMeasure,

    public readonly bomHeaderNumber: string,
    public readonly materialName: string | null,        // texte
    public readonly subComponentNumber: string | null,  // texte (parent)

    public readonly scrapPct: number,

    public readonly createdAt: Date,
    public readonly createdBy: string,
    public readonly updatedAt: Date,
    public readonly updatedBy: string,

    public readonly material: MaterialVM | null,
    public readonly children: BomComponentVM[]          // enfants présents sous ce nœud
  ) {}

  /* ------------ Mapping ------------ */
  static fromDto(d: BomComponentDto): BomComponentVM {
    return new BomComponentVM(
      d.id,
      d.componentNumber,
      d.sequence,
      d.description ?? null,

      Number(d.quantity ?? 0),
      d.unitOfMeasurement,

      d.bomHeaderNumber,
      d.materialName ?? null,
      d.subComponentNumber ?? null,

      Number(d.scrapPercentage ?? 0),

      toDate(d.createdDate),
      d.createdBy,
      toDate(d.lastModifiedDate),
      d.lastModifiedBy,

      d.material ? MaterialVM.fromDto(d.material) : null,
      (d.childComponents ?? []).map(BomComponentVM.fromDto)
    );
  }

  toDto(): BomComponentDto {
    return {
      id: this.id,

      componentNumber: this.componentNumber,
      sequence: this.sequence,
      description: this.description ?? null,

      quantity: this.quantity,
      unitOfMeasurement: this.uom,

      bomHeaderNumber: this.bomHeaderNumber,
      materialName: this.materialName ?? null,
      subComponentNumber: this.subComponentNumber ?? null,

      scrapPercentage: this.scrapPct,

      createdDate: this.createdAt.toISOString(),
      createdBy: this.createdBy,
      lastModifiedDate: this.updatedAt.toISOString(),
      lastModifiedBy: this.updatedBy,

      // Navigations: on renvoie le minimum (évite les boucles parent/enfant)
      material: this.material ? this.material.toDto() : null,
      childComponents: this.children.map(c => c.toDto())
    };
  }

  /* ------------ Helpers UI ------------ */

  /** Quantité “brute” (incluant le pourcentage de rebut). */
  get grossQuantity(): number {
    return +(this.quantity * (1 + (this.scrapPct || 0) / 100)).toFixed(4);
  }

  /** Libellé UoM user-friendly. */
  get uomLabel(): string {
    return (UOM_LABEL as any)[this.uom] ?? String(this.uom);
  }

  /** Libellé compact pour liste / arbre. */
  get display(): string {
    const name = this.material?.name ?? (this.description || this.materialName || 'Component');
    return `#${this.sequence} — ${name} × ${this.quantity} ${this.uomLabel}`;
  }

  /** Aplatit le sous-arbre en tableau. */
  static flatten(root: BomComponentVM): BomComponentVM[] {
    return [root, ...root.children.flatMap(BomComponentVM.flatten)];
  }
}
