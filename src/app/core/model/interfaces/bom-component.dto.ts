// model/interfaces/bom-component.dto.ts
import { UnitOfMeasure } from '../../enum';
import { MaterialDto } from './material.dto';

/** DTO retourné / envoyé à l’API pour BomComponent (FK textuelles) */
export interface BomComponentDto {
  id: number;

  componentNumber: string;              // AK lisible, généré côté serveur
  sequence: number;
  description?: string | null;

  quantity: number;
  unitOfMeasurement: UnitOfMeasure;

  bomHeaderNumber: string;              // FK → BomHeader.BomNumber
  materialName?: string | null;         // FK → Material.MaterialName (optionnel si sous-composant)
  subComponentNumber?: string | null;   // FK → BomComponent.ComponentNumber (parent)

  scrapPercentage: number;

  createdDate: string;                  // ISO
  createdBy: string;
  lastModifiedDate: string;             // ISO
  lastModifiedBy: string;

  // Navigations (optionnelles)
  material?: MaterialDto | null;
  // ⚠️ Évite de renvoyer `subComponent` pour ne pas boucler parent/enfant,
  // garde plutôt uniquement `childComponents`.
  subComponent?: BomComponentDto | null;
  childComponents?: BomComponentDto[] | null;
}
