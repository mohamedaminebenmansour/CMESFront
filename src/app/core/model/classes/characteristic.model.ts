// src/app/core/model/classes/characteristic.model.ts
import {
  CharacteristicDataType, CHARACTERISTIC_DATA_TYPE_LABEL,
  UnitOfMeasure, UOM_LABEL
} from '../../enum';
import { CharacteristicDto } from '../interfaces/characteristic.dto';

/* ===================== Utils dates ===================== */

/** Retourne Date ou null (accepte ISO ou valeurs déjà Date). */
const toDate = (v?: string | Date | null): Date | null => {
  if (!v) return null;
  if (v instanceof Date) return isNaN(v.getTime()) ? null : v;
  const d = new Date(v);
  return isNaN(d.getTime()) ? null : d;
};

/** Optionnel : normaliser en UTC (préserve y/m/d h:m:s). */
const toUtc = (d: Date | null): Date | null => {
  if (!d) return null;
  return new Date(Date.UTC(
    d.getFullYear(), d.getMonth(), d.getDate(),
    d.getHours(), d.getMinutes(), d.getSeconds(), d.getMilliseconds()
  ));
};

/** Formattage court local. */
const fmt = (d: Date | null) => (d ? d.toLocaleDateString() : '—');

/* ===================== Type guard DTO ===================== */

export const isCharacteristicDto = (x: any): x is CharacteristicDto => {
  return !!x
    && typeof x.id === 'number'
    && typeof x.code === 'string'
    && typeof x.characteristicDataType !== 'undefined'
    && typeof x.unitOfMeasure !== 'undefined'
    && typeof x.multipleValuesAllowed === 'boolean'
    && typeof x.allowNegativeValues === 'boolean'
    && typeof x.isActive === 'boolean'
    && typeof x.createdDate === 'string'
    && typeof x.lastModifiedDate === 'string';
};

/* ===================== View Model ===================== */

export class CharacteristicVM {
  constructor(
    public readonly id: number,
    public code: string,
    public description: string | null,

    // Métier
    public characteristicDataType: CharacteristicDataType,
    public unitOfMeasure: UnitOfMeasure,
    public multipleValuesAllowed: boolean,
    public allowNegativeValues: boolean,

    // Validité
    public activeFrom: Date | null,
    public activeTo: Date | null,
    public readonly isActive: boolean,

    // Valeur par défaut (brute)
    public defaultValue: string | null,

    // Contraintes Numeric
    public numericMin: number | null,
    public numericMax: number | null,
    public decimalPlaces: number | null,

    // Contraintes Text
    public maxCharLength: number | null,
    public caseSensitive: boolean | null,

    // Contraintes Date
    public dateMin: Date | null,
    public dateMax: Date | null,

    // Audit
    public readonly createdAt: Date,
    public readonly createdBy: string,
    public updatedAt: Date,
    public updatedBy: string
  ) {}

  /* ===================== Mapping ===================== */

  /** Mapping strict : suppose un DTO valide (utiliser `safeFromDto` sinon). */
  static fromDto(d: CharacteristicDto, normalizeUtc = false): CharacteristicVM {
    const dActiveFrom = normalizeUtc ? toUtc(toDate(d.activeFrom)) : toDate(d.activeFrom);
    const dActiveTo   = normalizeUtc ? toUtc(toDate(d.activeTo))   : toDate(d.activeTo);
    const dDateMin    = normalizeUtc ? toUtc(toDate(d.dateMin))    : toDate(d.dateMin);
    const dDateMax    = normalizeUtc ? toUtc(toDate(d.dateMax))    : toDate(d.dateMax);

    return new CharacteristicVM(
      d.id,
      d.code,
      d.description ?? null,

      d.characteristicDataType,
      d.unitOfMeasure,
      d.multipleValuesAllowed,
      d.allowNegativeValues,

      dActiveFrom,
      dActiveTo,
      d.isActive,

      d.defaultValue ?? null,

      d.numericMin ?? null,
      d.numericMax ?? null,
      d.decimalPlaces ?? null,

      d.maxCharLength ?? null,
      d.caseSensitive ?? null,

      dDateMin,
      dDateMax,

      toDate(d.createdDate)!, // garanti par guard + backend
      d.createdBy,
      toDate(d.lastModifiedDate)!,
      d.lastModifiedBy
    );
  }

  /** Mapping robuste : valide le shape et jette une erreur détaillée si invalide. */
  static safeFromDto(x: unknown, normalizeUtc = false): CharacteristicVM {
    if (!isCharacteristicDto(x)) {
      // Compose a short diff for debugging
      const missing: string[] = [];
      const required: Array<[keyof CharacteristicDto, string]> = [
        ['id', 'number'], ['code', 'string'],
        ['characteristicDataType', 'enum'], ['unitOfMeasure', 'enum'],
        ['multipleValuesAllowed', 'boolean'], ['allowNegativeValues', 'boolean'],
        ['isActive', 'boolean'], ['createdDate', 'string'], ['lastModifiedDate', 'string']
      ];
      for (const [k, t] of required) {
        if (!(x as any)?.hasOwnProperty(k)) missing.push(`${String(k)}:${t}`);
      }
      throw new Error(`CharacteristicDto invalid or incomplete. Missing -> [${missing.join(', ')}]`);
    }
    return CharacteristicVM.fromDto(x, normalizeUtc);
  }

