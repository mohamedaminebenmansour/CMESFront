// src/app/Features/Plant/plants-list/plants-list.component.ts
import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule, Router } from '@angular/router';

import { PlantService } from '../../../core/service/plant.service';
import { PlantVM } from '../../../core/model/classes/plant.model';
import { NavModalComponent } from '../../../shared/nav-modal/nav-modal.component';

import {
  Currency, CURRENCY_LABEL, CURRENCY_OPTIONS,
  TimeZoneId, TIME_ZONE_ID_LABEL, TIME_ZONE_ID_OPTIONS
} from '../../../core/enum';

type SortKey =
  | 'code' | 'name'
  | 'address' | 'city' | 'country'
  | 'timeZoneId' | 'currency'
  | 'workCenterCount'
  | 'createdAt' | 'createdBy' | 'updatedAt' | 'updatedBy';

type Opt = { value: string; label: string };

@Component({
  standalone: true,
  selector: 'app-plants-list',
  imports: [CommonModule, FormsModule, RouterModule, NavModalComponent],
  templateUrl: './plants-list.component.html',
  styleUrls: ['./plants-list.component.scss'],
})
export class PlantsListComponent {
  private router = inject(Router);
  private api = inject(PlantService);

  // State
  loading = false;
  error = '';

  all: PlantVM[] = [];
  filtered: PlantVM[] = [];
  paged: PlantVM[] = [];

  // Search + filters
  q = '';
  currency = '';
  timeZoneId = '';

  currencyOptions: Opt[] = [
    { value: '', label: 'All currencies' },
    ...CURRENCY_OPTIONS.map(c => ({ value: String(c), label: CURRENCY_LABEL[c] ?? String(c) }))
  ];

  timeZoneOptions: Opt[] = [
    { value: '', label: 'All time zones' },
    ...TIME_ZONE_ID_OPTIONS.map(tz => ({ value: String(tz), label: TIME_ZONE_ID_LABEL[tz] ?? String(tz) }))
  ];

  // Sorting
  sortKey: SortKey = 'createdAt';
  sortDir: 'asc' | 'desc' = 'desc';
  sortOptions: { value: SortKey; label: string }[] = [
    { value: 'name', label: 'Name' },
    { value: 'code', label: 'Code' },
    { value: 'address', label: 'Address' },
    { value: 'city', label: 'City' },
    { value: 'country', label: 'Country' },
    { value: 'timeZoneId', label: 'Time zone' },
    { value: 'currency', label: 'Currency' },
    { value: 'workCenterCount', label: 'Work centers' },
    { value: 'createdAt', label: 'Created at' },
    { value: 'createdBy', label: 'Created by' },
    { value: 'updatedAt', label: 'Updated at' },
    { value: 'updatedBy', label: 'Updated by' },
  ];

  // Pagination
  page = 1;
  pageSize = 10;
  pages: number[] = [];

   // navmodal
  showNav = false;
  onNavClosed() {}

  get total() { return this.filtered.length; }
  get totalPages() { return Math.max(1, Math.ceil(this.total / this.pageSize)); }
  get rangeStart() { return this.total ? (this.page - 1) * this.pageSize + 1 : 0; }
  get rangeEnd() { return Math.min(this.page * this.pageSize, this.total); }

  ngOnInit() { this.load(); }

  /* ---------- API ---------- */
  load() {
    this.loading = true;
    this.error = '';
    this.api.getAll().subscribe({
      next: vms => {
        this.all = vms ?? [];
        this.applyFilters();
        this.loading = false;
      },
      error: (e) => {
        this.error = e?.message || 'Failed to load plants.';
        this.loading = false;
      }
    });
  }

  /* ---------- Filters + sorting ---------- */
  onFilterChange() { this.page = 1; this.applyFilters(); }
  clearFilters() {
    this.q = this.currency = this.timeZoneId = '';
    this.onFilterChange();
  }
  toggleSortDir() { this.sortDir = this.sortDir === 'asc' ? 'desc' : 'asc'; this.applyFilters(); }
  onSortKeyChange() { this.applyFilters(); }

  private applyFilters() {
    const q = this.q.trim().toLowerCase();
    const currency = this.currency as unknown as Currency | '';
    const tzId = this.timeZoneId as unknown as TimeZoneId | '';

    this.filtered = this.all.filter(p => {
      const matchesQ =
        !q ||
        [
          p.code,
          p.name,
          p.addressLabel,
          p.cityLabel,
          p.countryLabel,
          p.timeZoneIdLabel,
          p.currencyLabel
        ].some(s => (s ?? '').toLowerCase().includes(q));

      const matchesCur = !currency || String(p.currency) === String(currency);
      const matchesTz = !tzId || String(p.timeZoneId) === String(tzId);

      return matchesQ && matchesCur && matchesTz;
    });

    this.applySort();
    this.goTo(1);
  }

  private applySort() {
    const key = this.sortKey;
    const dir = this.sortDir === 'asc' ? 1 : -1;

    this.filtered = [...this.filtered].sort((a, b) => {
      const va = this.getSortable(a, key);
      const vb = this.getSortable(b, key);
      const aa = va instanceof Date ? va.getTime() : (typeof va === 'number' ? va : ('' + va).toLowerCase());
      const bb = vb instanceof Date ? vb.getTime() : (typeof vb === 'number' ? vb : ('' + vb).toLowerCase());
      return (aa > bb ? 1 : aa < bb ? -1 : 0) * dir;
    });
  }

  private getSortable(p: PlantVM, key: SortKey) {
    switch (key) {
      case 'code': return p.code;
      case 'name': return p.name;
      case 'address': return p.addressLabel;
      case 'city': return p.cityLabel;
      case 'country': return p.countryLabel;
      case 'timeZoneId': return p.timeZoneIdLabel;
      case 'currency': return p.currencyLabel;
      case 'workCenterCount': return p.workCenterCount ?? 0;
      case 'createdAt': return p.createdAt;
      case 'createdBy': return p.createdBy;
      case 'updatedAt': return p.updatedAt;
      case 'updatedBy': return p.updatedBy;
      default: return '';
    }
  }

  /* ---------- Pagination ---------- */
  goTo(p: number) {
    this.page = Math.min(Math.max(1, p), this.totalPages);
    const start = (this.page - 1) * this.pageSize;
    const end = start + this.pageSize;
    this.paged = this.filtered.slice(start, end);
    this.computeVisiblePages();
  }
  next() { this.goTo(this.page + 1); }
  prev() { this.goTo(this.page - 1); }
  private computeVisiblePages() {
    const windowSize = 7;
    let start = Math.max(1, this.page - 3);
    let end = Math.min(this.totalPages, start + windowSize - 1);
    start = Math.max(1, end - windowSize + 1);
    this.pages = Array.from({ length: end - start + 1 }, (_, i) => start + i);
  }

  /* ---------- Nav ---------- */
  goCreate() { this.router.navigate(['/plants/create']); }
  openDetails(p: PlantVM) { this.router.navigate(['/plants', p.id]); }

  /* ---------- Labels helpers (si besoin dans le TS) ---------- */
  currencyLabelOf(cur: Currency) { return CURRENCY_LABEL[cur] ?? String(cur); }
  tzLabelOf(tz: TimeZoneId) { return TIME_ZONE_ID_LABEL[tz] ?? String(tz); }

  // trackBy
  trackById(_: number, p: PlantVM) { return p.id; }
}
