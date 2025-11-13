import {
  WorkCenterCategory,
  WorkCenterTimeCategory,
  WorkCenterFunctionality,
  TimeUnit,
  Currency,
  Status,
} from '../../enum';

/** Shape échangée avec l'API (.NET) */
export interface WorkCenterDto {
  id: number;

  /** Code du site/usine (FK texte vers Plant.Code) */
  plantCode: string;

  name: string;
  description?: string | null;

  category: WorkCenterCategory;
  timeCategory: WorkCenterTimeCategory;
  timeUnit: TimeUnit;

  setupTime: number;
  machineTime: number;
  laborTime: number;

  machineCost: number;
  setupCost: number;
  laborCost: number;

  currency: Currency;
  status: Status;

  functionality?: WorkCenterFunctionality | null;

  createdDate: string; // ISO
  createdBy: string;
  lastModifiedDate: string; // ISO
  lastModifiedBy: string;

  workCenterCapacityCount?: number | null;
  routingOperationCount?: number | null;
}
