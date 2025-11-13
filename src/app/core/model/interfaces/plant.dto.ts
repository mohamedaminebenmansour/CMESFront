import { Currency, TimeZoneId } from '../../enum';

export interface WorkCenterMiniDto {
  id: number;
  name: string;
  code?: string | null;       // si ton backend renvoie le code
}

export interface PlantDto {
  id: number;
  code: string;
  name: string;

  address?: string | null;
  city?: string | null;
  country?: string | null;
  timeZoneId: TimeZoneId;

  currency: Currency;

  createdDate: string;
  createdBy: string;
  lastModifiedDate: string;
  lastModifiedBy: string;

  workCenterCount?: number;

  // ⬇️ nouveau : list des WCs en détail
  workcenters?: WorkCenterMiniDto[];
}
