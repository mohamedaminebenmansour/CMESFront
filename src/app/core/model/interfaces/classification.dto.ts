import { 
  ClassType,
  ProcurementType, PROCUREMENT_LABEL,
  ClassificationCategory, CLASSIFICATION_CATEGORY_LABEL,
  PriorityLevel, PRIORITY_LEVEL_LABEL
} from '../../enum';

/**
 * Doit matcher les réponses backend
 * (GetClassificationListResponse / GetSingleClassificationResponse).
 */
export interface ClassificationDto {
  id: number;
  code: string;
  description?: string | null;

  // Métier
  classType: ClassType;              // ex. 'Material_001'
  classTypeSapCode: string;          // ex. '001'
  procurementType: ProcurementType;  // ex. 'InhouseProduction'
  category: ClassificationCategory;  // ex. 'Planning_200'
  priority: PriorityLevel;           // ex. 'High_4'

  // Validité
  validityStartDate: string;         // ISO
  validityEndDate?: string | null;   // ISO

  // Audit
  createdDate: string;
  createdBy: string;
  lastModifiedDate?: string | null;
  lastModifiedBy?: string | null;

  // Compteurs (optionnels selon endpoint)
  materialCount?: number;
  characteristicCount?: number;

  // Collections détaillées (pour GetSingleClassificationResponse)
  materials?: any[];          // À typer avec MaterialDto si nécessaire
  characteristics?: any[];    // À typer avec CharacteristicDto si nécessaire
}
