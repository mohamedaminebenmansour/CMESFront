import { UnitOfMeasure, TimeUnit } from '../../enum';

/** DTO (miroir C# GetRoutingOperationListResponse / GetSingleRoutingOperationResponse)
 *  ⚠️ Sans objet workCenter, uniquement workCenterName
 */
export interface RoutingOperationDto {
  id: number;
  code: string;

  routingCode: string;
  operationNumber: string;
  description?: string | null;

  plantCode: string;

  sequence: number;

  setupTime: number;
  machineTime: number;
  laborTime: number;

  timeUnit: TimeUnit | string;       // l’API peut renvoyer un texte
  baseQuantity: number;
  unitOfMeasure: UnitOfMeasure | string;

  createdDate: string;               // ISO
  createdBy: string;
  lastModifiedDate: string;          // ISO
  lastModifiedBy: string;

  workCenterName: string;            // ✅ seul champ WC conservé
}