  toDto(): CharacteristicDto {
    return {
      id: this.id,
      code: this.code,
      description: this.description ?? null,

      characteristicDataType: this.characteristicDataType,
      unitOfMeasure: this.unitOfMeasure,
      multipleValuesAllowed: this.multipleValuesAllowed,
      allowNegativeValues: this.allowNegativeValues,

      activeFrom: this.activeFrom?.toISOString() ?? null,
      activeTo: this.activeTo?.toISOString() ?? null,
      isActive: this.isActive,

      defaultValue: this.defaultValue ?? null,

      numericMin: this.numericMin,
      numericMax: this.numericMax,
      decimalPlaces: this.decimalPlaces,

      maxCharLength: this.maxCharLength,
      caseSensitive: this.caseSensitive,

      dateMin: this.dateMin?.toISOString() ?? null,
      dateMax: this.dateMax?.toISOString() ?? null,

      createdDate: this.createdAt.toISOString(),
      createdBy: this.createdBy,
      lastModifiedDate: this.updatedAt.toISOString(),
      lastModifiedBy: this.updatedBy
    };
  }

  /* ===================== Helpers d’affichage ===================== */

  get dataTypeLabel(): string {
    return CHARACTERISTIC_DATA_TYPE_LABEL[this.characteristicDataType];
  }

  get unitLabel(): string {
    return UOM_LABEL[this.unitOfMeasure];
  }

  get validityLabel(): string {
    return `${fmt(this.activeFrom)} → ${this.activeTo ? fmt(this.activeTo) : 'Open'}`;
  }

  get activityLabel(): string {
    return this.isActive ? 'Active' : 'Inactive';
  }

  get activityClass(): string {
    return this.isActive ? 'active' : 'inactive';
  }

  get keyLabel(): string {
    return `${this.code} • ${this.dataTypeLabel} • ${this.unitLabel}`;
  }

  get displayLabel(): string {
    return `${this.code} — ${this.dataTypeLabel}`;
  }

  get fullDescription(): string {
    return `${this.code} — ${this.dataTypeLabel} • ${this.unitLabel} • ${this.activityLabel}`;
  }

  /* ===================== Validation côté UI ===================== */

  validateValue(rawValue: string): boolean {
    // Champ vide autorisé si pas de defaultValue (la contrainte "obligatoire" se gère par formulaire)
    const value = (rawValue ?? '').trim() || (this.defaultValue ?? '');

    switch (this.characteristicDataType) {
      case CharacteristicDataType.Numeric:  return this.validateNumeric(value);
      case CharacteristicDataType.Text:     return this.validateText(value);
      case CharacteristicDataType.Date:     return this.validateDate(value);
      case CharacteristicDataType.Boolean:  return this.validateBoolean(value);
      default: return false;
    }
  }

  private validateNumeric(value: string): boolean {
    // Support virgule/point
    const s = value.replace(/\s+/g, '').replace(',', '.');
    const num = Number(s);
    if (Number.isNaN(num)) return false;

    if (!this.allowNegativeValues && num < 0) return false;
    if (this.decimalPlaces !== null && this.decimalPlaces !== undefined) {
      const dec = s.split('.')[1];
      if (dec && dec.length > this.decimalPlaces) return false;
    }
    if (this.numericMin !== null && this.numericMin !== undefined && num < this.numericMin) return false;
    if (this.numericMax !== null && this.numericMax !== undefined && num > this.numericMax) return false;

    return true;
    }

  private validateText(value: string): boolean {
    if (this.maxCharLength != null && value.length > this.maxCharLength) return false;
    return true;
  }

  private validateDate(value: string): boolean {
    const d = toDate(value);
    if (!d) return false;
    if (this.dateMin && d < this.dateMin) return false;
    if (this.dateMax && d > this.dateMax) return false;
    return true;
  }

  private validateBoolean(value: string): boolean {
    const v = value.toLowerCase().trim();
    return v === 'true' || v === 'false' || v === '1' || v === '0';
  }

  /* ===================== Résumé contraintes ===================== */

  get constraintsSummary(): string {
    const c: string[] = [];

    if (this.multipleValuesAllowed) c.push('Multiple values');
    if (this.characteristicDataType === CharacteristicDataType.Numeric) {
      if (!this.allowNegativeValues) c.push('No negatives');
      if (this.numericMin != null) c.push(`Min: ${this.numericMin}`);
      if (this.numericMax != null) c.push(`Max: ${this.numericMax}`);
      if (this.decimalPlaces != null) c.push(`Decimals: ${this.decimalPlaces}`);
    }
    if (this.characteristicDataType === CharacteristicDataType.Text) {
      if (this.maxCharLength != null) c.push(`Max length: ${this.maxCharLength}`);
    }
    if (this.characteristicDataType === CharacteristicDataType.Date) {
      if (this.dateMin) c.push(`From: ${fmt(this.dateMin)}`);
      if (this.dateMax) c.push(`To: ${fmt(this.dateMax)}`);
    }

    return c.length ? c.join(' • ') : 'No constraints';
  }
}
