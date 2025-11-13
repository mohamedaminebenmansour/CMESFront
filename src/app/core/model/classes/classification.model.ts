import {
  ClassType, CLASS_TYPE_LABEL,
  ProcurementType, PROCUREMENT_LABEL,
  ClassificationCategory, CLASSIFICATION_CATEGORY_LABEL,
  PriorityLevel, PRIORITY_LEVEL_LABEL
} from '../../enum';
import { ClassificationDto } from '../interfaces/classification.dto';

const toDate = (v?: string | null) => (v ? new Date(v) : null);

export class ClassificationVM {
  constructor(
    public readonly id: number,
    public code: string,
    public description: string | null,

    // Métier
    public classType: ClassType,
    public readonly classTypeSapCode: string,
    public procurementType: ProcurementType,
    public category: ClassificationCategory,
    public priority: PriorityLevel,

    // Validité
    public validityStartDate: Date,
    public validityEndDate: Date | null,

    // Audit
    public readonly createdAt: Date,
    public readonly createdBy: string,
    public updatedAt: Date,
    public updatedBy: string,

    // Compteurs
    public materialCount: number = 0,
    public characteristicCount: number = 0,

    // Collections (pour les détails)
    public readonly materials: any[] = [],
    public readonly characteristics: any[] = []
  ) {}

  /* ---------- Mapping ---------- */

  static fromDto(d: ClassificationDto): ClassificationVM {
    return new ClassificationVM(
      d.id,
      d.code,
      d.description ?? null,

      // Métier
      d.classType,
      d.classTypeSapCode,
      d.procurementType,
      d.category,
      d.priority,

      // Validité
      new Date(d.validityStartDate),
      toDate(d.validityEndDate),

      // Audit
      new Date(d.createdDate),
      d.createdBy,
      new Date(d.lastModifiedDate ?? d.createdDate),
      d.lastModifiedBy ?? d.createdBy,

      // Compteurs
      Number(d.materialCount ?? 0),
      Number(d.characteristicCount ?? 0),

      // Collections
      d.materials ?? [],
      d.characteristics ?? []
    );
  }

  toDto(): ClassificationDto {
    return {
      id: this.id,
      code: this.code,
      description: this.description,

      // Métier
      classType: this.classType,
      classTypeSapCode: this.classTypeSapCode,
      procurementType: this.procurementType,
      category: this.category,
      priority: this.priority,

      // Validité
      validityStartDate: this.validityStartDate.toISOString(),
      validityEndDate: this.validityEndDate?.toISOString() ?? null,

      // Audit
      createdDate: this.createdAt.toISOString(),
      createdBy: this.createdBy,
      lastModifiedDate: this.updatedAt.toISOString(),
      lastModifiedBy: this.updatedBy,

      // Compteurs
      materialCount: this.materialCount,
      characteristicCount: this.characteristicCount,

      // Collections
      materials: this.materials,
      characteristics: this.characteristics
    };
  }

  /* ---------- Helpers d'affichage ---------- */

  get classTypeLabel(): string {
    return CLASS_TYPE_LABEL[this.classType];
  }

  get procurementTypeLabel(): string {
    return PROCUREMENT_LABEL[this.procurementType];
  }

  get categoryLabel(): string {
    return CLASSIFICATION_CATEGORY_LABEL[this.category];
  }

  get priorityLabel(): string {
    return PRIORITY_LEVEL_LABEL[this.priority];
  }

  /** Fenêtre de validité formatée */
  get validityLabel(): string {
    const start = this.validityStartDate.toLocaleDateString();
    const end = this.validityEndDate
      ? this.validityEndDate.toLocaleDateString()
      : 'Open';
    return `${start} → ${end}`;
  }

  /** Active si la date est dans la fenêtre de validité (plus de status côté BE) */
  isActiveAt(date: Date = new Date()): boolean {
    return date >= this.validityStartDate &&
           (!this.validityEndDate || date <= this.validityEndDate);
  }

  get isActive(): boolean { return this.isActiveAt(); }

  /** Pour listes/menu */
  get keyLabel(): string {
    return `${this.code} • ${this.classTypeLabel} • ${this.procurementTypeLabel}`;
  }

  get displayLabel(): string {
    return `${this.code} — ${this.classTypeLabel} (${this.classTypeSapCode})`;
  }

  get fullDescription(): string {
    return `${this.code} — ${this.classTypeLabel} • ${this.procurementTypeLabel} • ${this.categoryLabel} • ${this.priorityLabel} • ${this.validityLabel}`;
  }

  /** Compteurs formatés */
  get materialCountLabel(): string {
    return `${this.materialCount} material${this.materialCount !== 1 ? 's' : ''}`;
  }

  get characteristicCountLabel(): string {
    return `${this.characteristicCount} characteristic${this.characteristicCount !== 1 ? 's' : ''}`;
  }
}
