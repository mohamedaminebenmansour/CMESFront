// src/app/core/model/interfaces/classification-characteristic.dto.ts
import { CharacteristicDataType } from '../../enum/characteristic-data-type.enum';
import { UnitOfMeasure } from '../../enum/unit-of-measure.enum';

/**
 * Interface unifiée couvrant:
 * - GetClassificationCharacteristicListResponse
 * - GetSingleClassificationCharacteristicResponse (champs "détails" optionnels)
 */
export interface ClassificationCharacteristicDto {
  // --- Identité / AK ---
  id: number;
  code: string; // ex: "CLASSCODE_CHARCODE_3"

  // --- FKs textuelles (AK côté serveur) ---
  classificationCode: string;
  characteristicCode: string;

  // --- Validité & drapeau ---
  validFrom: string;        // ISO
  validTo?: string | null;  // ISO
  isPrimary: boolean;

  // --- Audit ---
  createdDate: string;       // ISO
  createdBy: string;
  lastModifiedDate: string;  // ISO
  lastModifiedBy: string;

  // =================== (DÉTAILS — optionnels) ===================

  // ----- Classification -----
  classificationDescription?: string | null;
  classType?: string | null;
  classTypeSapCode?: string | null;

  // ----- Characteristic -----
  characteristicDescription?: string | null;

  // Le backend renvoie souvent des strings; on tolère enum | string.
  dataType?: CharacteristicDataType | string | null;
  unitOfMeasure?: UnitOfMeasure | string | null;

  multipleValuesAllowed?: boolean;
  allowNegativeValues?: boolean;

  // Contraintes (selon DataType)
  numericMin?: number | null;
  numericMax?: number | null;
  decimalPlaces?: number | null;

  maxCharLength?: number | null;
  caseSensitive?: boolean | null;

  dateMin?: string | null; // ISO
  dateMax?: string | null; // ISO
}
