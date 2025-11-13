import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { forkJoin, of, Observable } from 'rxjs';
import { catchError, retry, timeout } from 'rxjs/operators';

import { ProductionOrderService } from '../../../core/service/production-order.service';
import { MaterialService } from '../../../core/service/material.service';
import { PlantService } from '../../../core/service/plant.service';
import { ProductionVersionService } from '../../../core/service/production-version.service';
import { ProcessService } from '../../../core/service/process.service';

import { ProductionOrderVM } from '../../../core/model/classes/production-order.model';
import { UnitOfMeasure, UOM_LABEL, UOM_OPTIONS } from '../../../core/enum';
import {
  ProductionOrderStatus,
  PRODUCTION_ORDER_STATUS_OPTIONS,
} from  '../../../core/enum/production-order-status.enum'; 

import { NavModalComponent } from '../../../shared/nav-modal/nav-modal.component';

type SortKey =
  | 'orderNumber' | 'materialName' | 'productionVersionCode' | 'processCode' | 'plantCode'
  | 'status' | 'unit' | 'plannedQuantity' | 'producedQuantity' | 'priority'
  | 'plannedStartDate' | 'plannedEndDate' | 'actualStartDate' | 'actualEndDate'
  | 'createdAt' | 'createdBy' | 'updatedAt' | 'updatedBy'
  | 'scrapAllowancePercent'; // <-- NEW

type Opt = { value: string; label: string };

function isString(v: unknown): v is string { return typeof v === 'string' && v.length > 0; }
function safe<T>(obs: Observable<T>, fallback: T): Observable<T> {
  return obs.pipe(timeout(8000), retry(1), catchError(() => of(fallback)));
}

@Component({
  standalone: true,
  selector: 'app-production-orders-list',
  imports: [CommonModule, FormsModule, RouterModule, NavModalComponent],
  templateUrl: './production-orders-list.component.html',
  styleUrls: ['./production-orders-list.component.scss']
})
export class ProductionOrdersListComponent {
  /* DI */
  private router = inject(Router);
  private api = inject(ProductionOrderService);
  private materialApi = inject(MaterialService);
  private plantApi = inject(PlantService);
  private pvApi = inject(ProductionVersionService);
  private processApi = inject(ProcessService);

  /* State */
  loading = false;
  error = '';

  all: ProductionOrderVM[] = [];
  filtered: ProductionOrderVM[] = [];
  paged: ProductionOrderVM[] = [];

  // search + filters
  q = '';
  unit: UnitOfMeasure | null = null;
  status: ProductionOrderStatus | null = null;
  material = '';
  plant = '';
  pvCode = '';
  process = '';

  // options
  unitOptions: UnitOfMeasure[] = UOM_OPTIONS as UnitOfMeasure[];
  statusOptions: ProductionOrderStatus[] = PRODUCTION_ORDER_STATUS_OPTIONS as ProductionOrderStatus[];
  materialOptions: Opt[] = [{ value: '', label: 'All materials' }];
  plantOptions:    Opt[] = [{ value: '', label: 'All plants' }];
  pvCodeOptions:   Opt[] = [{ value: '', label: 'All PV codes' }];
  processOptions:  Opt[] = [{ value: '', label: 'All processes' }];

  // sorting
  sortKey: SortKey = 'createdAt';
  sortDir: 'asc' | 'desc' = 'desc';
  sortOptions: { value: SortKey; label: string }[] = [
    { value: 'orderNumber', label: 'Order #' },
    { value: 'materialName', label: 'Material' },
    { value: 'productionVersionCode', label: 'PV Code' },
    { value: 'processCode', label: 'Process' },
    { value: 'plantCode', label: 'Plant' },
    { value: 'status', label: 'Status' },
    { value: 'unit', label: 'Unit' },
    { value: 'plannedQuantity', label: 'Planned qty' },
    { value: 'producedQuantity', label: 'Produced qty' },
    { value: 'priority', label: 'Priority' },
    { value: 'plannedStartDate', label: 'Planned start' },
    { value: 'plannedEndDate', label: 'Planned end' },
    { value: 'actualStartDate', label: 'Actual start' },
    { value: 'actualEndDate', label: 'Actual end' },
    { value: 'createdAt', label: 'Created at' },
    { value: 'createdBy', label: 'Created by' },
    { value: 'updatedAt', label: 'Updated at' },
    { value: 'updatedBy', label: 'Updated by' },
    { value: 'scrapAllowancePercent', label: 'Scrap %' }, // <-- NEW
  ];

  // pagination
  page = 1;
  pageSize = 10;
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

    const sources = {
      orders:   safe<ProductionOrderVM[]>(this.api.list(), []),
      mats:     safe<string[]>(this.materialApi.getActiveSfgFertScrapNamesSmart(), []),
      plants:   safe<string[]>(this.plantApi.getCodes(), []),
      pvCodes:  safe<string[]>(this.pvApi.getCodes(), []),
      procs:    safe<string[]>(this.processApi.getCodes(), []),
    } as const;

