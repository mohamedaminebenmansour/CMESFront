// src/app/Features/Authorization/user-claims-roles/user-claims-roles.component.ts
import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { finalize } from 'rxjs/operators';

import {
  AuthorizationService,
  ManageUserClaimsResult,
  ManageUserRolesResult,
  UpdateUserClaimsRequest
} from '../../../core/service/authorization.service';

import {
  ApplicationUserService,
  ApplicationUserDto
} from '../../../core/service/application-user.service';

/* ================= Icons mapping (esthétique) ================= */
const CLAIM_ICONS: Record<string, string> = {
  Material: 'fa-boxes-stacked',
  Bom: 'fa-diagram-project',
  Routing: 'fa-route',
  ProductionOrder: 'fa-clipboard-list',
  ControlModel: 'fa-sliders'
};

/* ================= Types locaux ================= */
type ClaimItem = { type: string; value: boolean };

/** On tolère plusieurs shapes possibles de la réponse rôles. */
type ManageUserRolesResultLoose = ManageUserRolesResult & {
  availableRoles?: string[];
  assignedRoles?: string[];
  roles?: string[];
  allRoles?: string[];
  userRoles?: string[];
  selectedRoles?: string[];
  currentRoles?: string[];
};

function extractAllRoles(res: ManageUserRolesResultLoose): string[] {
  return res.availableRoles
      ?? res.roles
      ?? res.allRoles
      ?? [];
}

function extractAssignedRoles(res: ManageUserRolesResultLoose): string[] {
  return res.assignedRoles
      ?? res.userRoles
      ?? res.selectedRoles
      ?? res.currentRoles
      ?? [];
}

@Component({
  standalone: true,
  selector: 'app-user-claims-roles',
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './user-claims-roles.component.html',
  styleUrls: ['./user-claims-roles.component.scss']
})
export class UserClaimsRolesComponent implements OnInit {
  /* ============ DI ============ */
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private authz = inject(AuthorizationService);
  private usersApi = inject(ApplicationUserService);

  /* ============ Route / user ============ */
  userId = signal<number>(0);
  user = signal<ApplicationUserDto | null>(null);

  /* ============ UI states ============ */
  loadingUser = signal<boolean>(true);

  loadingClaims = signal<boolean>(false);
  savingClaims = signal<boolean>(false);
  errorClaims = signal<string>('');
  infoClaims = signal<string>('');

  loadingRoles = signal<boolean>(false);
  savingRoles = signal<boolean>(false);
  errorRoles = signal<string>('');
  infoRoles = signal<string>('');

  /* ============ Data ============ */
  // Claims
  search = signal<string>('');
  claims = signal<ClaimItem[]>([]);

  // Roles
  availableRoles = signal<string[]>([]);
  selectedRoles = signal<Set<string>>(new Set<string>());

  ngOnInit(): void {
    const uid = Number(this.route.snapshot.paramMap.get('id') || 0);
    this.userId.set(uid);

    this.fetchUser();
    this.loadUserClaims();
    this.loadUserRoles();
  }

  /* ====================== USER ====================== */
  private fetchUser(): void {
    this.loadingUser.set(true);
    this.usersApi.getById(this.userId())
      .pipe(finalize(() => this.loadingUser.set(false)))
      .subscribe({
        next: (dto: ApplicationUserDto) => this.user.set(dto),
        error: (err: unknown) => {
          console.error(err);
          // on laisse la page fonctionner même si le user n'arrive pas
        }
      });
  }

  /* ====================== CLAIMS ====================== */
  private loadUserClaims(): void {
    const id = this.userId();
    this.loadingClaims.set(true);
    this.errorClaims.set('');
    this.infoClaims.set('');

    this.authz.manageUserClaims(id)
      .pipe(finalize(() => this.loadingClaims.set(false)))
      .subscribe({
        next: (res: ManageUserClaimsResult) => {
          // res.userClaims attendu typiquement: { type:string, value:boolean }[]
          const arr = (res as any)?.userClaims as ClaimItem[] | undefined;
          this.claims.set(Array.isArray(arr) ? arr : []);
        },
        error: (err: unknown) => {
          console.error(err);
          this.errorClaims.set((err as any)?.error?.message || 'Failed to load user claims.');
        }
      });
  }

