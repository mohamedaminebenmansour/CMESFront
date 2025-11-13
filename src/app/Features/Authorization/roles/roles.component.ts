import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { catchError, finalize, map, retry, timeout } from 'rxjs/operators';
import { Observable, of } from 'rxjs';

import { NavModalComponent } from '../../../shared/nav-modal/nav-modal.component';
import { AuthorizationService } from '../../../core/service/authorization.service';
import { RoleVM } from '../../../core/model/classes/role.model';

type SortKey =
  | 'name' | 'displayName' | 'code' | 'description'
  | 'isSystem' | 'isActive' | 'userCount'
  | 'createdAt' | 'createdBy'
  | 'updatedAt' | 'updatedBy';

function safe<T>(obs: Observable<T>, fallback: T): Observable<T> {
  return obs.pipe(timeout(8000), retry(1), catchError(() => of(fallback)));
}

@Component({
  standalone: true,
  selector: 'app-roles-list',
  imports: [CommonModule, FormsModule, RouterModule, NavModalComponent],
  templateUrl: './roles.component.html',
  styleUrls: ['./roles.component.scss'],
})
export class RolesComponent {
  private router = inject(Router);
  private api = inject(AuthorizationService);

  /* ===== state ===== */
  loading = false;
  error = '';

  items: RoleVM[] = [];
  filtered: RoleVM[] = [];
  paged: RoleVM[] = [];

  /* ===== filters / sort ===== */
  q = '';
  onlyActive: 'all' | 'active' | 'inactive' = 'all';
  systemFlag: 'all' | 'system' | 'custom' = 'all';

  sortKey: SortKey = 'createdAt';
  sortDir: 'asc' | 'desc' = 'desc';
  sortOptions: { value: SortKey; label: string }[] = [
    { value: 'name',         label: 'Name' },
    { value: 'displayName',  label: 'Display' },
    { value: 'code',         label: 'Code' },
    { value: 'description',  label: 'Description' },
    { value: 'isSystem',     label: 'System' },
    { value: 'isActive',     label: 'Active' },
    { value: 'userCount',    label: 'Users count' },
    { value: 'createdAt',    label: 'Created at' },
    { value: 'createdBy',    label: 'Created by' },
    { value: 'updatedAt',    label: 'Updated at' },
    { value: 'updatedBy',    label: 'Updated by' },
  ];

  /* ===== pagination ===== */
  page = 1;
  pageSize = 12;
  total = 0;
  totalPages = 1;
  pages: number[] = [];
  get rangeStart() { return this.total ? (this.page - 1) * this.pageSize + 1 : 0; }
  get rangeEnd()   { return Math.min(this.page * this.pageSize, this.total); }

  /* ===== nav modal ===== */
  showNav = false;
  onNavClosed() {}

  /* lifecycle */
  ngOnInit() { this.fetch(); }

  /* ================= API ================= */
  fetch() {
    this.loading = true;
    this.error = '';

    safe(
      this.api.getRoles().pipe(finalize(() => { this.loading = false; })),
      [] as RoleVM[]
    ).subscribe(
      (roles) => {
        this.items = roles ?? [];
        this.applyFilters();
      },
      () => { this.error = 'Failed to load roles.'; }
    );
  }

  reload() { this.fetch(); }

  /* ============== navigation ============== */
 goCreate() {
  // /role/create
  this.router.navigate(['role', 'create']);
}

openDetails(r: RoleVM) {
  if (!r) return;
  // /role/:id
  this.router.navigate(['role', r.id]);
}

goEdit(r: RoleVM) {
  if (!r) return;
  // /edit-role/:id
  this.router.navigate(['edit-role', r.id]);
}

  delete(r: RoleVM) {
    if (!r?.id) return;
    const ok = window.confirm(`Delete role "${r.displayName || r.name}" (ID ${r.id}) ?`);
    if (!ok) return;

    this.loading = true;
    safe(this.api.deleteRole(r.id), 'Failed')
      .subscribe(
        () => this.fetch(),
        () => { this.error = 'Failed to delete role.'; this.loading = false; }
      );
  }

