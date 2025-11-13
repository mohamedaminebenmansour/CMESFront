// src/app/core/model/classes/classification-characteristic.model.ts
import { ClassificationCharacteristicDto } from '../interfaces/classification-characteristic.dto';
import { CharacteristicDataType, CHARACTERISTIC_DATA_TYPE_LABEL } from '../../enum/characteristic-data-type.enum';
import { UnitOfMeasure, UOM_LABEL } from '../../enum/unit-of-measure.enum';

/* ============ Utils dates/nombres ============ */
const toDate = (v?: string | Date | null): Date | null => {
  if (!v) return null;
  if (v instanceof Date) return isNaN(v.getTime()) ? null : v;
  const d = new Date(v);
  return isNaN(d.getTime()) ? null : d;
};
const fmt = (d: Date | null) => (d ? d.toLocaleDateString() : '—');

/* ============ Guards ============ */
export const isClassificationCharacteristicDto = (x: any): x is ClassificationCharacteristicDto => {
  return !!x
    && typeof x.id === 'number'
    && typeof x.code === 'string'
    && typeof x.classificationCode === 'string'
    && typeof x.characteristicCode === 'string'
    && typeof x.validFrom === 'string'
    && typeof x.isPrimary === 'boolean'
    && typeof x.createdDate === 'string'
    && typeof x.lastModifiedDate === 'string';
};

/* ============ VM ============ */
export class ClassificationCharacteristicVM {
  constructor(
    // Identité
    public readonly id: number,
    public readonly code: string,

    // FKs textuelles
    public classificationCode: string,
    public characteristicCode: string,

    // Validité
    public validFrom: Date,
    public validTo: Date | null,

    // Métier
    public isPrimary: boolean,

    // Audit
    public readonly createdAt: Date,
    public readonly createdBy: string,
    public updatedAt: Date,
    public updatedBy: string,

    // ====== DÉTAILS (optionnels) ======
    // Classification
    public classificationDescription: string | null = null,
    public classType: string | null = null,
    public classTypeSapCode: string | null = null,

    // Characteristic
    public characteristicDescription: string | null = null,
    public dataType: CharacteristicDataType | string | null = null,
    public unitOfMeasure: UnitOfMeasure | string | null = null,

    public multipleValuesAllowed: boolean | null = null,
    public allowNegativeValues: boolean | null = null,

    // Contraintes
    public numericMin: number | null = null,
    public numericMax: number | null = null,
    public decimalPlaces: number | null = null,

    public maxCharLength: number | null = null,
    public caseSensitive: boolean | null = null,

    public dateMin: Date | null = null,
    public dateMax: Date | null = null,
  ) {}

  /* ======= Mapping ======= */

  /** Mapping strict (suppose un DTO conforme). */
  static fromDto(d: ClassificationCharacteristicDto): ClassificationCharacteristicVM {
    // Tente de convertir dataType/unitOfMeasure string -> enum si possible, sinon garde la string.
    const parseEnum = <E>(en: any, val: any): any => {
      if (val == null) return null;
      if (typeof val === 'number') return val;
      if (typeof val === 'string' && (en as any)[val] !== undefined) return (en as any)[val];
      return val; // garde la string telle quelle
    };

    return new ClassificationCharacteristicVM(
      d.id,
      d.code,

      d.classificationCode,
      d.characteristicCode,

      toDate(d.validFrom)!,
      toDate(d.validTo),

      d.isPrimary,

      toDate(d.createdDate)!,
      d.createdBy,
      toDate(d.lastModifiedDate)!,
      d.lastModifiedBy,

      d.classificationDescription ?? null,
      d.classType ?? null,
      d.classTypeSapCode ?? null,

      d.characteristicDescription ?? null,
      parseEnum(CharacteristicDataType, d.dataType),
      parseEnum(UnitOfMeasure, d.unitOfMeasure),

      d.multipleValuesAllowed ?? null,
      d.allowNegativeValues ?? null,

      d.numericMin ?? null,
      d.numericMax ?? null,
      d.decimalPlaces ?? null,

      d.maxCharLength ?? null,
      d.caseSensitive ?? null,

      toDate(d.dateMin ?? null),
      toDate(d.dateMax ?? null),
    );
  }

  /** Mapping robuste (valide le shape + message d’erreur clair). */
  static safeFromDto(x: unknown): ClassificationCharacteristicVM {
    if (!isClassificationCharacteristicDto(x)) {
      const missing: string[] = [];
      const must = ['id:number','code:string','classificationCode:string','characteristicCode:string','validFrom:string','isPrimary:boolean','createdDate:string','lastModifiedDate:string'];
      for (const m of must) {
        const [k] = m.split(':');
        if (!(x as any)?.hasOwnProperty(k)) missing.push(m);
      }
      throw new Error(`ClassificationCharacteristicDto invalid or incomplete. Missing -> [${missing.join(', ')}]`);
    }
    return ClassificationCharacteristicVM.fromDto(x);
  }

