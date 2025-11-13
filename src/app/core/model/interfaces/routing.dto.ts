import { Usage, RoutingStatus, UnitOfMeasure } from '../../enum';

export interface RoutingDto {
  id: number;
  code: string;
  description?: string | null;

  materialName: string;
  plantCode: string;

  /** now real enums (string-enums) */
  usage: Usage;
  status: RoutingStatus;

  fromLotSize: number;
  toLotSize: number;
  isMainRouting: boolean;

  /** NEW already added: ensure it’s typed as enum */
  unit: UnitOfMeasure;

  validFromUtc: string;       // ISO
  validToUtc?: string | null; // ISO | null

  createdDate: string;
  createdBy: string;
  lastModifiedDate: string;
  lastModifiedBy: string;

  operationCount: number;
}