  /* ============== filters/sort ============== */
  onFilterChange() { this.applyFilters(); this.goTo(1); }
  clearFilters() { this.q=''; this.onlyActive='all'; this.systemFlag='all'; this.onFilterChange(); }
  toggleSortDir() { this.sortDir = this.sortDir === 'asc' ? 'desc' : 'asc'; this.applySort(); this.goTo(1); }
  onSortKeyChange() { this.applySort(); this.goTo(1); }

  private applyFilters() {
    const q = this.q.trim().toLowerCase();
    this.filtered = (this.items ?? []).filter(r => {
      const matchesQ =
        !q ||
        [r.name, r.displayName, r.code, r.description, r.createdBy || '', r.updatedBy || '']
          .map(s => (s ?? '').toString().toLowerCase())
          .some(s => s.includes(q));

      const matchesActive =
        this.onlyActive === 'all' ||
        (this.onlyActive === 'active' && r.isActive) ||
        (this.onlyActive === 'inactive' && !r.isActive);

      const matchesSystem =
        this.systemFlag === 'all' ||
        (this.systemFlag === 'system' && r.isSystem) ||
        (this.systemFlag === 'custom' && !r.isSystem);

      return matchesQ && matchesActive && matchesSystem;
    });

    this.applySort();
    this.computeVisiblePages();
    this.slicePage();
  }

  private applySort() {
    const key = this.sortKey;
    const mul = this.sortDir === 'asc' ? 1 : -1;

    const toComp = (v: unknown): string | number => {
      if (v == null) return '';
      if (v instanceof Date) return v.getTime();
      if (typeof v === 'number') return v;
      if (typeof v === 'boolean') return v ? 1 : 0;
      return String(v).toLowerCase();
    };

    this.filtered = [...this.filtered].sort((a, b) => {
      const av = this.getVal(a, key);
      const bv = this.getVal(b, key);
      const aa = toComp(av);
      const bb = toComp(bv);
      return (aa > bb ? 1 : aa < bb ? -1 : 0) * mul;
    });
  }

  private getVal(r: RoleVM, key: SortKey): string | number | Date | boolean | null {
    switch (key) {
      case 'name':         return r.name ?? '';
      case 'displayName':  return r.displayName ?? '';
      case 'code':         return r.code ?? '';
      case 'description':  return r.description ?? '';
      case 'isSystem':     return r.isSystem;
      case 'isActive':     return r.isActive;
      case 'userCount':    return r.userCount ?? 0;
      case 'createdAt':    return r.createdAt;
      case 'createdBy':    return r.createdBy ?? '';
      case 'updatedAt':    return r.updatedAt;
      case 'updatedBy':    return r.updatedBy ?? '';
      default:             return '';
    }
  }

  /* ============== pagination ============== */
  goTo(p: number) {
    this.page = Math.min(Math.max(1, p), this.totalPages);
    this.slicePage();
    this.computeVisiblePages();
  }
  next() { this.goTo(this.page + 1); }
  prev() { this.goTo(this.page - 1); }

  private slicePage() {
    this.total = this.filtered.length;
    this.totalPages = Math.max(1, Math.ceil(this.total / this.pageSize));
    const s = (this.page - 1) * this.pageSize;
    const e = s + this.pageSize;
    this.paged = this.filtered.slice(s, e);
  }

  private computeVisiblePages() {
    const windowSize = 7;
    let start = Math.max(1, this.page - 3);
    let end = Math.min(this.totalPages, start + windowSize - 1);
    start = Math.max(1, end - windowSize + 1);
    this.pages = Array.from({ length: end - start + 1 }, (_, i) => start + i);
  }

  /* ui */
  chipStyle(r: RoleVM): Record<string, string> {
    const c = (r.colorHex || '').trim();
    return c ? { borderColor: c, color: c } : {};
  }

  trackById(_: number, r: RoleVM) { return r.id; }
}
