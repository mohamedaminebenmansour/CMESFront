import { Status, UnitOfMeasure, BomVariant } from '../../enum';

/**
 * DTO retourné par l’API (GET).
 * - Dates en ISO string
 * - Enums typés
 * - FK via materialName (pas d’id)
 */
export interface BomHeaderDto {
  id: number;

  bomNumber: string;           // auto-généré (read-only)
  description?: string | null;

  bomStatus: Status;
  unit: UnitOfMeasure;
  baseQuantity: number;

  variant: BomVariant;

  validFrom: string;           // ISO string
  validTo: string;             // ISO string

  createdDate: string;         // ISO string
  createdBy: string;
  lastModifiedDate: string;    // ISO string
  lastModifiedBy: string;

  materialName: string;        // FK → Material.MaterialName
  
}