  readonly filteredClaims = computed<ClaimItem[]>(() => {
    const q = this.search().trim().toLowerCase();
    const arr = this.claims();
    if (!q) return arr;
    return arr.filter((c) => c.type.toLowerCase().includes(q));
  });

  iconFor(type: string): string {
    const prefix = type.includes('.') ? type.split('.')[0] : type;
    return CLAIM_ICONS[prefix] || 'fa-key';
  }

  isOn(item: ClaimItem): boolean {
    return !!item.value;
  }

  onToggle(item: ClaimItem, ev: Event): void {
    const checked = (ev.target as HTMLInputElement | null)?.checked ?? false;
    const next = this.claims().map((c) => (c.type === item.type ? { ...c, value: checked } : c));
    this.claims.set(next);
  }

  selectAllClaims(): void {
    this.claims.set(this.claims().map((c) => ({ ...c, value: true })));
  }

  clearAllClaims(): void {
    this.claims.set(this.claims().map((c) => ({ ...c, value: false })));
  }

  saveClaims(): void {
    const payload: UpdateUserClaimsRequest = {
      userId: this.userId(),
      userClaims: this.claims()
    };
    this.savingClaims.set(true);
    this.errorClaims.set('');
    this.infoClaims.set('');
    this.authz.updateUserClaims(payload)
      .pipe(finalize(() => this.savingClaims.set(false)))
      .subscribe({
        next: (msg: unknown) =>
          this.infoClaims.set(typeof msg === 'string' ? msg : 'User claims saved.'),
        error: (err: unknown) =>
          this.errorClaims.set((err as any)?.error?.message || 'Failed to update user claims.')
      });
  }

  /* ====================== ROLES ====================== */
  private loadUserRoles(): void {
    const id = this.userId();
    this.loadingRoles.set(true);
    this.errorRoles.set('');
    this.infoRoles.set('');

    this.authz.manageUserRoles(id)
      .pipe(finalize(() => this.loadingRoles.set(false)))
      .subscribe({
        next: (res: ManageUserRolesResult) => {
          const loose = res as ManageUserRolesResultLoose;
          const all = extractAllRoles(loose);
          const assigned = extractAssignedRoles(loose);

          this.availableRoles.set(all);
          this.selectedRoles.set(new Set(assigned));
        },
        error: (err: unknown) => {
          console.error(err);
          this.errorRoles.set((err as any)?.error?.message || 'Failed to load user roles.');
        }
      });
  }

  toggleRole(roleName: string, ev: Event): void {
    const checked = (ev.target as HTMLInputElement | null)?.checked ?? false;
    const set = new Set(this.selectedRoles());
    if (checked) set.add(roleName);
    else set.delete(roleName);
    this.selectedRoles.set(set);
  }

  roleSelected(roleName: string): boolean {
    return this.selectedRoles().has(roleName);
  }

  /** Sauvegarde “souple” : envoie `roles` (ou dé-commente la clé qui correspond à ton API) */
  saveRoles(): void {
    const picked = Array.from(this.selectedRoles());
    const body: any = {
      userId: this.userId(),
      roles: picked
      // Si ton backend attend un autre nom :
      // roleNames: picked,
      // roleCodes: picked,
      // roleIds: picked,
    };

    this.savingRoles.set(true);
    this.errorRoles.set('');
    this.infoRoles.set('');
    this.authz.updateUserRoles(body)
      .pipe(finalize(() => this.savingRoles.set(false)))
      .subscribe({
        next: (msg: unknown) =>
          this.infoRoles.set(typeof msg === 'string' ? msg : 'User roles saved.'),
        error: (err: unknown) =>
          this.errorRoles.set((err as any)?.error?.message || 'Failed to update user roles.')
      });
  }

  /* ====================== Navigation ====================== */
  goBack(): void {
  this.router.navigate(['/user', this.userId()]);
}
}
