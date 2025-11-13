// src/app/core/model/interfaces/material.dto.ts
import {
  IndustrySector,
  ProcurementType,
  UnitOfMeasure,
  Status,
  MaterialType
} from '../../enum';

export interface MaterialDto {
  id: number;
  materialName: string;
  description?: string | null;
  processCode?: string | null;            // ✅ remplace categoryName

  industrySector: IndustrySector;
  procurementType: ProcurementType;
  baseUnitOfMeasurement: UnitOfMeasure;
  materialStatus: Status;
  materialType: MaterialType;
  manufacturer?: string | null;

  createdDate: string;
  createdBy: string;
  lastModifiedDate: string | null;        // ✅ souvent nullable
  lastModifiedBy: string;
}
