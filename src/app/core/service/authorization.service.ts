import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { map, Observable } from 'rxjs';

/* ====== API ROOTS (aligne avec ta route réelle) ====== */
const HOST  = 'https://localhost:7286';
const BASE  = `${HOST}/CMESManagement/AuthorizationRouting`;
const ROLES = `${BASE}/Roles`;
const CLAIMS = `${BASE}/Claims`;

/* ====== Envelope générique du backend ====== */
type ApiResponse<T> =
  | { succeeded?: boolean; statusCode?: string | number; message?: string | null; data: T; errors?: any; meta?: any }
  | T;

const unwrap = <T>(res: ApiResponse<T>): T =>
  res && typeof res === 'object' && 'data' in (res as any)
    ? ((res as any).data as T)
    : (res as T);

/* ====== Tes types existants (on réutilise) ====== */
import { RoleDto } from '../model/interfaces/role.dto';
import { RoleVM }  from '../model/classes/role.model';

/* ---------- DTOs simples pour POST/PUT ---------- */
export interface AddRoleRequest {
  roleName: string;
  description?: string;
  code?: string;
  displayName?: string | null;
  colorHex?: string | null;
  isSystem?: boolean;
  isActive?: boolean;
  notes?: string | null;
}

// authorization.service.ts
export interface EditRoleRequest {
  id: number;
  roleName: string;
  code: string;                     // ✅ ajouté: obligatoire côté back
  displayName?: string | null;
  description?: string;
  colorHex?: string | null;
  isSystem?: boolean;               // ✅ ajouté: optionnel côté client
  isActive?: boolean;
  notes?: string | null;
}


export interface ManageUserRolesResult {
  userId: number;
  userName?: string | null;
  email?: string | null;
  fullName?: string | null;
  profileImageFileName?: string | null;
  userRoles: { id: number; name: string; description?: string | null; createdAt?: string; hasRole: boolean }[];
}

export interface UpdateUserRolesRequest {
  userId: number;
  userRoles: { id: number; name: string; hasRole: boolean }[];
}

export interface ManageUserClaimsResult {
  userId: number;
  userClaims: { type: string; value: boolean }[];
}
export interface UpdateUserClaimsRequest {
  userId: number;
  userClaims: { type: string; value: boolean }[];
}

/* ====== NEW: Role claims comme user claims ====== */
export interface ManageRoleClaimsResult {
  roleId: number;
  roleName?: string | null;
  code?: string | null;
  displayName?: string | null;
  roleClaims: { type: string; value: boolean }[];
}
export interface UpdateRoleClaimsRequest {
  roleId: number;
  roleClaims: { type: string; value: boolean }[];
}

/* ---------- helpers [FromForm] pour Create/Edit ---------- */
function buildCreateRoleForm(req: AddRoleRequest): FormData {
  const fd = new FormData();
  fd.append('RoleName', req.roleName);
  if (req.description != null)  fd.append('Description', req.description);
  if (req.code != null)         fd.append('Code', req.code);
  if (req.displayName != null)  fd.append('DisplayName', String(req.displayName));
  if (req.colorHex != null)     fd.append('ColorHex', String(req.colorHex));
  if (typeof req.isSystem === 'boolean') fd.append('IsSystem', String(req.isSystem));
  if (typeof req.isActive === 'boolean') fd.append('IsActive', String(req.isActive));
  if (req.notes != null)        fd.append('Notes', String(req.notes));
  return fd;
}
function buildEditRoleForm(req: EditRoleRequest): FormData {
  const fd = new FormData();
  fd.append('Id', String(req.id));
  fd.append('RoleName', req.roleName);
  if (req.description != null)  fd.append('Description', req.description);
  if (req.displayName != null)  fd.append('DisplayName', String(req.displayName));
  if (req.colorHex != null)     fd.append('ColorHex', String(req.colorHex));
  if (typeof req.isActive === 'boolean') fd.append('IsActive', String(req.isActive));
  if (req.notes != null)        fd.append('Notes', String(req.notes));
  return fd;
}

/* ============================================================
   SERVICE — utilise ton RoleDto + RoleVM.fromDto
   ============================================================ */
@Injectable({ providedIn: 'root' })
export class AuthorizationService {
  private http = inject(HttpClient);

  /* ----- ROLES ----- */

  getRoles(): Observable<RoleVM[]> {
    return this.http.get<ApiResponse<RoleDto[]>>(`${ROLES}/Role-List`).pipe(
      map(unwrap),
      map(arr => (Array.isArray(arr) ? arr.map(RoleVM.fromDto) : []))
    );
  }

  getRoleById(id: number): Observable<RoleVM> {
    return this.http.get<ApiResponse<RoleDto>>(`${ROLES}/Role-By-Id/${id}`).pipe(
      map(unwrap),
      map(RoleVM.fromDto)
    );
  }

  createRole(req: AddRoleRequest): Observable<string> {
    const form = buildCreateRoleForm(req);
    return this.http.post<ApiResponse<string>>(`${ROLES}/Create`, form).pipe(map(unwrap));
  }

  editRole(req: EditRoleRequest): Observable<string> {
  // ENVOI JSON (pas de FormData)
  return this.http.put<ApiResponse<string>>(`${ROLES}/Edit`, req).pipe(map(unwrap));
}


  deleteRole(id: number): Observable<string> {
    return this.http.delete<ApiResponse<string>>(`${ROLES}/Delete/${id}`).pipe(map(unwrap));
  }

  /* ----- USER ↔ ROLES MATRIX ----- */

  manageUserRoles(userId: number): Observable<ManageUserRolesResult> {
    return this.http
      .get<ApiResponse<ManageUserRolesResult>>(`${ROLES}/Manage-User-Roles/${userId}`)
      .pipe(map(unwrap));
  }

  updateUserRoles(body: UpdateUserRolesRequest): Observable<string> {
    return this.http
      .put<ApiResponse<string>>(`${ROLES}/Update-User-Roles`, body)
      .pipe(map(unwrap));
  }

  /* ----- USER CLAIMS ----- */

  manageUserClaims(userId: number): Observable<ManageUserClaimsResult> {
    return this.http
      .get<ApiResponse<ManageUserClaimsResult>>(`${CLAIMS}/Manage-User-Claims/${userId}`)
      .pipe(map(unwrap));
  }

  updateUserClaims(body: UpdateUserClaimsRequest): Observable<string> {
    return this.http
      .put<ApiResponse<string>>(`${CLAIMS}/Update-User-Claims`, body)
      .pipe(map(unwrap));
  }

  /* ----- ROLE CLAIMS (NEW) ----- */

  /** GET /Claims/Manage-Role-Claims/{roleId} */
  manageRoleClaims(roleId: number): Observable<ManageRoleClaimsResult> {
    return this.http
      .get<ApiResponse<ManageRoleClaimsResult>>(`${CLAIMS}/Manage-Role-Claims/${roleId}`)
      .pipe(map(unwrap));
  }

  /** PUT /Claims/Update-Role-Claims */
  updateRoleClaims(body: UpdateRoleClaimsRequest): Observable<string> {
    return this.http
      .put<ApiResponse<string>>(`${CLAIMS}/Update-Role-Claims`, body)
      .pipe(map(unwrap));
  }

  /** Facilité: depuis une RoleVM (utilise RoleVM.toUpdateRoleClaimsRequest) */
  updateRoleClaimsFromVm(vm: RoleVM): Observable<string> {
    return this.updateRoleClaims(vm.toUpdateRoleClaimsRequest());
  }
}
