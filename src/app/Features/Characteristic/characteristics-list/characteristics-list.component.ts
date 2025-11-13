import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { Observable, forkJoin, of } from 'rxjs';
import { catchError, retry, timeout } from 'rxjs/operators';

import { NavModalComponent } from '../../../shared/nav-modal/nav-modal.component';

import { CharacteristicService } from '../../../core/service/characteristic.service';
import { CharacteristicVM } from '../../../core/model/classes/characteristic.model';
import {
  CharacteristicDataType,
  CHARACTERISTIC_DATA_TYPE_LABEL,
  UnitOfMeasure,
  UOM_LABEL
} from '../../../core/enum';

type SortKey =
  | 'code' | 'description'
  | 'dataType' | 'unit'
  | 'activeFrom' | 'activeTo' | 'isActive'
  | 'createdAt' | 'createdBy' | 'updatedAt' | 'updatedBy';

type Opt = { value: string; label: string };

function isString(v: unknown): v is string { return typeof v === 'string' && v.length > 0; }

function safe<T>(obs: Observable<T>, fallback: T): Observable<T> {
  return obs.pipe(timeout(8000), retry(1), catchError(() => of(fallback)));
}

@Component({
  standalone: true,
  selector: 'app-characteristics-list',
  imports: [CommonModule, FormsModule, RouterModule, NavModalComponent],
  templateUrl: './characteristics-list.component.html',
  styleUrls: ['./characteristics-list.component.scss']
})
export class CharacteristicsListComponent {
  /* DI */
  private router = inject(Router);
  private api = inject(CharacteristicService);

  /* State */
  loading = false;
  error = '';

  all: CharacteristicVM[] = [];
  filtered: CharacteristicVM[] = [];
  paged: CharacteristicVM[] = [];

  // search + filters (sans filtre date)
  q = '';
  dataType = '';
  unit = '';

  // meta counts (par data type) — calculés sur la liste filtrée
  counts: Record<CharacteristicDataType, number> = {
    [CharacteristicDataType.Numeric]: 0,
    [CharacteristicDataType.Text]: 0,
    [CharacteristicDataType.Date]: 0,
    [CharacteristicDataType.Boolean]: 0,
  };

  // options
  dataTypeOptions: Opt[] =
    Object.keys(CHARACTERISTIC_DATA_TYPE_LABEL)
      .map(k => ({ value: k, label: (CHARACTERISTIC_DATA_TYPE_LABEL as any)[k] }));
  unitOptions: Opt[] =
    Object.keys(UOM_LABEL)
      .map(k => ({ value: k, label: (UOM_LABEL as any)[k] }));

  // sorting
  sortKey: SortKey = 'createdAt';
  sortDir: 'asc' | 'desc' = 'desc';
  sortOptions: { value: SortKey; label: string }[] = [
    { value: 'code',        label: 'Code' },
    { value: 'description', label: 'Description' },
    { value: 'dataType',    label: 'Data type' },
    { value: 'unit',        label: 'Unit of measure' },
    { value: 'isActive',    label: 'Activity' },
    { value: 'activeFrom',  label: 'Active from' },
    { value: 'activeTo',    label: 'Active to' },
    { value: 'createdAt',   label: 'Created at' },
    { value: 'createdBy',   label: 'Created by' },
    { value: 'updatedAt',   label: 'Updated at' },
    { value: 'updatedBy',   label: 'Updated by' },
  ];

  // pagination
  page = 1;
  pageSize = 12;
  pages: number[] = [];

  get total()      { return this.filtered.length; }
  get totalPages() { return Math.max(1, Math.ceil(this.total / this.pageSize)); }
  get rangeStart() { return this.total ? (this.page - 1) * this.pageSize + 1 : 0; }
  get rangeEnd()   { return Math.min(this.page * this.pageSize, this.total); }

  // modal
  showNav = false;
  onNavClosed() {}

  /* lifecycle */
  ngOnInit() {
    this.loading = true;
    forkJoin({
      list: safe<CharacteristicVM[]>(this.api.list(), [])
    }).subscribe({
      next: ({ list }) => {
        this.all = Array.isArray(list) ? list : [];
        this.applyFilters();
        this.loading = false;
      },
      error: () => {
        this.error = 'Failed to load characteristics.';
        this.loading = false;
      }
    });
  }

  /* API */
  load() {
    this.loading = true;
    safe<CharacteristicVM[]>(this.api.list(), []).subscribe((list: CharacteristicVM[]) => {
      this.all = list ?? [];
      this.applyFilters();
      this.loading = false;
    });
  }

