import { Component, inject } from '@angular/core';
import { CommonModule }   from '@angular/common';
import { FormsModule }    from '@angular/forms';
import { RouterModule, Router } from '@angular/router';

import { BomHeaderService } from '../../../core/service/bom-header.service';
import { MaterialService }  from '../../../core/service/material.service';          // ⟵ ADD

import { BomHeaderVM } from '../../../core/model/classes/bom-header.model';
import { STATUS_LABEL, UOM_LABEL, BOM_VARIANT_LABEL } from '../../../core/enum';

import { NavModalComponent } from '../../../shared/nav-modal/nav-modal.component';


type Opt = { value: string; label: string };
type SortKey =
  | 'bomNumber' | 'materialName' | 'status' | 'unit'
  | 'baseQty'   | 'variant'      | 'validFrom' | 'createdAt';

@Component({
  selector: 'app-bom-headers-list',
  imports: [CommonModule, FormsModule, RouterModule , NavModalComponent],
  templateUrl: './bom-headers-list.component.html',
  styleUrls: ['./bom-headers-list.component.scss']
})
export class BomHeadersListComponent {
  private api  = inject(BomHeaderService);
  private mats = inject(MaterialService);                                        // ⟵ ADD
  private router = inject(Router);

  // Data
  all: BomHeaderVM[] = [];
  filtered: BomHeaderVM[] = [];
  paged: BomHeaderVM[] = [];

  // State
  loading = false;
  error = '';

  // Filters
  q = '';
  status = '';
  variant = '';
  uom = '';
  material = '';                                                                  // ⟵ ADD

  // Options
  statusOptions: Opt[] = [
    { value: '',         label: 'All statuses' },
    { value: 'Active',   label: STATUS_LABEL['Active']   ?? 'Active' },
    { value: 'Inactive', label: STATUS_LABEL['Inactive'] ?? 'Inactive' },
  ];
  variantOptions: Opt[] = [
    { value: '',            label: 'All variants' },
    { value: 'Principal',   label: BOM_VARIANT_LABEL['Principal']   ?? 'Principal' },
    { value: 'Alternative', label: BOM_VARIANT_LABEL['Alternative'] ?? 'Alternative' },
  ];
  uomOptions: Opt[] = [{ value: '', label: 'All UoM' },
    ...Object.entries(UOM_LABEL).map(([v, l]) => ({ value: v, label: l }))];

  materialOptions: Opt[] = [                                                      // ⟵ ADD
    { value: '', label: 'All materials' }
  ];

  // Sort
  sortKey: SortKey = 'createdAt';
  sortDir: 'asc' | 'desc' = 'desc';
  sortOptions: { value: SortKey; label: string }[] = [
    { value: 'bomNumber',   label: 'BOM Number' },
    { value: 'materialName',label: 'Material' },
    { value: 'status',      label: 'Status' },
    { value: 'unit',        label: 'UoM' },
    { value: 'baseQty',     label: 'Base Qty' },
    { value: 'variant',     label: 'Variant' },
    { value: 'validFrom',   label: 'Valid from' },
    { value: 'createdAt',   label: 'Created at' },
  ];

  // Pagination
  page = 1;
  pageSize = 12;
  pages: number[] = [];

   showNav = false;
  onNavClosed() {}

  get total(): number { return this.filtered.length; }
  get totalPages(): number { return Math.max(1, Math.ceil(this.total / this.pageSize)); }
  get rangeStart(): number { return this.total ? (this.page - 1) * this.pageSize + 1 : 0; }
  get rangeEnd(): number   { return Math.min(this.page * this.pageSize, this.total); }

  ngOnInit() {
    this.load();
    this.loadMaterialFilterOptions();                                             // ⟵ ADD
  }

  load() {
    this.loading = true; this.error = '';
    this.api.getAll().subscribe({
      next: list => {
        this.all = list ?? [];
        this.applyFilters();
        this.loading = false;
      },
      error: err => { this.error = err?.message ?? 'Failed to load BOM headers.'; this.loading = false; }
    });
  }

