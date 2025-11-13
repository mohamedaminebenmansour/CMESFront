// src/app/features/application_user/users/users.component.ts
import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { Observable, of } from 'rxjs';
import { catchError, finalize, map, retry, timeout } from 'rxjs/operators';
import { NavModalComponent } from '../../../shared/nav-modal/nav-modal.component';

import { RoleDto } from '../../../core/model/interfaces/role.dto';
import {
  ApplicationUserService,
  ApplicationUserDto
} from '../../../core/service/application-user.service';

/* ================== Config ================== */
const API_HOST = 'https://localhost:7286';
const UPLOADS_BASE = `${API_HOST}/uploads`;

/* ================== Types ================== */
type UserDto = ApplicationUserDto & {
  isMale?: boolean | null;
  employeeCode?: string | null;
  rolesCount?: number | null;
  roles?: RoleDto[] | null;
};

type SortKey =
  | 'fullName' | 'userName' | 'email' | 'country'
  | 'dateOfBirth' | 'createdDate' | 'createdBy'
  | 'lastModifiedDate' | 'lastModifiedBy';

interface PageResult<T> {
  items: T[];
  totalCount: number;
}

/* Helpers */
function safe<T>(obs: Observable<T>, fallback: T): Observable<T> {
  return obs.pipe(timeout(8000), retry(1), catchError(() => of(fallback)));
}

@Component({
  standalone: true,
  selector: 'app-users-list',
  imports: [CommonModule, FormsModule, RouterModule, NavModalComponent],
  templateUrl: './users.component.html',
  styleUrls: ['./users.component.scss']
})
export class UsersListComponent {
  /* DI */
  private router = inject(Router);
  private api = inject(ApplicationUserService);

  /* State */
  loading = false;
  error = '';

  // données complètes (reçues du backend)
  items: UserDto[] = [];

  // filtres/tri
  q = '';
  country = '';
  gender: 'all' | 'male' | 'female' = 'all';

  sortKey: SortKey = 'createdDate';
  sortDir: 'asc' | 'desc' = 'desc';
  sortOptions: { value: SortKey; label: string }[] = [
    { value: 'fullName',         label: 'Name' },
    { value: 'userName',         label: 'Username' },
    { value: 'email',            label: 'Email' },
    { value: 'country',          label: 'Country' },
    { value: 'dateOfBirth',      label: 'Birth date' },
    { value: 'createdDate',      label: 'Created at' },
    { value: 'createdBy',        label: 'Created by' },
    { value: 'lastModifiedDate', label: 'Updated at' },
    { value: 'lastModifiedBy',   label: 'Updated by' },
  ];

  // dérivés (client)
  filtered: UserDto[] = [];
  paged: UserDto[] = [];
  countryOptions: string[] = [];

  // pagination (client)
  page = 1;
  pageSize = 12;
  total = 0;
  totalPages = 1;
  pages: number[] = [];

  showNav = false;
  onNavClosed() {}

  get rangeStart() { return this.total ? (this.page - 1) * this.pageSize + 1 : 0; }
  get rangeEnd()   { return Math.min(this.page * this.pageSize, this.total); }

  /* lifecycle */
  ngOnInit() { this.fetchAll(); }

  /* ================== API (List sans pagination) ================== */
  private fetchAll() {
    this.loading = true;
    this.error = '';

    safe(
      this.api.list().pipe(
        map((rows: ApplicationUserDto[]): PageResult<UserDto> => {
          const items = (rows ?? []).map(u => ({
            ...u,
            // calcule rolesCount si non fourni par le backend
            rolesCount: (u.rolesCount ?? (Array.isArray(u.roles) ? u.roles.length : 0))
          })) as UserDto[];

          return { items, totalCount: items.length };
        }),
        finalize(() => { this.loading = false; })
      ),
      { items: [], totalCount: 0 } as PageResult<UserDto>
    ).subscribe(
      ({ items, totalCount }) => {
        this.items = items ?? [];
        this.total = Number(totalCount) || this.items.length || 0;

        // options pays
        this.countryOptions = Array.from(
          new Set((this.items ?? []).map(x => x.country || '').sort())
        ).filter(x => x !== '');

        // recalcul client
        this.applyFilters();
        this.totalPages = Math.max(1, Math.ceil(this.total / this.pageSize));
        this.goTo(1, false);
      },
      () => { this.error = 'Failed to load users.'; }
    );
  }