  /* navigation */
  openDetails(x: CharacteristicVM) { this.router.navigate(['/characteristic', x.id]); }
  goCreate() { this.router.navigate(['/characteristic/create']); }

  /* filters + sorting */
  onFilterChange() { this.page = 1; this.applyFilters(); }
  clearFilters() {
    this.q = '';
    this.dataType = '';
    this.unit = '';
    this.onFilterChange();
  }
  toggleSortDir() { this.sortDir = this.sortDir === 'asc' ? 'desc' : 'asc'; this.applySort(); this.goTo(1); }
  onSortKeyChange() { this.applySort(); this.goTo(1); }

  private applyFilters() {
    const q = this.q.trim().toLowerCase();

    this.filtered = this.all.filter(c => {
      const matchesQ =
        !q ||
        [
          c.code, c.description, c.dataTypeLabel, c.unitLabel,
          c.constraintsSummary, (c as any).fullDescription
        ].some(s => (s ?? '').toString().toLowerCase().includes(q));

      const byType = !this.dataType || String(c.characteristicDataType) === this.dataType;
      const byUnit = !this.unit || String(c.unitOfMeasure) === this.unit;

      return matchesQ && byType && byUnit;
    });

    this.applySort();
    this.goTo(1);
    this.computeCounts(); // ⇦ met à jour les metas après filtrage
  }

  private applySort() {
    const key = this.sortKey;
    const mul = this.sortDir === 'asc' ? 1 : -1;

    this.filtered = [...this.filtered].sort((a, b) => {
      const va = this.getSortable(a, key);
      const vb = this.getSortable(b, key);

      const aa = va instanceof Date ? va.getTime() : (typeof va === 'number' ? va : ('' + va).toLowerCase());
      const bb = vb instanceof Date ? vb.getTime() : (typeof vb === 'number' ? vb : ('' + vb).toLowerCase());

      return (aa > bb ? 1 : aa < bb ? -1 : 0) * mul;
    });
  }

  private getSortable(x: CharacteristicVM, key: SortKey): string | number | Date {
    switch (key) {
      case 'code':        return x.code ?? '';
      case 'description': return x.description ?? '';
      case 'dataType':    return x.dataTypeLabel ?? '';
      case 'unit':        return x.unitLabel ?? '';
      case 'isActive':    return x.isActive ? 1 : 0;
      case 'activeFrom':  return (x as any).activeFrom ?? new Date(0);
      case 'activeTo':    return (x as any).activeTo ?? new Date(8640000000000000);
      case 'createdAt':   return (x as any).createdAt ?? (x as any).createdDate ?? new Date(0);
      case 'createdBy':   return (x as any).createdBy ?? '';
      case 'updatedAt':   return (x as any).updatedAt ?? (x as any).lastModifiedDate ?? new Date(0);
      case 'updatedBy':   return (x as any).updatedBy ?? (x as any).lastModifiedBy ?? '';
      default:            return '';
    }
  }

  /* pager */
  goTo(p: number) {
    this.page = Math.min(Math.max(1, p), this.totalPages);
    const s = (this.page - 1) * this.pageSize;
    const e = s + this.pageSize;
    this.paged = this.filtered.slice(s, e);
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

  /* chips */
  activityChipClass(c: CharacteristicVM) {
    return {
      'chip--ok': c.isActive,
      'chip--warn': !c.isActive
    };
  }

  /* meta counts */
  private computeCounts() {
    // reset
    this.counts[CharacteristicDataType.Numeric] = 0;
    this.counts[CharacteristicDataType.Text] = 0;
    this.counts[CharacteristicDataType.Date] = 0;
    this.counts[CharacteristicDataType.Boolean] = 0;

    for (const c of this.filtered) {
      const dt = c.characteristicDataType as CharacteristicDataType;
      if (this.counts[dt] !== undefined) {
        this.counts[dt]++;
      }
    }
  }

  // ---- helpers to normalize audit fields from different DTO shapes ----
createdAtOf(c: CharacteristicVM): Date | null {
  const anyC = c as any;
  return anyC.createdAt ?? anyC.createdDate ?? null;
}
createdByOf(c: CharacteristicVM): string {
  const anyC = c as any;
  return anyC.createdBy ?? '—';
}
updatedAtOf(c: CharacteristicVM): Date | null {
  const anyC = c as any;
  return anyC.updatedAt ?? anyC.lastModifiedDate ?? null;
}
updatedByOf(c: CharacteristicVM): string {
  const anyC = c as any;
  return anyC.updatedBy ?? anyC.lastModifiedBy ?? '—';
}


  /* util */
  trackById(_: number, x: CharacteristicVM) { return x.id; }
}
