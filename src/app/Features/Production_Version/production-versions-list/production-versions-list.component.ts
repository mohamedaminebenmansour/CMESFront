// src/app/Features/ProductionVersion/production-versions-list/production-versions-list.component.ts
import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { forkJoin, of, Observable } from 'rxjs';
import { catchError, retry, timeout } from 'rxjs/operators';

import { ProductionVersionService } from '../../../core/service/production-version.service';
import { MaterialService } from '../../../core/service/material.service';
import { PlantService } from '../../../core/service/plant.service';
import { BomHeaderService } from '../../../core/service/bom-header.service';
import { RoutingService } from '../../../core/service/routing.service';

import { ProductionVersionVM } from '../../../core/model/classes/production-version.model';
import {
  Usage, USAGE_LABEL, USAGE_OPTIONS,
  RoutingStatus, ROUTING_STATUS_LABEL, ROUTING_STATUS_OPTIONS,
  UnitOfMeasure, UOM_LABEL, UOM_OPTIONS,
  ProcurementType, PROCUREMENT_LABEL, PROCUREMENT_OPTIONS
} from '../../../core/enum';

import { NavModalComponent } from '../../../shared/nav-modal/nav-modal.component';

/* ------------ Types locaux ------------ */
type SortKey =
  | 'code'
  | 'materialName' | 'bomHeaderNumber' | 'routingCode' | 'plantCode'
  | 'status' | 'usage' | 'unit' | 'priority' | 'procurement'
  | 'fromLotSize' | 'toLotSize'
  | 'unitFactorToBom' | 'unitFactorToRouting'
  | 'validFrom' | 'validTo'
  | 'createdAt' | 'createdBy' | 'updatedAt' | 'updatedBy';

type Opt = { value: string; label: string };

type Join = {
  pvs: ProductionVersionVM[];
  materials: string[];
  plants: string[];
  boms: string[];
  routings: string[];
};

/* --- helpers --- */
function isString(v: unknown): v is string { return typeof v === 'string' && v.length > 0; }
function safe<T>(obs: Observable<T>, fallback: T): Observable<T> {
  return obs.pipe(timeout(8000), retry(1), catchError(() => of(fallback)));
}

@Component({
  standalone: true,
  selector: 'app-production-versions-list',
  imports: [CommonModule, FormsModule, RouterModule, NavModalComponent],
  templateUrl: './production-versions-list.component.html',
  styleUrls: ['./production-versions-list.component.scss'],
})
export class ProductionVersionsListComponent {
  /* ------------ DI ------------ */
  private router = inject(Router);
  private api = inject(ProductionVersionService);
  private materialApi = inject(MaterialService);
  private plantApi = inject(PlantService);
  private bomApi = inject(BomHeaderService);
  private routingApi = inject(RoutingService);

  /* ------------ State ------------ */
  loading = false;
  error = '';

  all: ProductionVersionVM[] = [];
  filtered: ProductionVersionVM[] = [];
  paged: ProductionVersionVM[] = [];

  // Search + filters
  q = '';
  status: RoutingStatus | null = null;
  usage:  Usage | null = null;
  unit:   UnitOfMeasure | null = null;
  procurement: ProcurementType | null = null;

  material = '';
  plant = '';
  bom = '';
  routing = '';

  // Options
  statusOptions: RoutingStatus[] = ROUTING_STATUS_OPTIONS as RoutingStatus[];
  usageOptions:  Usage[]         = USAGE_OPTIONS as Usage[];
  unitOptions:   UnitOfMeasure[] = UOM_OPTIONS as UnitOfMeasure[];
  procurementOptions: ProcurementType[] = PROCUREMENT_OPTIONS as ProcurementType[];

  materialOptions: Opt[] = [{ value: '', label: 'All materials' }];
  plantOptions:    Opt[] = [{ value: '', label: 'All plants' }];
  bomOptions:      Opt[] = [{ value: '', label: 'All BOMs' }];
  routingOptions:  Opt[] = [{ value: '', label: 'All routings' }];

