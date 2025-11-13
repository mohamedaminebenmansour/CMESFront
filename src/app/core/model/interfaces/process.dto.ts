// src/app/core/models/interfaces/process.dto.ts
import {
  Status,
  TimeUnit,
  Currency,
  ProcessType,
} from '../../enum';
import { MaterialDto } from './material.dto';

/**
 * Correspond au payload renvoyé par l’API (GetSingleProcessResponse / GetProcessListResponse).
 * Les enums sont des string-enums côté front, donc compatibles avec les valeurs renvoyées par l’API.
 */
export interface ProcessDto {
  id: number;
  code: string;
  name: string;
  description?: string | null;

  status: Status;
  processType: ProcessType;

  effectiveFrom?: string | null; // ISO string
  effectiveTo?: string | null;   // ISO string

  timeUnit: TimeUnit;
  setupTime?: number | null;
  laborTime?: number | null;
  stdCycleTime?: number | null;

  currency: Currency;
  setupCost?: number | null;
  laborCost?: number | null;
  cycleCost?: number | null;

  // Audit
  createdDate: string;           // ISO
  createdBy: string;
  lastModifiedDate?: string | null; // ISO
  lastModifiedBy?: string | null;

  // Optionnel (selon endpoint)
  materialCount?: number;

  material : MaterialDto ;
}
