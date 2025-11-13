import { Component, computed, effect, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';

import { finalize } from 'rxjs/operators';
import { AuthorizationService } from '../../../core/service/authorization.service';
import { RoleVM } from '../../../core/model/classes/role.model';
import { ApplicationUserDto } from '../../../core/model/interfaces/application-user.dto';


/* Garde la même base que UserDetails pour les avatars */
const API_HOST = 'https://localhost:7286';
const UPLOADS_BASE = `${API_HOST}/uploads`;

@Component({
  standalone: true,
  selector: 'app-role-details',
  imports: [CommonModule, RouterModule],
  templateUrl: './role-details.component.html',
  styleUrls: ['./role-details.component.scss'],
})
export class RoleDetailsComponent {
  /* DI */
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private api = inject(AuthorizationService);

  /* State */
  loading = signal(true);
  deleting = signal(false);
  error = signal('');
  deleteError = signal('');
  confirmOpen = signal(false);

  id = signal<number>(0);
  role = signal<RoleVM | null>(null);

  /* Liste users + UI state */
  q = signal<string>('');           // filtre texte
  sortKey = signal<'name'|'email'|'userName'>('name');
  sortAsc = signal<boolean>(true);

  // Citation d’inspiration (optionnel pour le look & feel)
  readonly passionQuote =
    'Great roles shape teams; clear rules protect them. Design the role; let people shine inside it.';

  constructor() {
    this.id.set(Number(this.route.snapshot.paramMap.get('id')));
    this.fetch();

    // Optionnel: effet pour re-fetch si l’ID change via la barre d’adresse
    effect(() => {
      void this.id();
    });
  }

  /* ====== Data ====== */
  fetch(): void {
    this.loading.set(true);
    this.error.set('');
    const rid = this.id();
    this.api.getRoleById(rid)
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (vm) => this.role.set(vm),
        error: (err) => this.error.set(err?.error?.message || 'Failed to load role.'),
      });
  }

  /** Delete flow */
  askDelete(): void { this.deleteError.set(''); this.confirmOpen.set(true); }
  cancelDelete(): void { this.confirmOpen.set(false); this.deleteError.set(''); }

  confirmDelete(): void {
    const r = this.role();
    if (!r) return;
    this.deleting.set(true);
    this.deleteError.set('');
    this.api.deleteRole(r.id)
      .pipe(finalize(() => this.deleting.set(false)))
      .subscribe({
        next: () => this.router.navigate(['/roles']),
        error: (err) => this.deleteError.set(err?.error?.message || 'Deletion failed. Please try again.'),
      });
  }

  /* ====== UI helpers ====== */
  colorStyle() {
    const hex = (this.role()?.colorHex || '').trim();
    return hex ? { borderColor: hex, color: hex } : {};
  }

  get statusChip(): string { return this.role()?.isActive ? 'Active' : 'Inactive'; }
  get protectChip(): string { return this.role()?.isSystem ? 'System' : 'Custom'; }

  goBack(): void { this.router.navigate(['/roles']); }
goEdit(): void { this.router.navigate(['/edit-role', this.id()]);}
  /* ====== Users table helpers ====== */
  avatarUrl(u: ApplicationUserDto): string | null {
    const f = u.profileImageFileName?.trim();
    return f ? `${UPLOADS_BASE}/${encodeURIComponent(f)}` : null;
  }
  initials(u: ApplicationUserDto): string {
    const name = u.fullName || u.userName || '';
    const parts = name.trim().split(/\s+/).slice(0, 2);
    return parts.map(p => p[0]?.toUpperCase() || '').join('');
  }
  onImgError(ev: Event): void {
    const img = ev.target as HTMLImageElement | null;
    if (img) img.style.display = 'none';
  }

  /* filtre + tri client-side (users) */
  readonly filteredUsers = computed(() => {
    const r = this.role();
    const term = this.q().trim().toLowerCase();
    if (!r) return [] as ApplicationUserDto[];
    let arr = (r.users ?? []).slice();

    if (term) {
      arr = arr.filter(u =>
        (u.fullName?.toLowerCase().includes(term)) ||
        (u.userName?.toLowerCase().includes(term)) ||
        (u.email?.toLowerCase().includes(term))
      );
    }

    const key = this.sortKey();
    const mul = this.sortAsc() ? 1 : -1;
    arr.sort((a, b) => {
      const av =
        key === 'name'     ? (a.fullName || a.userName || '') :
        key === 'email'    ? (a.email || '') :
                             (a.userName || a.fullName || '');
      const bv =
        key === 'name'     ? (b.fullName || b.userName || '') :
        key === 'email'    ? (b.email || '') :
                             (b.userName || b.fullName || '');
      return av.localeCompare(bv) * mul;
    });

    return arr;
  });

  setSort(k: 'name'|'email'|'userName') {
    if (this.sortKey() === k) this.sortAsc.set(!this.sortAsc());
    else { this.sortKey.set(k); this.sortAsc.set(true); }
  }


  // role-details.component.ts (même classe)
goRoleClaims(): void {
  this.router.navigate(['/role', this.id(), 'claims']);
}


}
