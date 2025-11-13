import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { finalize } from 'rxjs/operators';

import { AuthorizationService, ManageUserRolesResult, UpdateUserRolesRequest } from '../../../core/service/authorization.service';
import { ApplicationUserService, ApplicationUserDto } from '../../../core/service/application-user.service';

type UserRoleItem = { id: number; name: string; description?: string | null; createdAt?: string | null; hasRole: boolean };

// === AJOUT: Constantes pour les images ===
const API_HOST = 'https://localhost:7286';
const UPLOADS_BASE = `${API_HOST}/uploads`;

@Component({
  standalone: true,
  selector: 'app-user-roles',
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './user-roles.component.html',
  styleUrls: ['./user-roles.component.scss']
})
export class UserRolesComponent implements OnInit {
  /* ===== DI ===== */
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private authz = inject(AuthorizationService);
  private usersApi = inject(ApplicationUserService);

  /* ===== Route / user ===== */
  userId = signal<number>(0);
  user = signal<ApplicationUserDto | null>(null);

  /* ===== UI state ===== */
  loadingUser = signal<boolean>(true);
  loadingRoles = signal<boolean>(false);
  saving = signal<boolean>(false);
  errorUser = signal<string>('');
  errorRoles = signal<string>('');
  infoMsg = signal<string>('');

  /* ===== Data ===== */
  search = signal<string>('');
  roles = signal<UserRoleItem[]>([]);

  // === AJOUT: Méthode pour l'URL de l'avatar ===
  avatarUrl(): string | null {
    const fileName = this.user()?.profileImageFileName?.trim();
    return fileName ? `${UPLOADS_BASE}/${encodeURIComponent(fileName)}` : null;
  }

  // === AJOUT: Gestion des erreurs d'image ===
  onImgError(ev: Event): void {
    const img = ev.target as HTMLImageElement | null;
    if (img) {
      img.style.display = 'none';
    }
  }

  ngOnInit(): void {
    const uid = Number(this.route.snapshot.paramMap.get('id') || 0);
    this.userId.set(uid);
    this.fetchUser(uid);
    this.loadUserRoles(uid);
  }

  /* ===== API: user details (joli header) ===== */
  private fetchUser(id: number): void {
    this.loadingUser.set(true);
    this.errorUser.set('');
    this.usersApi.getById(id)
      .pipe(finalize(() => this.loadingUser.set(false)))
      .subscribe({
        next: u => this.user.set(u),
        error: err => this.errorUser.set(err?.error?.message || 'Failed to load user.')
      });
  }

  /* ===== API: roles pour ce user ===== */
  private loadUserRoles(id: number): void {
    this.loadingRoles.set(true);
    this.errorRoles.set('');
    this.infoMsg.set('');
    this.authz.manageUserRoles(id)
      .pipe(finalize(() => this.loadingRoles.set(false)))
      .subscribe({
        next: (res: ManageUserRolesResult) => {
          // res.userRoles: [{ id, name, description?, createdAt?, hasRole }]
          this.roles.set((res?.userRoles ?? []).map(r => ({
            id: r.id, name: r.name, description: r.description, createdAt: r.createdAt, hasRole: r.hasRole
          })));
          // hydrate header si user() absent
          if (this.user() == null && (res?.fullName || res?.email || res?.userName)) {
            this.user.set({
              id: res.userId,
              fullName: res.fullName ?? '',
              email: res.email ?? '',
              userName: res.userName ?? '',
              profileImageFileName: res.profileImageFileName ?? null
            } as ApplicationUserDto);
          }
        },
        error: err => this.errorRoles.set(err?.error?.message || 'Failed to load user roles.')
      });
  }

  /* ===== Recherche ===== */
  readonly filteredRoles = computed<UserRoleItem[]>(() => {
    const q = this.search().trim().toLowerCase();
    const arr = this.roles();
    if (!q) return arr;
    return arr.filter(r =>
      r.name.toLowerCase().includes(q) ||
      (r.description ?? '').toLowerCase().includes(q)
    );
  });

  /* ===== Toggle ===== */
  onToggle(item: UserRoleItem, ev: Event): void {
    const checked = (ev.target as HTMLInputElement | null)?.checked ?? false;
    this.roles.set(this.roles().map(r => r.id === item.id ? { ...r, hasRole: checked } : r));
  }

  selectAll(): void {
    this.roles.set(this.roles().map(r => ({ ...r, hasRole: true })));
  }
  clearAll(): void {
    this.roles.set(this.roles().map(r => ({ ...r, hasRole: false })));
  }

  /* ===== Save ===== */
  save(): void {
    const payload: UpdateUserRolesRequest = {
      userId: this.userId(),
      userRoles: this.roles().map(r => ({ id: r.id, name: r.name, hasRole: r.hasRole }))
    };
    this.saving.set(true);
    this.errorRoles.set('');
    this.infoMsg.set('');
    this.authz.updateUserRoles(payload)
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: msg => this.infoMsg.set(typeof msg === 'string' ? msg : 'Saved.'),
        error: err => this.errorRoles.set(err?.error?.message || 'Failed to update user roles.')
      });
  }

  /* ===== Navigation ===== */
goBack(): void {
  this.router.navigate(['/user', this.userId()]);
}

  // Helpers UI
  initials(u: ApplicationUserDto): string {
    const s = (u.fullName || u.userName || u.email || '').trim();
    if (!s) return 'U';
    const parts = s.split(/\s+/).filter(Boolean);
    const a = parts[0]?.[0] || '';
    const b = (parts.length > 1 ? parts[1][0] : (u.userName || u.email || '')) || '';
    return (a + b).toUpperCase();
  }

  genderLabel(u: ApplicationUserDto): string {
    if (u.isMale === true) return 'Male';
    if (u.isMale === false) return 'Female';
    return '—';
  }

  age(u: ApplicationUserDto): number | null {
    if (!u.dateOfBirth) return null;
    const d = new Date(u.dateOfBirth);
    if (isNaN(d.getTime())) return null;
    const now = new Date();
    let a = now.getFullYear() - d.getFullYear();
    const m = now.getMonth() - d.getMonth();
    if (m < 0 || (m === 0 && now.getDate() < d.getDate())) a--;
    return a;
  }

  roleNames(u: ApplicationUserDto): string {
    const roles = u?.roles ?? [];
    return roles.map(r => r?.name ?? '').filter(Boolean).join(', ');
  }
}