  // Sorting
  sortKey: SortKey = 'createdAt';
  sortDir: 'asc' | 'desc' = 'desc';
  sortOptions: { value: SortKey; label: string }[] = [
    { value: 'code', label: 'Code' },
    { value: 'materialName', label: 'Material' },
    { value: 'bomHeaderNumber', label: 'BOM' },
    { value: 'routingCode', label: 'Routing' },
    { value: 'plantCode', label: 'Plant' },
    { value: 'status', label: 'Status' },
    { value: 'usage', label: 'Usage' },
    { value: 'unit', label: 'Unit' },
    { value: 'priority', label: 'Priority' },
    { value: 'procurement', label: 'Procurement' },
    { value: 'fromLotSize', label: 'From lot' },
    { value: 'toLotSize', label: 'To lot' },
    { value: 'unitFactorToBom', label: 'Factor→BOM' },
    { value: 'unitFactorToRouting', label: 'Factor→Routing' },
    { value: 'validFrom', label: 'Valid from' },
    { value: 'validTo', label: 'Valid to' },
    { value: 'createdAt', label: 'Created at' },
    { value: 'createdBy', label: 'Created by' },
    { value: 'updatedAt', label: 'Updated at' },
    { value: 'updatedBy', label: 'Updated by' },
  ];

  // Pagination
  page = 1;
  pageSize = 10;
  pages: number[] = [];

  get total()      { return this.filtered.length; }
  get totalPages() { return Math.max(1, Math.ceil(this.total / this.pageSize)); }
  get rangeStart() { return this.total ? (this.page - 1) * this.pageSize + 1 : 0; }
  get rangeEnd()   { return Math.min(this.page * this.pageSize, this.total); }

  // Nav modal
  showNav = false;
  onNavClosed() {}

  /* ------------ Lifecycle ------------ */
  ngOnInit() {
    this.loading = true;

    const sources = {
      pvs:       safe<ProductionVersionVM[]>(this.api.list(), []),
      materials: safe<string[]>(this.materialApi.getActiveSfgFertScrapNames(), []),
      plants:    safe<string[]>(this.plantApi.getCodes(), []),
      boms:      safe<string[]>(this.bomApi.getNumbers(), []),
      routings:  safe<string[]>(this.routingApi.getCodes(), []),
    } as const; // <- aide l'inférence

    forkJoin(sources).subscribe({
      next: ({ pvs, materials, plants, boms, routings }: Join) => {
        this.all = Array.isArray(pvs) ? pvs : [];

        const mats = (materials.length
          ? materials
          : Array.from(new Set(this.all.map(x => x.materialName))).filter(isString)
        ).sort((a, b) => a.localeCompare(b));

        const plts = (plants.length
          ? plants
          : Array.from(new Set(this.all.map(x => x.plantCode))).filter(isString)
        ).sort((a, b) => a.localeCompare(b));

        const bomNums = (boms.length
          ? boms
          : Array.from(new Set(this.all.map(x => x.bomHeaderNumber))).filter(isString)
        ).sort((a, b) => a.localeCompare(b));

        const routs = (routings.length
          ? routings
          : Array.from(new Set(this.all.map(x => x.routingCode))).filter(isString)
        ).sort((a, b) => a.localeCompare(b));

        this.materialOptions = [{ value: '', label: 'All materials' }, ...mats.map(m => ({ value: m, label: m }))];
        this.plantOptions    = [{ value: '', label: 'All plants' },    ...plts.map(p => ({ value: p, label: p }))];
        this.bomOptions      = [{ value: '', label: 'All BOMs' },      ...bomNums.map(n => ({ value: n, label: n }))];
        this.routingOptions  = [{ value: '', label: 'All routings' },  ...routs.map(c => ({ value: c, label: c }))];

        this.applyFilters();
        this.loading = false;
      },
      error: () => {
        this.error = 'Failed to load data.';
        this.loading = false;
      }
    });
  }

  /* ------------ API ------------ */
  load() {
    this.loading = true;
    safe<ProductionVersionVM[]>(this.api.list(), []).subscribe(vms => {
      this.all = vms ?? [];
      this.applyFilters();
      this.loading = false;
    });
  }

  /* ------------ Navigation ------------ */
  goCreate() { this.router.navigate(['/production-version/create']); }
  openDetails(x: ProductionVersionVM) { this.router.navigate(['/production-version', x.id]); }

