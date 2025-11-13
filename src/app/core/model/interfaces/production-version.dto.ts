// src/app/core/interfaces/production-version.dto.ts
import { Usage, RoutingStatus, UnitOfMeasure, ProcurementType } from '../../enum';

export interface ProductionVersionDto {
  id: number;
  code: string;

  // FKs textuelles
  materialName: string;
  bomHeaderNumber: string;
  routingCode: string;
  plantCode: string;

  // métier
  validFrom: string;            // ISO (backend attend "validFrom")
  validTo?: string | null;      // ISO | null

  fromLotSize: number;          // number coté front (decimal côté SQL)
  toLotSize: number;

  status: RoutingStatus;        // string-enum
  priority?: number | null;
  usage: Usage;                 // string-enum
  procurementTypeOverride?: ProcurementType | null; // correspond au champ nullable du modèle

  // UoM + facteurs
  unit: UnitOfMeasure;
  unitFactorToBom: number;
  unitFactorToRouting: number;

  // audit
  createdDate: string;
  createdBy: string;
  lastModifiedDate: string;
  lastModifiedBy: string;
}
