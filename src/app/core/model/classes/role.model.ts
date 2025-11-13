// src/app/core/model/classes/role.model.ts
import { RoleDto, RoleClaimDto } from '../interfaces/role.dto';
import { ApplicationUserDto } from '../interfaces/application-user.dto';

const toDate = (v?: string | null) => (v ? new Date(v) : null);
const toIso  = (d?: Date | null)    => (d ? d.toISOString() : undefined);

export class RoleVM {
  constructor(
    public readonly id: number,

    // Identity
    public name: string,
    public normalizedName: string,

    // Business-friendly
    public code: string,
    public displayName: string,
    public description: string,
    public colorHex: string | null,
    public isSystem: boolean,
    public isActive: boolean,
    public notes: string | null,

    // Audits
    public readonly createdAt: Date | null,
    public readonly createdBy: string | null,
    public updatedAt: Date | null,
    public updatedBy: string | null,

    // Count
    public userCount: number,

    // For details
    public users?: ApplicationUserDto[],

    // ✅ NEW: claims du rôle (array brut + map rapide)
    public roleClaims: RoleClaimDto[] = [],
    public roleClaimMap: Record<string, boolean> = {}
  ) {}

  static fromDto(d: RoleDto): RoleVM {
    const count = typeof d.usersCount === 'number'
      ? d.usersCount
      : (typeof (d as any).UsersCount === 'number' ? (d as any).UsersCount : 0);

    const vm = new RoleVM(
      d.id,
      d.name,
      d.normalizedName,
      d.code,
      d.displayName ?? d.name,
      d.description ?? '',
      d.colorHex ?? null,
      !!d.isSystem,
      !!d.isActive,
      d.notes ?? null,
      toDate(d.createdDate),
      d.createdBy ?? null,
      toDate(d.lastModifiedDate ?? null),
      d.lastModifiedBy ?? null,
      count,
      d.users,
      d.roleClaims ?? [],
      {}
    );

    // construire un accès O(1) par type
    vm.roleClaimMap = Object.fromEntries((vm.roleClaims ?? []).map(c => [c.type, !!c.value]));
    return vm;
  }

  toDto(): Partial<RoleDto> {
    return {
      id: this.id,
      name: this.name,
      normalizedName: this.normalizedName,
      code: this.code,
      displayName: this.displayName,
      description: this.description,
      colorHex: this.colorHex ?? null,
      isSystem: this.isSystem,
      isActive: this.isActive,
      notes: this.notes ?? null,
      createdDate: toIso(this.createdAt)!,
      createdBy: this.createdBy ?? '',
      lastModifiedDate: toIso(this.updatedAt) ?? null,
      lastModifiedBy: this.updatedBy ?? '',
      usersCount: this.userCount,
      users: this.users,
      // on peut aussi renvoyer roleClaims si on veut réutiliser ce DTO côté form
      roleClaims: this.roleClaims
    };
  }

  // -------- Display helpers (inchangés) --------
  get title(): string {
    const disp = this.displayName || this.name;
    return this.code ? `${disp} (${this.code})` : disp;
  }
  get isProtectedLabel(): string { return this.isSystem ? 'System' : 'Custom'; }
  get statusLabel(): string      { return this.isActive ? 'Active' : 'Inactive'; }
  get createdLabel(): string     { return this.createdAt ? this.createdAt.toLocaleString() : '—'; }
  get updatedLabel(): string     { return this.updatedAt ? this.updatedAt.toLocaleString() : '—'; }
  get chipStyle(): Record<string, string> {
    const c = (this.colorHex || '').trim();
    return c ? { borderColor: c, color: c } : {};
  }
  get userNames(): string[] {
    return (this.users ?? []).map(u => u.userName || u.fullName).filter(Boolean) as string[];
  }

  // ✅ NEW: helpers pour l’UI des claims
  hasClaim(type: string): boolean {
    return !!this.roleClaimMap[type];
  }

  setClaim(type: string, value: boolean): void {
    this.roleClaimMap[type] = !!value;
    const idx = this.roleClaims.findIndex(c => c.type === type);
    if (idx >= 0) this.roleClaims[idx].value = !!value;
    else this.roleClaims.push({ type, value: !!value });
  }

  // ✅ NEW: payload prêt pour Update-Role-Claims
  toUpdateRoleClaimsRequest(): { roleId: number; roleClaims: { type: string; value: boolean }[] } {
    // si tu veux normaliser l’ordre/type: Object.keys(roleClaimMap).sort()...
    const arr = Object.entries(this.roleClaimMap).map(([type, val]) => ({ type, value: !!val }));
    // si le map est vide mais que roleClaims a des entrées, on peut fallback:
    const claims = arr.length ? arr : (this.roleClaims ?? []);
    return { roleId: this.id, roleClaims: claims };
  }
}

export const mapRoleArray = (arr: RoleDto[] | undefined | null): RoleVM[] =>
  Array.isArray(arr) ? arr.map(RoleVM.fromDto) : [];
