// Doit matcher les réponses backend (GetUserByIdResponse, listes, etc.)
import { RoleDto } from './role.dto';


export interface ApplicationUserDto {
  id: number;
  fullName: string;
  userName: string;
  email: string;

  phoneNumber?: string | null;
  address?: string | null;
  country?: string | null;
  dateOfBirth?: string | null;           // ISO (ou null)

  profileImageFileName?: string | null;  // nom fichier côté serveur

  // Nouveaux champs
  isMale?: boolean | null;               // true=Male, false=Female, null=non précisé
  employeeCode?: string | null;

  // Audit (optionnels selon API)
  createdDate?: string;                  // ISO
  createdBy?: string;
  lastModifiedDate?: string | null;      // ISO
  lastModifiedBy?: string | null;


   // ✅ Rôles (aligné backend: int? RolesCount, List<GetRolesListResult>?)
  rolesCount?: number | null;
  roles?: RoleDto[] | null;



   
}
