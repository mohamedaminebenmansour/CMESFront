// src/app/core/service/application-user.service.ts
import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { RoleDto } from '../model/interfaces/role.dto';

/* ---------- API roots ---------- */
const HOST = 'https://localhost:7286';
const USER_BASE = `${HOST}/api/ApplicationUser/CMESManagement/User`;

/* ---------- API envelope helpers ---------- */
type ApiResponse<T> =
  | { succeeded: boolean; message?: string | null; statusCode?: number | string; data: T; errors?: any; meta?: any }
  | T;

const unwrap = <T>(res: ApiResponse<T>): T =>
  res && typeof res === 'object' && 'data' in (res as any)
    ? ((res as any).data as T)
    : (res as T);

/* ---------- Helpers ---------- */
const toIso = (v: Date | string | null | undefined) =>
  v == null ? null : v instanceof Date ? v.toISOString() : v;

/* ---------- Payloads ---------- */
export type AddUserPayload = {
  fullName: string;
  userName: string;
  email: string;
  phoneNumber?: string | null;
  address?: string | null;
  country?: string | null;
  dateOfBirth?: Date | string | null;
  /** fichier avatar */
  profileImage?: File | null;
  /** nouveaux champs */
  isMale?: boolean | null;
  employeeCode?: string | null;
  /** auth */
  password: string;
  confirmPassword: string;
};

export type EditUserPayload = {
  id: number;
  fullName: string;
  userName: string;
  email: string;
  phoneNumber?: string | null;
  address?: string | null;
  country?: string | null;
  dateOfBirth?: Date | string | null;
  profileImage?: File | null;
  /** nouveaux champs */
  isMale?: boolean | null;
  employeeCode?: string | null;
};

export type ChangePasswordPayload = {
  id: number;
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
};

/* ---------- DTO (lecture) ---------- */
export interface ApplicationUserDto {
  id: number;
  fullName: string;
  userName: string;
  email: string;

  phoneNumber?: string | null;
  address?: string | null;
  country?: string | null;
  dateOfBirth?: string | null;            // ISO
  profileImageFileName?: string | null;   // côté serveur

  // nouveaux champs
  isMale?: boolean | null;                // true/false/null
  employeeCode?: string | null;

  // audit
  createdDate?: string;
  createdBy?: string;
  lastModifiedDate?: string | null;
  lastModifiedBy?: string | null;

  rolesCount?: number | null;
  roles?: RoleDto[] | null;
}

/* ---------- Service ---------- */
@Injectable({ providedIn: 'root' })
export class ApplicationUserService {
  private http = inject(HttpClient);

  /* ===== LIST (sans pagination) ===== */
  list(): Observable<ApplicationUserDto[]> {
    const url = `${USER_BASE}/List`;
    return this.http.get<ApiResponse<ApplicationUserDto[]>>(url).pipe(map(unwrap));
  }

  /* ===== DETAILS ===== */
  getById(id: number): Observable<ApplicationUserDto> {
    const url = `${USER_BASE}/${id}`; // ✅ slash corrigé
    return this.http.get<ApiResponse<ApplicationUserDto>>(url).pipe(map(unwrap));
  }

  /* ===== CREATE (multipart/form-data) ===== */
  signUp(p: AddUserPayload): Observable<string> {
    const url = `${USER_BASE}/Create`;
    const form = buildUserFormData(p, true);
    return this.http.post<ApiResponse<string>>(url, form).pipe(map(unwrap));
  }

  /* ===== EDIT (multipart/form-data) ===== */
  edit(p: EditUserPayload): Observable<string> {
    const url = `${USER_BASE}/Edit`;
    const form = buildUserFormData(p, false);
    return this.http.put<ApiResponse<string>>(url, form).pipe(map(unwrap));
  }

  /* ===== CHANGE PASSWORD (application/json) ===== */
  changePassword(p: ChangePasswordPayload): Observable<string> {
    const url = `${USER_BASE}/Change-Password`;
    const body = {
      id: p.id,
      currentPassword: p.currentPassword,
      newPassword: p.newPassword,
      confirmPassword: p.confirmPassword,
    };
    return this.http.put<ApiResponse<string>>(url, body).pipe(map(unwrap));
  }

  /* ===== DELETE ===== */
  delete(id: number): Observable<string> {
    const url = `${USER_BASE}/${id}`;
    return this.http.delete<ApiResponse<string>>(url).pipe(map(unwrap));
  }
}

/* ---------- FormData builders (Create/Edit) ---------- */
const buildUserFormData = (p: AddUserPayload | EditUserPayload, isCreate: boolean): FormData => {
  const fd = new FormData();

  if (!isCreate) fd.append('Id', String((p as EditUserPayload).id));

  fd.append('FullName', p.fullName);
  fd.append('UserName', p.userName);
  fd.append('Email', p.email);

  if (p.phoneNumber) fd.append('PhoneNumber', p.phoneNumber);
  if (p.address)     fd.append('Address', p.address);
  if (p.country)     fd.append('Country', p.country);

  const dobIso = toIso((p as any).dateOfBirth ?? null);
  if (dobIso) fd.append('DateOfBirth', dobIso);

  if (typeof (p as any).isMale === 'boolean') {
    fd.append('IsMale', String((p as any).isMale)); // "true" / "false"
  }
  if ((p as any).employeeCode) {
    fd.append('EmployeeCode', (p as any).employeeCode as string);
  }

  const file = (p as any).profileImage as File | null | undefined;
  if (file) fd.append('ProfileImage', file);

  if (isCreate) {
    const c = p as AddUserPayload;
    fd.append('Password', c.password);
    fd.append('ConfirmPassword', c.confirmPassword);
  }
  return fd;
};
