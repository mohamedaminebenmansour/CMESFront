import { CharacteristicDataType } from '../../enum/characteristic-data-type.enum';
import { UnitOfMeasure } from '../../enum/unit-of-measure.enum';

/**
 * Doit refléter GetSingleCharacteristicResponse / GetCharacteristicListResponse (C#).
 * On utilise une seule interface "complète" pour couvrir liste + détail.
 */
export interface CharacteristicDto {
  id: number;

  code: string;
  description?: string | null;

  characteristicDataType: CharacteristicDataType;
  unitOfMeasure: UnitOfMeasure;

  multipleValuesAllowed: boolean;
  allowNegativeValues: boolean;

  // Validité (meta)
  activeFrom?: string | null; // ISO
  activeTo?: string | null;   // ISO
  isActive: boolean;

  // Default (brute)
  defaultValue?: string | null;

  // Contraintes Numeric
  numericMin?: number | null;
  numericMax?: number | null;
  decimalPlaces?: number | null;

  // Contraintes Text
  maxCharLength?: number | null;
  caseSensitive?: boolean | null;

  // Contraintes Date
  dateMin?: string | null; // ISO
  dateMax?: string | null; // ISO

  // Audit
  createdDate: string;       // ISO
  createdBy: string;
  lastModifiedDate: string;  // ISO
  lastModifiedBy: string;
}
