import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule, Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { map } from 'rxjs/operators';
import { Observable } from 'rxjs';

import { NavModalComponent } from '../../../shared/nav-modal/nav-modal.component';


import {
  WORK_CENTER_CATEGORY_LABEL, WORK_CENTER_CATEGORY_OPTIONS,
  WORK_CENTER_TIME_CATEGORY_LABEL, WORK_CENTER_TIME_CATEGORY_OPTIONS,
  WORK_CENTER_FUNCTIONALITY_LABEL, WORK_CENTER_FUNCTIONALITY_OPTIONS,
  TIME_UNIT_LABEL, TIME_UNIT_OPTIONS,
  CURRENCY_LABEL, CURRENCY_OPTIONS,
  STATUS_LABEL, STATUS_OPTIONS,
} from '../../../core/enum';

/* ---------- helpers ---------- */
const LABELS = {
  CAT:   WORK_CENTER_CATEGORY_LABEL as Record<string, string>,
  TC:    WORK_CENTER_TIME_CATEGORY_LABEL as Record<string, string>,
  TU:    TIME_UNIT_LABEL as Record<string, string>,
  CUR:   CURRENCY_LABEL as Record<string, string>,
  ST:    STATUS_LABEL as Record<string, string>,
  FUNC:  WORK_CENTER_FUNCTIONALITY_LABEL as Record<string, string>,
};

const lab = (map: Record<string, string>, key: string | null | undefined) =>
  key ? (map[key] ?? key) : '—';

/* ---------- DTO minimal (list) ---------- */
export interface WorkCenterListDto {
  id: number;
  name: string;
  description?: string | null;
  plantCode: string; // ✅ correction ici
  category: string;
  timeCategory: string;
  timeUnit: string;

  setupTime: number;
  machineTime: number;
  laborTime: number;

  machineCost: number;
  setupCost: number;
  laborCost: number;

  currency: string;
  status: string;
  functionality?: string | null;

  createdDate: string;
  createdBy: string;
  lastModifiedDate: string;
  lastModifiedBy: string;

  workCenterCapacityCount: number;
  routingOperationCount: number;
}

/* ---------- VM simplifié pour l'affichage ---------- */
export class WorkCenterItemVM {
  constructor(public readonly d: WorkCenterListDto) {}

  get id() { return this.d.id; }
  get name() { return this.d.name; }
  get description() { return this.d.description ?? null; }

  get plantCode() { return this.d.plantCode; } // ✅ correction
  get category() { return this.d.category; }
  get timeCategory() { return this.d.timeCategory; }
  get timeUnit() { return this.d.timeUnit; }

  get setupTime() { return this.d.setupTime ?? 0; }
  get machineTime() { return this.d.machineTime ?? 0; }
  get laborTime() { return this.d.laborTime ?? 0; }

  get machineCost() { return this.d.machineCost ?? 0; }
  get setupCost() { return this.d.setupCost ?? 0; }
  get laborCost() { return this.d.laborCost ?? 0; }

  get currency() { return this.d.currency; }
  get status() { return this.d.status; }
  get functionality() { return this.d.functionality ?? null; }

  get createdAt(): Date { return new Date(this.d.createdDate); }
  get createdBy() { return this.d.createdBy; }
  get updatedAt(): Date { return new Date(this.d.lastModifiedDate); }
  get updatedBy() { return this.d.lastModifiedBy; }

  get workCenterCapacityCount() { return this.d.workCenterCapacityCount ?? 0; }
  get routingOperationCount() { return this.d.routingOperationCount ?? 0; }

  get unitShort(): string {
    const tu = (this.timeUnit ?? '').toString();
    if (tu === 'Seconds') return 's';
    if (tu === 'Minutes') return 'min';
    if (tu === 'Hours')   return 'h';
    return tu;
  }
}

/* ---------- API ROOT ---------- */
const HOST = 'https://localhost:7286';
const ROOT = 'CMESManagement';
const WC = `${HOST}/${ROOT}/WorkCenter`;

/* ---------- unified response ---------- */
type ApiResponse<T> =
  | { succeeded: boolean; data: T; message?: string; errors?: any }
  | T;

const unwrap = <T>(res: ApiResponse<T>): T =>
  (res && typeof res === 'object' && 'data' in (res as any))
    ? (res as any).data as T
    : (res as T);

