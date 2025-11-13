import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';

import { ProcessService } from '../../../core/service/process.service';
import { ProcessVM } from '../../../core/model/classes/process.model';
import { NavModalComponent } from '../../../shared/nav-modal/nav-modal.component'; // adjust path

import {
  Status, STATUS_LABEL, STATUS_OPTIONS,
  ProcessType, PROCESS_TYPE_LABEL, PROCESS_TYPE_OPTIONS,
  TimeUnit, TIME_UNIT_LABEL, TIME_UNIT_OPTIONS,
  Currency, CURRENCY_LABEL, CURRENCY_OPTIONS
} from '../../../core/enum';

type SortKey =
  | 'code' | 'name' | 'status' | 'processType'
  | 'timeUnit' | 'currency' | 'materialCount'
  | 'createdAt' | 'createdBy' | 'updatedAt' | 'updatedBy';

type Opt = { value: string; label: string };

@Component({
  standalone: true,
  selector: 'app-processes-list',
  imports: [CommonModule, FormsModule, RouterModule, NavModalComponent],
  templateUrl: './processes-list.component.html',
  styleUrls: ['./processes-list.component.scss']
})
export class ProcessesListComponent {
  private router = inject(Router);
  private api = inject(ProcessService);

  // State
  loading = false;
  error = '';

  all: ProcessVM[] = [];
  filtered: ProcessVM[] = [];
  paged: ProcessVM[] = [];

  // Search + filters
  q = '';
  status = '';
  type = '';
  timeUnit = '';
  currency = '';

  statusOptions: Opt[] = [
    { value: '', label: 'All statuses' },
    ...STATUS_OPTIONS.map(v => ({ value: String(v), label: STATUS_LABEL[v] ?? String(v) }))
  ];
  typeOptions: Opt[] = [
    { value: '', label: 'All types' },
    ...PROCESS_TYPE_OPTIONS.map(v => ({ value: String(v), label: PROCESS_TYPE_LABEL[v] ?? String(v) }))
  ];
  timeUnitOptions: Opt[] = [
    { value: '', label: 'All time units' },
    ...TIME_UNIT_OPTIONS.map(v => ({ value: String(v), label: TIME_UNIT_LABEL[v] ?? String(v) }))
  ];
  currencyOptions: Opt[] = [
    { value: '', label: 'All currencies' },
    ...CURRENCY_OPTIONS.map(v => ({ value: String(v), label: CURRENCY_LABEL[v] ?? String(v) }))
  ];

  // Sorting
  sortKey: SortKey = 'createdAt';
  sortDir: 'asc' | 'desc' = 'desc';
  sortOptions: { value: SortKey; label: string }[] = [
    { value: 'name', label: 'Name' },
    { value: 'code', label: 'Code' },
    { value: 'status', label: 'Status' },
    { value: 'processType', label: 'Type' },
    { value: 'timeUnit', label: 'Time unit' },
    { value: 'currency', label: 'Currency' },
    { value: 'materialCount', label: 'Materials' },
    { value: 'createdAt', label: 'Created at' },
    { value: 'createdBy', label: 'Created by' },
    { value: 'updatedAt', label: 'Updated at' },
    { value: 'updatedBy', label: 'Updated by' },
  ];

  // Pagination
  page = 1;
  pageSize = 10;
  pages: number[] = [];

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
        this.error = e?.message || 'Failed to load processes.';
        this.loading = false;
      }
    });
  }

  /* ---------- FRONT-ONLY TOTALS ---------- */
  private nz(v: number | null | undefined): number { return typeof v === 'number' ? v : 0; }

  totalTime(p: ProcessVM): number {
    return this.nz(p.setupTime) + this.nz(p.laborTime) + this.nz(p.stdCycleTime);
  }
  totalCost(p: ProcessVM): number {
    return this.nz(p.setupCost) + this.nz(p.laborCost) + this.nz(p.cycleCost);
  }

  /* ---------- Filters + sorting ---------- */
  onFilterChange() { this.page = 1; this.applyFilters(); }
  clearFilters() {
    this.q = this.status = this.type = this.timeUnit = this.currency = '';
    this.onFilterChange();
  }
  toggleSortDir() { this.sortDir = this.sortDir === 'asc' ? 'desc' : 'asc'; this.applyFilters(); }
  onSortKeyChange() { this.applyFilters(); }

  private applyFilters() {
    const q = this.q.trim().toLowerCase();
    const st = this.status as unknown as Status | '';
    const tp = this.type as unknown as ProcessType | '';
    const tu = this.timeUnit as unknown as TimeUnit | '';
    const cur = this.currency as unknown as Currency | '';

    this.filtered = this.all.filter(p => {
      const timesAll = String(this.totalTime(p));
      const costsAll = String(this.totalCost(p));

      const matchesQ =
        !q ||
        [
          p.code,
          p.name,
          p.description ?? '',
          p.statusLabel,
          p.processTypeLabel,
          p.timeUnitLabel,
          p.currencyLabel,
          timesAll,
          costsAll
        ].some(s => (s ?? '').toLowerCase().includes(q));

      const matchesStatus = !st || String(p.status) === String(st);
      const matchesType = !tp || String(p.processType) === String(tp);
      const matchesTimeUnit = !tu || String(p.timeUnit) === String(tu);
      const matchesCurrency = !cur || String(p.currency) === String(cur);

      return matchesQ && matchesStatus && matchesType && matchesTimeUnit && matchesCurrency;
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

  private getSortable(p: ProcessVM, key: SortKey) {
    switch (key) {
      case 'code': return p.code;
      case 'name': return p.name;
      case 'status': return p.statusLabel;
      case 'processType': return p.processTypeLabel;
      case 'timeUnit': return p.timeUnitLabel;
      case 'currency': return p.currencyLabel;
      case 'materialCount': return p.materialCount ?? 0;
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
  goCreate() { this.router.navigate(['/process/create']); }
  openDetails(p: ProcessVM) { this.router.navigate(['/process', p.id]); }

  // trackBy
  trackById(_: number, p: ProcessVM) { return p.id; }

  // parent component.ts
showNav = false;
onNavClosed() { /* optional: analytics, focus restore, etc. */ }

}