  /* ------------ Filters + sorting ------------ */
  onFilterChange() { this.page = 1; this.applyFilters(); }
  clearFilters() {
    this.q=''; this.status=null; this.usage=null; this.unit=null; this.procurement=null;
    this.material=''; this.plant=''; this.bom=''; this.routing='';
    this.onFilterChange();
  }
  toggleSortDir() { this.sortDir = this.sortDir === 'asc' ? 'desc' : 'asc'; this.applySort(); this.goTo(1); }
  onSortKeyChange() { this.applySort(); this.goTo(1); }

  private applyFilters() {
    const q = this.q.trim().toLowerCase();

    this.filtered = this.all.filter(x => {
      const matchesQ =
        !q ||
        [
          x.code, x.materialName, x.bomHeaderNumber, x.routingCode, x.plantCode,
          x.statusLabel, x.usageLabel, x.unitLabel, x.procurementLabel, x.keyLabel
        ].some(s => (s ?? '').toString().toLowerCase().includes(q));

      const matchesStatus   = !this.status      || x.status === this.status;
      const matchesUsage    = !this.usage       || x.usage  === this.usage;
      const matchesUnit     = !this.unit        || x.unit   === this.unit;
      const matchesProc     = !this.procurement || x.procurementTypeOverride === this.procurement;
      const matchesMaterial = !this.material    || x.materialName === this.material;
      const matchesPlant    = !this.plant       || x.plantCode === this.plant;
      const matchesBom      = !this.bom         || x.bomHeaderNumber === this.bom;
      const matchesRouting  = !this.routing     || x.routingCode === this.routing;

      return matchesQ && matchesStatus && matchesUsage && matchesUnit && matchesProc &&
             matchesMaterial && matchesPlant && matchesBom && matchesRouting;
    });

    this.applySort();
    this.goTo(1);
  }

  private applySort() {
    const key = this.sortKey;
    const dirMul = this.sortDir === 'asc' ? 1 : -1;

    this.filtered = [...this.filtered].sort((a, b) => {
      const va = this.getSortable(a, key);
      const vb = this.getSortable(b, key);

      const aa = va instanceof Date ? va.getTime() : (typeof va === 'number' ? va : ('' + va).toLowerCase());
      const bb = vb instanceof Date ? vb.getTime() : (typeof vb === 'number' ? vb : ('' + vb).toLowerCase());

      return (aa > bb ? 1 : aa < bb ? -1 : 0) * dirMul;
    });
  }

  private getSortable(x: ProductionVersionVM, key: SortKey): string | number | Date {
    switch (key) {
      case 'code': return x.code;
      case 'materialName': return x.materialName;
      case 'bomHeaderNumber': return x.bomHeaderNumber;
      case 'routingCode': return x.routingCode;
      case 'plantCode': return x.plantCode;
      case 'status': return x.statusLabel;
      case 'usage': return x.usageLabel;
      case 'unit': return x.unitLabel;
      case 'priority': return x.priority ?? -1;
      case 'procurement': return x.procurementLabel;
      case 'fromLotSize': return x.fromLotSize ?? 0;
      case 'toLotSize': return x.toLotSize ?? 0;
      case 'unitFactorToBom': return x.unitFactorToBom ?? 0;
      case 'unitFactorToRouting': return x.unitFactorToRouting ?? 0;
      case 'validFrom': return x.validFrom;
      case 'validTo': return x.validTo ?? new Date(8640000000000000);
      case 'createdAt': return x.createdAt;
      case 'createdBy': return x.createdBy ?? '';
      case 'updatedAt': return x.updatedAt ?? new Date(0);
      case 'updatedBy': return x.updatedBy ?? '';
      default: return '';
    }
  }

  /* ------------ Pagination ------------ */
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

  /* ------------ Labels helpers ------------ */
  statusLabel(s: RoutingStatus)        { return ROUTING_STATUS_LABEL[s] ?? String(s); }
  usageLabel(u: Usage)                 { return USAGE_LABEL[u] ?? String(u); }
  unitLabel(u: UnitOfMeasure)          { return UOM_LABEL[u] ?? String(u); }
  procurementLabel(p: ProcurementType) { return PROCUREMENT_LABEL[p] ?? String(p); }

  /* ------------ trackBy ------------ */
  trackById(_: number, x: ProductionVersionVM) { return x.id; }
}
