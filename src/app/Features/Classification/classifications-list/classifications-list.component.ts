import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { forkJoin, of, Observable } from 'rxjs';
import { catchError, retry, timeout } from 'rxjs/operators';

import { NavModalComponent } from '../../../shared/nav-modal/nav-modal.component';

import { ClassificationService } from '../../../core/service/classification.service';
import { ClassificationVM } from '../../../core/model/classes/classification.model';
import {
  ClassType, CLASS_TYPE_LABEL,
  ProcurementType, PROCUREMENT_LABEL,
  ClassificationCategory, CLASSIFICATION_CATEGORY_LABEL,
  PriorityLevel, PRIORITY_LEVEL_LABEL
} from '../../../core/enum';

type SortKey =
  | 'code' | 'description' | 'classType' | 'classTypeSapCode'
  | 'procurementType' | 'category' | 'priority'
  | 'validityStartDate' | 'validityEndDate'
  | 'materialCount' | 'characteristicCount'
  | 'createdAt' | 'createdBy' | 'updatedAt' | 'updatedBy';

type Opt = { value: string; label: string };

function isString(v: unknown): v is string { return typeof v === 'string' && v.length > 0; }
function safe<T>(obs: Observable<T>, fallback: T): Observable<T> {
  return obs.pipe(timeout(8000), retry(1), catchError(() => of(fallback)));
}

@Component({
  standalone: true,
  selector: 'app-classifications-list',
  imports: [CommonModule, FormsModule, RouterModule, NavModalComponent],
  templateUrl: './classifications-list.component.html',
  styleUrls: ['./classifications-list.component.scss']
})
export class ClassificationsListComponent {
  /* DI */
  private router = inject(Router);
  private api = inject(ClassificationService);

  /* State */
  loading = false;
  error = '';

  all: ClassificationVM[] = [];
  filtered: ClassificationVM[] = [];
  paged: ClassificationVM[] = [];

  // search + filters
  q = '';
  classType = '';
  procurementType = '';
  category = '';
  priority = '';

  // options
  classTypeOptions: Opt[] = Object.keys(CLASS_TYPE_LABEL).map(k => ({ value: k, label: (CLASS_TYPE_LABEL as any)[k] }));
  procurementOptions: Opt[] = Object.keys(PROCUREMENT_LABEL).map(k => ({ value: k, label: (PROCUREMENT_LABEL as any)[k] }));
  categoryOptions: Opt[] = Object.keys(CLASSIFICATION_CATEGORY_LABEL).map(k => ({ value: k, label: (CLASSIFICATION_CATEGORY_LABEL as any)[k] }));
  priorityOptions: Opt[] = Object.keys(PRIORITY_LEVEL_LABEL).map(k => ({ value: k, label: (PRIORITY_LEVEL_LABEL as any)[k] }));

  // sorting
  sortKey: SortKey = 'createdAt';
  sortDir: 'asc' | 'desc' = 'desc';
  sortOptions: { value: SortKey; label: string }[] = [
    { value: 'code',                label: 'Code' },
    { value: 'description',         label: 'Description' },
    { value: 'classType',           label: 'Class type' },
    { value: 'classTypeSapCode',    label: 'SAP type' },
    { value: 'procurementType',     label: 'Procurement' },
    { value: 'category',            label: 'Category' },
    { value: 'priority',            label: 'Priority' },
    { value: 'materialCount',       label: 'Materials count' },
    { value: 'characteristicCount', label: 'Characteristics count' },
    { value: 'validityStartDate',   label: 'Validity start' },
    { value: 'validityEndDate',     label: 'Validity end' },
    { value: 'createdAt',           label: 'Created at' },
    { value: 'createdBy',           label: 'Created by' },
    { value: 'updatedAt',           label: 'Updated at' },
    { value: 'updatedBy',           label: 'Updated by' },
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
      list: safe<ClassificationVM[]>(this.api.list(), [])
    }).subscribe({
      next: ({ list }) => {
        this.all = Array.isArray(list) ? list : [];
        this.applyFilters();
        this.loading = false;
      },
      error: () => {
        this.error = 'Failed to load classifications.';
        this.loading = false;
      }
    });
  }

  /* API */
  load() {
    this.loading = true;
    safe<ClassificationVM[]>(this.api.list(), []).subscribe(list => {
      this.all = list ?? [];
      this.applyFilters();
      this.loading = false;
    });
  }

  /* navigation */
  openDetails(x: ClassificationVM) { this.router.navigate(['/classification', x.id]); }
  goCreate() { this.router.navigate(['/classification/create']); }

  /* filters + sorting */
  onFilterChange() { this.page = 1; this.applyFilters(); }
  clearFilters() {
    this.q = '';
    this.classType = '';
    this.procurementType = '';
    this.category = '';
    this.priority = '';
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
          c.code, c.description, c.classTypeLabel, c.classTypeSapCode,
          c.procurementTypeLabel, c.categoryLabel, c.priorityLabel
        ].some(s => (s ?? '').toString().toLowerCase().includes(q));

      const byType        = !this.classType        || String(c.classType) === this.classType;
      const byProcurement = !this.procurementType  || String(c.procurementType) === this.procurementType;
      const byCategory    = !this.category         || String(c.category) === this.category;
      const byPriority    = !this.priority         || String(c.priority) === this.priority;

      return matchesQ && byType && byProcurement && byCategory && byPriority;
    });

    this.applySort();
    this.goTo(1);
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

  private getSortable(x: ClassificationVM, key: SortKey): string | number | Date {
    switch (key) {
      case 'code': return x.code ?? '';
      case 'description': return x.description ?? '';
      case 'classType': return x.classTypeLabel ?? '';
      case 'classTypeSapCode': return x.classTypeSapCode ?? '';
      case 'procurementType': return x.procurementTypeLabel ?? '';
      case 'category': return x.categoryLabel ?? '';
      case 'priority': return x.priorityLabel ?? '';
      case 'materialCount': return x.materialCount ?? 0;
      case 'characteristicCount': return x.characteristicCount ?? 0;
      case 'validityStartDate': return x.validityStartDate ?? new Date(0);
      case 'validityEndDate': return x.validityEndDate ?? new Date(8640000000000000);
      case 'createdAt': return x.createdAt ?? new Date(0);
      case 'createdBy': return x.createdBy ?? '';
      case 'updatedAt': return x.updatedAt ?? new Date(0);
      case 'updatedBy': return x.updatedBy ?? '';
      default: return '';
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
  activityChipClass(c: ClassificationVM) {
    return {
      'chip--ok': c.isActive,
      'chip--warn': !c.isActive
    };
  }

  /* trackBy */
  trackById(_: number, x: ClassificationVM) { return x.id; }
}
