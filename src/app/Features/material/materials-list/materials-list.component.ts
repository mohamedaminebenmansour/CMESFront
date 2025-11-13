import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule, Router } from '@angular/router';

import { MaterialService } from '../../../core/service/material.service';
import { MaterialVM } from '../../../core/model/classes/material.model';
import { STATUS_LABEL, MATERIAL_TYPE_LABEL, UOM_LABEL } from '../../../core/enum';

// ⚠️ importe le composant de navigation (même que tes autres listes)
import { NavModalComponent } from '../../../shared/nav-modal/nav-modal.component';

type Opt = { value: string; label: string };
type SortKey =
  | 'name' | 'processCode' | 'status' | 'uom'
  | 'sector' | 'procurement' | 'manufacturer' | 'createdAt';

@Component({
  selector: 'app-materials-list',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, NavModalComponent],
  templateUrl: './materials-list.component.html',
  styleUrls: ['./materials-list.component.scss']
})
export class MaterialsListComponent {
  private api = inject(MaterialService);
  private router = inject(Router);

  // Nav modal
  showNav = false;
  onNavClosed() {}

  // Données
  all: MaterialVM[] = [];
  filtered: MaterialVM[] = [];
  paged: MaterialVM[] = [];

  // Etats
  loading = false;
  error = '';

  // Recherche & Filtres
  q = '';
  status = '';
  type = '';
  sector = '';
  procurement = '';
  uom = '';

  // Options filtres
  statusOptions: Opt[] = [
    { value: '', label: 'All statuses' },
    { value: 'Active', label: STATUS_LABEL['Active'] ?? 'Active' },
    { value: 'Inactive', label: STATUS_LABEL['Inactive'] ?? 'Inactive' },
  ];
  typeOptions: Opt[] = [{ value: '', label: 'All types' },
    ...Object.entries(MATERIAL_TYPE_LABEL).map(([v, l]) => ({ value: v, label: l }))];
  uomOptions: Opt[] = [{ value: '', label: 'All UoM' },
    ...Object.entries(UOM_LABEL).map(([v, l]) => ({ value: v, label: l }))];
  sectorOptions: Opt[] = [{ value: '', label: 'All sectors' }];
  procurementOptions: Opt[] = [{ value: '', label: 'All procurements' }];

  // Tri
  sortKey: SortKey = 'createdAt';
  sortDir: 'asc' | 'desc' = 'desc';
  sortOptions: { value: SortKey; label: string }[] = [
    { value: 'name',         label: 'Name' },
    { value: 'processCode',  label: 'Process code' },
    { value: 'status',       label: 'Status' },
    { value: 'uom',          label: 'UoM' },
    { value: 'sector',       label: 'Sector' },
    { value: 'procurement',  label: 'Procurement' },
    { value: 'manufacturer', label: 'Manufacturer' },
    { value: 'createdAt',    label: 'Created at' },
  ];

  // Pagination
  page = 1;
  pageSize = 12;
  pages: number[] = [];

  get total()      { return this.filtered.length; }
  get totalPages() { return Math.max(1, Math.ceil(this.total / this.pageSize)); }
  get rangeStart() { return this.total ? (this.page - 1) * this.pageSize + 1 : 0; }
  get rangeEnd()   { return Math.min(this.page * this.pageSize, this.total); }

  ngOnInit() { this.load(); }

  load() {
    this.loading = true; this.error = '';
    this.api.getAll().subscribe({
      next: list => {
        this.all = list ?? [];
        this.buildDynamicOptions();
        this.applyFilters();
        this.loading = false;
      },
      error: err => { this.error = err?.message ?? 'Erreur lors du chargement.'; this.loading = false; }
    });
  }

  // Options dynamiques secteur / approvisionnement
  private buildDynamicOptions() {
    const sectors = Array.from(new Set(this.all.map(x => x.sector).filter(Boolean))).sort();
    const procs   = Array.from(new Set(this.all.map(x => x.procurement).filter(Boolean))).sort();
    this.sectorOptions      = [{ value: '', label: 'All sectors' }, ...sectors.map(s => ({ value: s!, label: s! }))];
    this.procurementOptions = [{ value: '', label: 'All procurements' }, ...procs.map(p => ({ value: p!, label: p! }))];
  }

  /** Evénements UI */
  onFilterChange() { this.page = 1; this.applyFilters(); }
  clearFilters() {
    this.q = this.status = this.type = this.sector = this.procurement = this.uom = '';
    this.onFilterChange();
  }
  onSortKeyChange() { this.applyFilters(); }
  toggleSortDir() { this.sortDir = this.sortDir === 'asc' ? 'desc' : 'asc'; this.applyFilters(); }

  /** Pipeline : filtrer -> trier -> paginer */
  private applyFilters() {
    const q = this.q.trim().toLowerCase();
    this.filtered = this.all.filter(m => {
      const matchesQ = !q || [m.name, m.processCode, m.manufacturer, m.sector, m.procurement]
        .filter(Boolean).some(v => String(v).toLowerCase().includes(q));
      const matchesStatus = !this.status || m.status === this.status;
      const matchesType   = !this.type   || m.type   === this.type;
      const matchesSector = !this.sector || m.sector === this.sector;
      const matchesProc   = !this.procurement || m.procurement === this.procurement;
      const matchesUom    = !this.uom    || m.uom    === this.uom;
      return matchesQ && matchesStatus && matchesType && matchesSector && matchesProc && matchesUom;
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

  /** Pagination */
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

  goCreate() {
    this.router.navigate(['material/create']);
  }

  // Helpers labels
  statusLabel(m: MaterialVM) { return STATUS_LABEL[m.status] ?? m.status; }
  typeLabel(m: MaterialVM)   { return MATERIAL_TYPE_LABEL[m.type] ?? m.type; }
  uomLabel(m: MaterialVM)    { return UOM_LABEL[m.uom] ?? m.uom; }
  trackById(_: number, m: MaterialVM) { return m.id; }
}