type Opt = { value: string; label: string };
type SortKey =
  | 'name' | 'plantCode' | 'category' | 'timeCategory' | 'functionality'
  | 'timeUnit' | 'setupTime' | 'machineTime' | 'laborTime'
  | 'machineCost' | 'setupCost' | 'laborCost'
  | 'currency' | 'status'
  | 'createdAt';

@Component({
  selector: 'app-work-centers-list',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, NavModalComponent],
  templateUrl: './work-centers-list.component.html',
  styleUrls: ['./work-centers-list.component.scss'],
})
export class WorkCentersListComponent {
  private http = inject(HttpClient);
  private router = inject(Router);

  all: WorkCenterItemVM[] = [];
  filtered: WorkCenterItemVM[] = [];
  paged: WorkCenterItemVM[] = [];

  loading = false;
  error = '';

  // Filters
  q = '';
  plantCode = ''; // ✅ remplace "plant"
  category = '';
  timeCategory = '';
  functionality = '';
  timeUnit = '';
  currency = '';
  status = '';

  // Options dynamiques pour les plants
  plantOptions: Opt[] = [{ value: '', label: 'All plants' }];

  categoryOptions: Opt[] = [{ value: '', label: 'All categories' },
    ...WORK_CENTER_CATEGORY_OPTIONS.map(v => ({ value: v, label: LABELS.CAT[v] ?? v }))];

  timeCategoryOptions: Opt[] = [{ value: '', label: 'All time categories' },
    ...WORK_CENTER_TIME_CATEGORY_OPTIONS.map(v => ({ value: v, label: LABELS.TC[v] ?? v }))];

  functionalityOptions: Opt[] = [{ value: '', label: 'All functionalities' },
    ...WORK_CENTER_FUNCTIONALITY_OPTIONS.map(v => ({ value: v, label: LABELS.FUNC[v] ?? v }))];

  timeUnitOptions: Opt[] = [{ value: '', label: 'All time units' },
    ...TIME_UNIT_OPTIONS.map(v => ({ value: v, label: LABELS.TU[v] ?? v }))];

  currencyOptions: Opt[] = [{ value: '', label: 'All currencies' },
    ...CURRENCY_OPTIONS.map(v => ({ value: v, label: LABELS.CUR[v] ?? v }))];

  statusOptions: Opt[] = [{ value: '', label: 'All status' },
    ...STATUS_OPTIONS.map(v => ({ value: v, label: LABELS.ST[v] ?? v }))];

  // Sort
  sortKey: SortKey = 'createdAt';
  sortDir: 'asc' | 'desc' = 'desc';
  sortOptions = [
    { value: 'name', label: 'Name' },
    { value: 'plantCode', label: 'Plant' },
    { value: 'category', label: 'Category' },
    { value: 'timeCategory', label: 'Time category' },
    { value: 'functionality', label: 'Functionality' },
    { value: 'timeUnit', label: 'Time unit' },
    { value: 'setupTime', label: 'Setup time' },
    { value: 'machineTime', label: 'Machine time' },
    { value: 'laborTime', label: 'Labor time' },
    { value: 'machineCost', label: 'Machine cost' },
    { value: 'setupCost', label: 'Setup cost' },
    { value: 'laborCost', label: 'Labor cost' },
    { value: 'currency', label: 'Currency' },
    { value: 'status', label: 'Status' },
    { value: 'createdAt', label: 'Created at' },
    { value: 'createdBy', label: 'Created by' },
    { value: 'updatedAt', label: 'Updated at' },
    { value: 'updatedBy', label: 'Updated by' },
  ];

  // Pagination
  page = 1;
  pageSize = 10;
  pages: number[] = [];

  // Nav modal
  showNav = false;
  onNavClosed() { /* optional: analytics, focus restore, etc. */ }

  get total() { return this.filtered.length; }
  get totalPages() { return Math.max(1, Math.ceil(this.total / this.pageSize)); }
  get rangeStart() { return this.total ? (this.page - 1) * this.pageSize + 1 : 0; }
  get rangeEnd() { return Math.min(this.page * this.pageSize, this.total); }

