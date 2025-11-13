// src/app/core/interfaces/production-order.dto.ts
import { UnitOfMeasure, ProductionOrderStatus } from '../../enum';

/**
 * Doit matcher les réponses backend (GetProductionOrderListResponse / GetSingleProductionOrderResponse).
 * Les dates sont en ISO string côté API.
 */
export interface ProductionOrderDto {
  id: number;
  orderNumber: string;

  // FKs textuelles
  materialName: string;
  productionVersionCode: string;
  processCode: string;
  plantCode: string;

  // Métier
  status: ProductionOrderStatus;   // string-enum
  plannedQuantity: number;
  unit: UnitOfMeasure;
  unitFactorToPv: number;
  producedQuantity: number;
  priority: number;
  remarks?: string | null;

  // Champs exposés en plus
  reference?: string | null;
  scrapAllowancePercent?: number | null;

  // Dates (ISO | null/undefined)
  plannedStartDate?: string | null;
  plannedEndDate?: string | null;
  actualStartDate?: string | null;
  actualEndDate?: string | null;

  // Audit
  createdDate: string;
  createdBy: string;
  lastModifiedDate: string;
  lastModifiedBy: string;
}