  reload() { this.fetchAll(); }

  /* ================== Navigation ================== */
  openDetails(u: UserDto) { this.router.navigate(['/user', u.id]); }
  goCreate() { this.router.navigate(['/user/create']); }

  /* ================== Filtres & Tri (client) ================== */
  onFilterChange() { this.applyFilters(); this.goTo(1, false); }
  clearFilters() { this.q=''; this.country=''; this.gender='all'; this.onFilterChange(); }
  toggleSortDir() { this.sortDir = this.sortDir === 'asc' ? 'desc' : 'asc'; this.applySort(); this.goTo(1, false); }
  onSortKeyChange() { this.applySort(); this.goTo(1, false); }

  private applyFilters() {
    const q = this.q.trim().toLowerCase();
    this.filtered = (this.items ?? []).filter(u => {
      const matchesQ =
        !q ||
        [u.fullName, u.userName, u.email, u.country]
          .map(s => (s ?? '').toString().toLowerCase())
          .some(s => s.includes(q));

      const byCountry = !this.country || (u.country || '') === this.country;

      const byGender =
        this.gender === 'all' ||
        (this.gender === 'male'   && u.isMale === true) ||
        (this.gender === 'female' && u.isMale === false);

      return matchesQ && byCountry && byGender;
    });

    this.total = this.filtered.length;
    this.applySort();
    this.computeVisiblePages();
    this.slicePage();
  }

  private applySort() {
    const key = this.sortKey;
    const mul = this.sortDir === 'asc' ? 1 : -1;

    this.filtered = [...this.filtered].sort((a, b) => {
      const av = this.getVal(a, key);
      const bv = this.getVal(b, key);
      const aa = av instanceof Date ? av.getTime() : (typeof av === 'number' ? av : ('' + (av ?? '')).toLowerCase());
      const bb = bv instanceof Date ? bv.getTime() : (typeof bv === 'number' ? bv : ('' + (bv ?? '')).toLowerCase());
      return (aa > bb ? 1 : aa < bb ? -1 : 0) * mul;
    });
  }

  private getVal(u: UserDto, key: SortKey): string | number | Date {
    switch (key) {
      case 'fullName':         return u.fullName ?? '';
      case 'userName':         return u.userName ?? '';
      case 'email':            return u.email ?? '';
      case 'country':          return u.country ?? '';
      case 'dateOfBirth':      return u.dateOfBirth ? new Date(u.dateOfBirth) : new Date(0);
      case 'createdDate':      return u.createdDate ? new Date(u.createdDate) : new Date(0);
      case 'createdBy':        return u.createdBy ?? '';
      case 'lastModifiedDate': return u.lastModifiedDate ? new Date(u.lastModifiedDate) : new Date(0);
      case 'lastModifiedBy':   return u.lastModifiedBy ?? '';
      default:                 return '';
    }
  }

  /* ================== Pagination (client) ================== */
  goTo(p: number, refetchFromServer = false) {
    // refetchFromServer n'est plus utile (pas de pagination serveur), on garde la signature pour compat
    this.page = Math.min(Math.max(1, p), this.totalPages);
    this.slicePage();
    this.computeVisiblePages();
  }
  next() { this.goTo(this.page + 1); }
  prev() { this.goTo(this.page - 1); }

  private slicePage() {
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

  /* ================== Avatar / Genre ================== */
  getAvatarUrl(u: UserDto): string {
    return u.profileImageFileName ? `${UPLOADS_BASE}/${encodeURIComponent(u.profileImageFileName)}` : '';
  }

  onAvatarError(ev: Event) {
    const img = ev.target as HTMLImageElement;
    if (img) img.src = '';
  }

  genderIcon(u: UserDto): string {
    if (u.isMale === true)  return 'fa-mars';
    if (u.isMale === false) return 'fa-venus';
    return 'fa-user';
  }

  /* trackBy */
  trackById(_: number, u: UserDto) { return u.id; }
}