  ngOnInit() {
    this.load();
    this.loadPlants(); // ✅ pour remplir le filtre plant
  }

  /** API: WorkCenter list */
  list(): Observable<WorkCenterListDto[]> {
    return this.http.get<ApiResponse<WorkCenterListDto[]>>(`${WC}/List`).pipe(map(unwrap));
  }

  /** API: liste des Plant codes */
  loadPlants() {
    const url = `${HOST}/${ROOT}/Plant/Codes`;
    this.http.get<ApiResponse<string[]>>(url).pipe(map(unwrap)).subscribe({
      next: (codes) => {
        this.plantOptions = [
          { value: '', label: 'All plants' },
          ...codes.map((c) => ({ value: c, label: c })),
        ];
      },
      error: () => (this.plantOptions = [{ value: '', label: 'All plants' }]),
    });
  }

  load() {
    this.loading = true;
    this.list().subscribe({
      next: (dtos) => {
        this.all = (dtos ?? []).map((d) => new WorkCenterItemVM(d));
        this.applyFilters();
        this.loading = false;
      },
      error: (err) => {
        this.error = err?.message ?? 'Failed to load Work Centers.';
        this.loading = false;
      },
    });
  }

  // Filters + Sorting
  onFilterChange() { this.page = 1; this.applyFilters(); }
  clearFilters() {
    this.q = this.plantCode = this.category = this.timeCategory =
    this.functionality = this.timeUnit = this.currency = this.status = '';
    this.onFilterChange();
  }
  toggleSortDir() { this.sortDir = this.sortDir === 'asc' ? 'desc' : 'asc'; this.applyFilters(); }

  private applyFilters() {
    const q = this.q.trim().toLowerCase();

    this.filtered = this.all.filter(w => {
      const matchesQ = !q || [w.name, w.description].some(v => (v ?? '').toLowerCase().includes(q));
      const matchesPlant = !this.plantCode || w.plantCode === this.plantCode;
      const matchesCat   = !this.category || w.category === this.category;
      const matchesTC    = !this.timeCategory || w.timeCategory === this.timeCategory;
      const matchesFunc  = !this.functionality || (w.functionality ?? '') === this.functionality;
      const matchesTU    = !this.timeUnit || w.timeUnit === this.timeUnit;
      const matchesCur   = !this.currency || w.currency === this.currency;
      const matchesStat  = !this.status || w.status === this.status;
      return matchesQ && matchesPlant && matchesCat && matchesTC && matchesFunc && matchesTU && matchesCur && matchesStat;
    });

    this.applySort();
    this.goTo(1);
  }

  private applySort() {
    const key = this.sortKey;
    const dir = this.sortDir === 'asc' ? 1 : -1;

    this.filtered = [...this.filtered].sort((a, b) => {
      const va = (a as any)[key] ?? (a.d as any)[key];
      const vb = (b as any)[key] ?? (b.d as any)[key];
      const aa = va instanceof Date ? va.getTime() : (typeof va === 'number' ? va : ('' + va).toLowerCase());
      const bb = vb instanceof Date ? vb.getTime() : (typeof vb === 'number' ? vb : ('' + vb).toLowerCase());
      return (aa > bb ? 1 : aa < bb ? -1 : 0) * dir;
    });
  }

  // Pagination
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
  onSortKeyChange(): void {
  this.applyFilters();
}


  // Navigation
  goCreate() { this.router.navigate(['work-centers/create']); }

  // Labels
  plantLabel(w: WorkCenterItemVM) { return w.plantCode ?? '—'; }
  categoryLabel(w: WorkCenterItemVM) { return lab(LABELS.CAT, w.category); }
  timeCategoryLabel(w: WorkCenterItemVM) { return lab(LABELS.TC, w.timeCategory); }
  timeUnitLabel(w: WorkCenterItemVM) { return lab(LABELS.TU, w.timeUnit); }
  currencyLabel(w: WorkCenterItemVM) { return lab(LABELS.CUR, w.currency); }
  statusLabel(w: WorkCenterItemVM) { return lab(LABELS.ST, w.status); }
  functionalityLabel(w: WorkCenterItemVM) { return lab(LABELS.FUNC, w.functionality ?? undefined); }

  trackById(_: number, w: WorkCenterItemVM) { return w.id; }
}