  /** Re-DTO pour renvoi (PUT) : on renvoie la base (liste) + détails si présents. */
  toDto(): ClassificationCharacteristicDto {
    return {
      id: this.id,
      code: this.code,

      classificationCode: this.classificationCode,
      characteristicCode: this.characteristicCode,

      validFrom: this.validFrom.toISOString(),
      validTo: this.validTo?.toISOString() ?? null,
      isPrimary: this.isPrimary,

      createdDate: this.createdAt.toISOString(),
      createdBy: this.createdBy,
      lastModifiedDate: this.updatedAt.toISOString(),
      lastModifiedBy: this.updatedBy,

      // Détails (facultatifs)
      classificationDescription: this.classificationDescription ?? undefined,
      classType: this.classType ?? undefined,
      classTypeSapCode: this.classTypeSapCode ?? undefined,

      characteristicDescription: this.characteristicDescription ?? undefined,
      dataType: (typeof this.dataType === 'number') ? this.dataType : (this.dataType ?? undefined),
      unitOfMeasure: (typeof this.unitOfMeasure === 'number') ? this.unitOfMeasure : (this.unitOfMeasure ?? undefined),

      multipleValuesAllowed: this.multipleValuesAllowed ?? undefined,
      allowNegativeValues: this.allowNegativeValues ?? undefined,

      numericMin: this.numericMin ?? undefined,
      numericMax: this.numericMax ?? undefined,
      decimalPlaces: this.decimalPlaces ?? undefined,

      maxCharLength: this.maxCharLength ?? undefined,
      caseSensitive: this.caseSensitive ?? undefined,

      dateMin: this.dateMin?.toISOString() ?? undefined,
      dateMax: this.dateMax?.toISOString() ?? undefined,
    };
  }

  /* ======= Helpers UI ======= */

  /** Fenêtre de validité formatée */
  get validityLabel(): string {
    return `${fmt(this.validFrom)} → ${this.validTo ? fmt(this.validTo) : 'Open'}`;
  }

  /** Statut primaire formaté */
  get primaryLabel(): string {
    return this.isPrimary ? 'Primary' : 'Secondary';
  }

  /** Classes/badges utiles */
  get primaryClass(): string {
    return this.isPrimary ? 'primary' : 'secondary';
  }

  isActiveAt(date: Date = new Date()): boolean {
    return date >= this.validFrom && (!this.validTo || date <= this.validTo);
  }
  get isActive(): boolean { return this.isActiveAt(); }
  get isExpired(): boolean { return !!this.validTo && this.validTo < new Date(); }
  get isFuture(): boolean { return this.validFrom > new Date(); }

  /** Labels composés */
  get keyLabel(): string {
    return `${this.classificationCode} ⇄ ${this.characteristicCode} • ${this.primaryLabel}`;
  }

  get displayLabel(): string {
    return `${this.classificationCode} — ${this.characteristicCode} (${this.primaryLabel})`;
  }

  /** DataType/Unit affichables si présents */
  get dataTypeLabel(): string {
    if (typeof this.dataType === 'number') return CHARACTERISTIC_DATA_TYPE_LABEL[this.dataType];
    return this.dataType ?? '—';
  }
  get unitLabel(): string {
    if (typeof this.unitOfMeasure === 'number') return UOM_LABEL[this.unitOfMeasure];
    return this.unitOfMeasure ?? '—';
  }

  /** Tooltip complet */
  get tooltipText(): string {
    return `Link: ${this.classificationCode} ⇄ ${this.characteristicCode}
Primary: ${this.primaryLabel}
Validity: ${this.validityLabel}
DataType: ${this.dataTypeLabel} • UoM: ${this.unitLabel}
Created: ${this.createdAt.toLocaleDateString()} by ${this.createdBy}`;
  }

  /** Détails formatés (utile pour sous-titres) */
  get classificationDetails(): string {
    const p: string[] = [];
    if (this.classType) p.push(this.classType);
    if (this.classTypeSapCode) p.push(`SAP: ${this.classTypeSapCode}`);
    return p.join(' • ') || '—';
  }
  get characteristicDetails(): string {
    const p: string[] = [];
    if (this.characteristicDescription) p.push(this.characteristicDescription);
    p.push(`Type: ${this.dataTypeLabel}`);
    p.push(`UoM: ${this.unitLabel}`);
    return p.join(' • ');
  }
}
