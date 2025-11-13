import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';

import { finalize } from 'rxjs/operators';
import { AuthorizationService } from '../../../core/service/authorization.service';
import { RoleVM } from '../../../core/model/classes/role.model';
import { ApplicationUserDto } from '../../../core/model/interfaces/application-user.dto';

type ClaimItem = { type: string; value: boolean };

// (facultatif) mapping d’icônes par préfixe pour l’esthétique
const CLAIM_ICONS: Record<string, string> = {
  Material: 'fa-boxes-stacked',
  Bom: 'fa-diagram-project',
  Routing: 'fa-route',
  ProductionOrder: 'fa-clipboard-list',
  ControlModel: 'fa-sliders'
};

@Component({
  standalone: true,
  selector: 'app-role-claims',
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './role-claims.component.html',
  styleUrls: ['./role-claims.component.scss'],
})
export class RoleClaimsComponent implements OnInit {
  /* ===== DI ===== */
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private authz = inject(AuthorizationService);

  /* ===== Route / rôle ===== */
  roleId = signal<number>(0);
  role = signal<RoleVM | null>(null);

  /* ===== États UI ===== */
  loadingRole = signal<boolean>(true);
  loadingClaims = signal<boolean>(false);
  saving = signal<boolean>(false);
  errorRole = signal<string>('');
  errorClaims = signal<string>('');
  infoMsg = signal<string>('');

  /* ===== Données ===== */
  search = signal<string>('');
  claims = signal<ClaimItem[]>([]);      // claims à plat venant de l’API

  ngOnInit(): void {
    // lire l'ID depuis l'URL
    const rid = Number(this.route.snapshot.paramMap.get('id') || 0);
    this.roleId.set(rid);

    // charger role + claims
    this.fetchRole();
    this.loadClaims();
  }

  /* ===== API : charger rôle ===== */
  private fetchRole(): void {
    const id = this.roleId();
    this.loadingRole.set(true);
    this.errorRole.set('');
    this.authz.getRoleById(id)
      .pipe(finalize(() => this.loadingRole.set(false)))
      .subscribe({
        next: vm => this.role.set(vm),
        error: err => this.errorRole.set(err?.error?.message || 'Failed to load role.')
      });
  }

  /* ===== API : charger claims ===== */
  private loadClaims(): void {
    const id = this.roleId();
    this.loadingClaims.set(true);
    this.errorClaims.set('');
    this.infoMsg.set('');

    this.authz.manageRoleClaims(id)
      .pipe(finalize(() => this.loadingClaims.set(false)))
      .subscribe({
        next: res => {
          // res.roleClaims attendu: { type:string; value:boolean }[]
          const arr = (res?.roleClaims ?? []) as ClaimItem[];
          this.claims.set(arr);
          // si besoin, hydrater nom/code si route directe
          if (this.role() == null && (res?.roleName || res?.code)) {
            const current = this.role() ?? ({} as RoleVM);
            this.role.set({
              ...current,
              name: current.name ?? res?.roleName ?? '',
              displayName: current.displayName ?? res?.roleName ?? '',
              code: current['code'] ?? res?.code ?? ''
            } as RoleVM);
          }
        },
        error: err => this.errorClaims.set(err?.error?.message || 'Failed to load role claims.')
      });
  }

  /* ====== Recherche (client-side) ====== */
  readonly filteredClaims = computed<ClaimItem[]>(() => {
    const q = this.search().trim().toLowerCase();
    const arr = this.claims();
    if (!q) return arr;
    return arr.filter(c => c.type.toLowerCase().includes(q));
  });

  /* ====== Helpers UI ====== */
  iconFor(type: string): string {
    const prefix = type.includes('.') ? type.split('.')[0] : type;
    return CLAIM_ICONS[prefix] || 'fa-key';
  }

  isOn(item: ClaimItem): boolean {
    return !!item.value;
  }

  /* ====== Toggle (sans ngModel) ====== */
  onToggle(item: ClaimItem, ev: Event): void {
    const checked = (ev.target as HTMLInputElement | null)?.checked ?? false;
    const next = this.claims().map(c => c.type === item.type ? ({ ...c, value: checked }) : c);
    this.claims.set(next);
  }

  selectAll(): void {
    this.claims.set(this.claims().map(c => ({ ...c, value: true })));
  }
  clearAll(): void {
    this.claims.set(this.claims().map(c => ({ ...c, value: false })));
  }

  /* ====== Save ====== */
  save(): void {
    const payload = {
      roleId: this.roleId(),
      roleClaims: this.claims()
    };
    this.saving.set(true);
    this.errorClaims.set('');
    this.infoMsg.set('');
    this.authz.updateRoleClaims(payload)
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: (msg) => {
          this.infoMsg.set(typeof msg === 'string' ? msg : 'Saved.');
        },
        error: (err) => {
          this.errorClaims.set(err?.error?.message || 'Failed to update role claims.');
        }
      });
  }

  /* ====== Navigation ====== */
  goBack(): void {
    const id = this.roleId();
    // route détail rôle: /role/:id   (ou /roles/:id selon ton routing)
    this.router.navigate(['/role', id]);
  }
}
