// src/app/core/model/interfaces/role.dto.ts
import { ApplicationUserDto } from './application-user.dto';

export interface RoleClaimDto {
  type: string;
  value: boolean;  // "true" / "false" côté API; ici on garde boolean pour UI
}

export interface RoleDto {
  id: number;

  // Identity
  name: string;
  normalizedName: string;

  // Business-friendly
  code: string;
  displayName?: string | null;
  description: string;
  colorHex?: string | null;
  isSystem: boolean;
  isActive: boolean;
  notes?: string | null;

  // Audits
  createdDate: string;
  createdBy: string;
  lastModifiedDate: string | null;
  lastModifiedBy: string | null;

  // Counts
  usersCount?: number;
  UsersCount?: number;

  // For details
  users?: ApplicationUserDto[];

  // ✅ NEW: claims du rôle (présents dans la réponse Manage-Role-Claims)
  roleClaims?: RoleClaimDto[];
}
