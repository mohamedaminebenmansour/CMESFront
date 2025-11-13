// src/app/core/model/classes/application-user.vm.ts
import { ApplicationUserDto } from '../interfaces/application-user.dto';
import { RoleDto } from '../interfaces/role.dto';

const toDate = (v?: string | null) => (v ? new Date(v) : null);

export class ApplicationUserVM {
  constructor(
    public readonly id: number,
    public fullName: string,
    public userName: string,
    public email: string,

    public phoneNumber: string | null,
    public address: string | null,
    public country: string | null,
    public dateOfBirth: Date | null,

    public profileImageFileName: string | null,

    // Nouveaux champs
    public isMale: boolean | null,
    public employeeCode: string | null,

    // ✅ Rôles
    public rolesCount: number,
    public roles: RoleDto[],

    // Audit
    public readonly createdAt: Date | null,
    public readonly createdBy: string | null,
    public updatedAt: Date | null,
    public updatedBy: string | null,
  ) {}

  /* ---------- Mapping ---------- */
  static fromDto(d: ApplicationUserDto): ApplicationUserVM {
    const roles: RoleDto[] = Array.isArray(d.roles ?? undefined) ? (d.roles as RoleDto[]) : [];
    const count = typeof d.rolesCount === 'number' ? (d.rolesCount ?? 0) : roles.length;

    return new ApplicationUserVM(
      d.id,
      d.fullName,
      d.userName,
      d.email,

      d.phoneNumber ?? null,
      d.address ?? null,
      d.country ?? null,
      toDate(d.dateOfBirth),

      d.profileImageFileName ?? null,

      d.isMale ?? null,
      d.employeeCode ?? null,

      count,
      roles,

      toDate(d.createdDate),
      d.createdBy ?? null,
      toDate(d.lastModifiedDate ?? null),
      d.lastModifiedBy ?? null,
    );
  }

  toDto(): ApplicationUserDto {
    return {
      id: this.id,
      fullName: this.fullName,
      userName: this.userName,
      email: this.email,

      phoneNumber: this.phoneNumber,
      address: this.address,
      country: this.country,
      dateOfBirth: this.dateOfBirth?.toISOString() ?? null,

      profileImageFileName: this.profileImageFileName,

      isMale: this.isMale,
      employeeCode: this.employeeCode,

      createdDate: this.createdAt?.toISOString(),
      createdBy: this.createdBy ?? undefined,
      lastModifiedDate: this.updatedAt?.toISOString() ?? null,
      lastModifiedBy: this.updatedBy ?? null,

      // ✅ Rôles
      rolesCount: this.rolesCount,
      roles: this.roles,
    };
  }

  /* ---------- Helpers d’affichage ---------- */
  get displayLabel(): string {
    return `${this.fullName} — ${this.email}`;
  }

  get hasAvatar(): boolean { return !!this.profileImageFileName; }

  get shortAddress(): string {
    const p1 = this.address ?? '';
    const p2 = this.country ?? '';
    const both = [p1, p2].filter(Boolean).join(', ');
    return both || '—';
  }

  get bornOnLabel(): string {
    return this.dateOfBirth ? this.dateOfBirth.toLocaleDateString() : '—';
  }

  get genderLabel(): string {
    return this.isMale === null ? '—' : (this.isMale ? 'Male' : 'Female');
  }

  // ✅ Bonus UI
  get roleNames(): string[] {
    return (this.roles ?? []).map(r => r.displayName || r.name).filter(Boolean) as string[];
  }
  get primaryRoleLabel(): string {
    const r = (this.roles ?? [])[0];
    if (!r) return '—';
    const label = r.displayName || r.name || 'Role';
    return r.code ? `${label} (${r.code})` : label;
  }
}
