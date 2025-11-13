/**
 * Doit matcher les réponses backend (GetMaterialClassificationListResponse / GetSingleMaterialClassificationResponse).
 */
export interface MaterialClassificationDto {
  id: number;
  code: string;
  
  // Clés étrangères
  materialName: string;
  classificationCode: string;
  
  // Validité
  validFrom: string; // ISO
  validTo?: string | null; // ISO
  
  // Métier
  isPrimary: boolean;
  
  // Audit
  createdDate: string;
  createdBy: string;
  lastModifiedDate: string;
  lastModifiedBy: string;
  
  // Détails supplémentaires (pour GetSingleMaterialClassificationResponse)
  materialDescription?: string | null;
  materialProcessCode?: string | null;
  materialStatus?: string;
  materialType?: string;
  baseUnitOfMeasurement?: string;
  
  classificationDescription?: string | null;
  classType?: string;
  classTypeSapCode?: string;
}