  // ⟵ NEW: fetch Active + (SemiFinished|FinishedProduct) material names for the dropdown
  private loadMaterialFilterOptions() {
    this.mats.getAll().subscribe({
      next: mats => {
        const names = Array.from(new Set(
          (mats ?? [])
            .filter(m =>
              (m.status === 'Active') &&
              (m.type === 'SemiFinished' || m.type === 'FinishedProduct' || m.type === 'Scrap')
            )
            .map(m => m.name)
            .filter(Boolean) as string[]
        )).sort((a,b) => a.localeCompare(b));

        this.materialOptions = [{ value: '', label: 'All materials' }, ...names.map(n => ({ value: n, label: n }))];
      },
      error: _ => { /* silencieux: le reste de la liste continue de marcher */ }
    });
  }

  // Events
  onFilterChange() { this.page = 1; this.applyFilters(); }
  clearFilters() { this.q = this.status = this.variant = this.uom = this.material = ''; this.onFilterChange(); } // ⟵ ADD material
  onSortKeyChange() { this.applyFilters(); }
  toggleSortDir() { this.sortDir = this.sortDir === 'asc' ? 'desc' : 'asc'; this.applyFilters(); }

  // Pipeline
  private applyFilters() {
    const q = this.q.trim().toLowerCase();

    this.filtered = this.all.filter(b => {
      const matchesQ = !q || [b.bomNumber, b.materialName, b.description]
        .filter(Boolean).some(v => String(v).toLowerCase().includes(q));
      const matchesStatus  = !this.status   || b.status === this.status;
      const matchesVariant = !this.variant  || b.variant === this.variant;
      const matchesUom     = !this.uom      || b.unit === this.uom;
      const matchesMat     = !this.material || b.materialName === this.material;  // ⟵ ADD
      return matchesQ && matchesStatus && matchesVariant && matchesUom && matchesMat;
    });

    this.applySort();
    this.goTo(1);
  }

  private applySort() {
    const key = this.sortKey;
    const dir = this.sortDir === 'asc' ? 1 : -1;
    const val = (x: any) => {
      const v = (x?.[key] ?? '') as any;
      if (v == null) return '';
      if (v instanceof Date) return v.getTime();
      if (!isNaN(Date.parse(v))) return Date.parse(v);
      if (typeof v === 'number') return v;
      return String(v).toLowerCase();
    };
    this.filtered = [...this.filtered].sort((a, b) => (val(a) > val(b) ? 1 : val(a) < val(b) ? -1 : 0) * dir);
  }

  // Paging
  goTo(p: number) {
    this.page = Math.min(Math.max(1, p), this.totalPages);
    const start = (this.page - 1) * this.pageSize;
    const end   = start + this.pageSize;
    this.paged = this.filtered.slice(start, end);
    this.computeVisiblePages();
  }
  next() { this.goTo(this.page + 1); }
  prev() { this.goTo(this.page - 1); }
  private computeVisiblePages() {
    const windowSize = 6;
    let start = Math.max(1, this.page - 2);
    let end   = Math.min(this.totalPages, start + windowSize - 1);
    start = Math.max(1, end - windowSize + 1);
    this.pages = Array.from({ length: end - start + 1 }, (_, i) => start + i);
  }

  // Navigation
  goCreate() { this.router.navigate(['bom-headers/create']); }

  // Labels / helpers
  statusLabel(b: BomHeaderVM)  { return STATUS_LABEL[b.status] ?? b.status; }
  uomLabel(b: BomHeaderVM)     { return UOM_LABEL[b.unit] ?? b.unit; }
  variantLabel(b: BomHeaderVM) { return BOM_VARIANT_LABEL[b.variant] ?? b.variant; }

  trackById(_: number, b: BomHeaderVM) { return b.id; }
}