    forkJoin(sources).subscribe({
      next: ({ orders, mats, plants, pvCodes, procs }) => {
        this.all = Array.isArray(orders) ? orders : [];

        const materialList = (mats.length ? mats
          : Array.from(new Set(this.all.map(x => x.materialName))).filter(isString))
          .sort((a,b) => a.localeCompare(b));

        const plantList = (plants.length ? plants
          : Array.from(new Set(this.all.map(x => x.plantCode))).filter(isString))
          .sort((a,b) => a.localeCompare(b));

        const pvList = (pvCodes.length ? pvCodes
          : Array.from(new Set(this.all.map(x => x.productionVersionCode))).filter(isString))
          .sort((a,b) => a.localeCompare(b));

        const procList = (procs.length ? procs
          : Array.from(new Set(this.all.map(x => x.processCode))).filter(isString))
          .sort((a,b) => a.localeCompare(b));

        this.materialOptions = [{ value: '', label: 'All materials' }, ...materialList.map(v => ({ value: v, label: v }))];
        this.plantOptions    = [{ value: '', label: 'All plants' },    ...plantList.map(v => ({ value: v, label: v }))];
        this.pvCodeOptions   = [{ value: '', label: 'All PV codes' },  ...pvList.map(v => ({ value: v, label: v }))];
        this.processOptions  = [{ value: '', label: 'All processes' }, ...procList.map(v => ({ value: v, label: v }))];

        this.applyFilters();
        this.loading = false;
      },
      error: () => {
        this.error = 'Failed to load production orders.';
        this.loading = false;
      }
    });
  }

  /* API */
  load() {
    this.loading = true;
    safe<ProductionOrderVM[]>(this.api.list(), []).subscribe(list => {
      this.all = list ?? [];
      this.applyFilters();
      this.loading = false;
    });
  }

  /* navigation */
  openDetails(x: ProductionOrderVM) { this.router.navigate(['/production-order', x.id]); }
  goCreate() { this.router.navigate(['/production-order/create']); }

  /* filters + sorting */
  onFilterChange() { this.page = 1; this.applyFilters(); }
  clearFilters() {
    this.q = ''; this.unit = null; this.status = null;
    this.material = ''; this.plant = ''; this.pvCode = ''; this.process = '';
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
          x.orderNumber, x.materialName, x.productionVersionCode, x.processCode, x.plantCode,
          this.statusLabel(x.status), this.unitLabel(x.unit), x.remarks, x.reference,
          x.scrapAllowancePercent != null ? String(x.scrapAllowancePercent) : '' // <-- NEW in search
        ].some(s => (s ?? '').toString().toLowerCase().includes(q));

      const byUnit    = !this.unit    || x.unit === this.unit;
      const byStatus  = !this.status  || x.status === this.status;
      const byMat     = !this.material || x.materialName === this.material;
      const byPlant   = !this.plant    || x.plantCode === this.plant;
      const byPv      = !this.pvCode   || x.productionVersionCode === this.pvCode;
      const byProcess = !this.process  || x.processCode === this.process;

      return matchesQ && byUnit && byStatus && byMat && byPlant && byPv && byProcess;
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

  private getSortable(x: ProductionOrderVM, key: SortKey): string | number | Date {
    switch (key) {
      case 'orderNumber': return x.orderNumber ?? '';
      case 'materialName': return x.materialName ?? '';
      case 'productionVersionCode': return x.productionVersionCode ?? '';
      case 'processCode': return x.processCode ?? '';
      case 'plantCode': return x.plantCode ?? '';
      case 'status': return this.statusLabel(x.status);
      case 'unit': return this.unitLabel(x.unit);
      case 'plannedQuantity': return x.plannedQuantity ?? 0;
      case 'producedQuantity': return x.producedQuantity ?? 0;
      case 'priority': return x.priority ?? 0;
      case 'plannedStartDate': return x.plannedStartDate ?? new Date(0);
      case 'plannedEndDate': return x.plannedEndDate ?? new Date(8640000000000000);
      case 'actualStartDate': return x.actualStartDate ?? new Date(0);
      case 'actualEndDate': return x.actualEndDate ?? new Date(8640000000000000);
      case 'createdAt': return x.createdAt ?? new Date(0);
      case 'createdBy': return x.createdBy ?? '';
      case 'updatedAt': return x.updatedAt ?? new Date(0);
      case 'updatedBy': return x.updatedBy ?? '';
      case 'scrapAllowancePercent': return x.scrapAllowancePercent ?? -Infinity; // <-- NEW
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

  /* labels */
  unitLabel(u: UnitOfMeasure) { return UOM_LABEL[u] ?? String(u); }
  statusLabel(s: ProductionOrderStatus) { return s; }

  /* trackBy */
  trackById(_: number, x: ProductionOrderVM) { return x.id; }
}
