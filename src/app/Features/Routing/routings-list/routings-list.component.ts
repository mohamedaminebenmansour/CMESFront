// src/app/Features/Routing/routings-list/routings-list.component.ts
import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { catchError, retry, timeout } from 'rxjs/operators';

import { RoutingService } from '../../../core/service/routing.service';
import { MaterialService } from '../../../core/service/material.service';
import { PlantService } from '../../../core/service/plant.service';

import { RoutingVM } from '../../../core/model/classes/routing.model';
import {
  Usage, USAGE_LABEL, USAGE_OPTIONS,
  RoutingStatus, ROUTING_STATUS_LABEL, ROUTING_STATUS_OPTIONS,
  UnitOfMeasure, UOM_LABEL, UOM_OPTIONS
} from '../../../core/enum';

import { NavModalComponent } from '../../../shared/nav-modal/nav-modal.component';

type SortKey =
  | 'code' | 'materialName' | 'plantCode'
  | 'status' | 'usage' | 'unit'
  | 'fromLotSize' | 'toLotSize'
  | 'validFrom' | 'validTo'
  | 'createdAt' | 'createdBy' | 'updatedAt' | 'updatedBy'
  | 'operationCount';

type Opt = { value: string; label: string };

@Component({
  standalone: true,
  selector: 'app-routings-list',
  imports: [CommonModule, FormsModule, RouterModule, NavModalComponent],
  templateUrl: './routings-list.component.html',
  styleUrls: ['./routings-list.component.scss'],
})
export class RoutingsListComponent {
  /* ------------ DI ------------ */
  private router = inject(Router);
  private api = inject(RoutingService);
  private materialApi = inject(MaterialService);
  private plantApi = inject(PlantService);

  /* ------------ State ------------ */
  loading = false;
  error = '';

  all: RoutingVM[] = [];
  filtered: RoutingVM[] = [];
  paged: RoutingVM[] = [];

  // Search + filters (enums réels pour usage/status/unit)
  q = '';
  status: RoutingStatus | null = null;
  usage:  Usage | null = null;
  unit:   UnitOfMeasure | null = null;

  material = '';
  plant = '';

  // Options
  statusOptions: RoutingStatus[] = ROUTING_STATUS_OPTIONS as RoutingStatus[];
  usageOptions:  Usage[]         = USAGE_OPTIONS as Usage[];
  unitOptions:   UnitOfMeasure[] = UOM_OPTIONS as UnitOfMeasure[];

  materialOptions: Opt[] = [{ value: '', label: 'All materials' }];
  plantOptions:    Opt[] = [{ value: '', label: 'All plants' }];

  // Sorting
  sortKey: SortKey = 'createdAt';
  sortDir: 'asc' | 'desc' = 'desc';
  sortOptions: { value: SortKey; label: string }[] = [
    { value: 'code', label: 'Code' },
    { value: 'materialName', label: 'Material' },
    { value: 'plantCode', label: 'Plant' },
    { value: 'status', label: 'Status' },
    { value: 'usage', label: 'Usage' },
    { value: 'unit', label: 'Unit' },
    { value: 'fromLotSize', label: 'From lot' },
    { value: 'toLotSize', label: 'To lot' },
    { value: 'validFrom', label: 'Valid from' },
    { value: 'validTo', label: 'Valid to' },
    { value: 'createdAt', label: 'Created at' },
    { value: 'createdBy', label: 'Created by' },
    { value: 'updatedAt', label: 'Updated at' },
    { value: 'updatedBy', label: 'Updated by' },
    { value: 'operationCount', label: 'Operations' },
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
  onNavClosed() { /* optional: analytics, focus restore, etc. */ }

  /* ------------ Lifecycle ------------ */
  ngOnInit() {
    this.loading = true;

    const safe = <T>(obs: any, fallback: T) =>
      (obs as any).pipe(timeout(8000), retry(1), catchError(() => of(fallback)));

    forkJoin({
      routings:  safe<RoutingVM[]>(this.api.list(), []),
      materials: safe<string[]>(this.materialApi.getActiveSfgFertScrapNames(), []),
      plants:    safe<string[]>(this.plantApi.getCodes(), []),
    }).subscribe({
      next: ({ routings, materials, plants }) => {
        this.all = Array.isArray(routings) ? routings : [];

        const mats = (Array.isArray(materials) && materials.length
          ? materials
          : Array.from(new Set(this.all.map(r => r.materialName).filter(Boolean)))
        ).sort((a, b) => a.localeCompare(b));

        const plts = (Array.isArray(plants) && plants.length
          ? plants
          : Array.from(new Set(this.all.map(r => r.plantCode).filter(Boolean)))
        ).sort();

        this.materialOptions = [{ value: '', label: 'All materials' }, ...mats.map(m => ({ value: m, label: m }))];
        this.plantOptions    = [{ value: '', label: 'All plants' },    ...plts.map(p => ({ value: p, label: p }))];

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
    this.api.list().pipe(
      timeout(8000), retry(1), catchError(() => { this.error = 'Failed to load routings.'; return of<RoutingVM[]>([]); })
    ).subscribe(vms => {
      this.all = vms ?? [];
      this.applyFilters();
      this.loading = false;
    });
  }

  /* ------------ Navigation ------------ */
  goCreate() { this.router.navigate(['/routings/create']); }
  openDetails(r: RoutingVM) { this.router.navigate(['/routings', r.id]); }

  /* ------------ Filters + sorting ------------ */
  onFilterChange() { this.page = 1; this.applyFilters(); }
  clearFilters() {
    this.q=''; this.status=null; this.usage=null; this.unit=null; this.material=''; this.plant='';
    this.onFilterChange();
  }
  toggleSortDir() { this.sortDir = this.sortDir === 'asc' ? 'desc' : 'asc'; this.applySort(); this.goTo(1); }
  onSortKeyChange() { this.applySort(); this.goTo(1); }

  private applyFilters() {
    const q = this.q.trim().toLowerCase();

    this.filtered = this.all.filter(r => {
      const matchesQ =
        !q ||
        [
          r.code,
          r.materialName,
          r.plantCode,
          r.description ?? '',
          r.statusLabel,
          r.usageLabel,
          r.unitLabel
        ].some(s => (s ?? '').toString().toLowerCase().includes(q));

      const matchesStatus   = !this.status  || r.status === this.status;
      const matchesUsage    = !this.usage   || r.usage  === this.usage;
      const matchesUnit     = !this.unit    || r.unit   === this.unit;
      const matchesMaterial = !this.material || r.materialName === this.material;
      const matchesPlant    = !this.plant    || r.plantCode === this.plant;

      return matchesQ && matchesStatus && matchesUsage && matchesUnit && matchesMaterial && matchesPlant;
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

  private getSortable(r: RoutingVM, key: SortKey) {
    switch (key) {
      case 'code': return r.code;
      case 'materialName': return r.materialName;
      case 'plantCode': return r.plantCode;
      case 'status': return r.statusLabel;
      case 'usage': return r.usageLabel;
      case 'unit': return r.unitLabel;
      case 'fromLotSize': return r.fromLotSize ?? 0;
      case 'toLotSize': return r.toLotSize ?? 0;
      case 'validFrom': return r.validFrom;
      case 'validTo': return r.validTo ?? new Date(8640000000000000);
      case 'createdAt': return r.createdAt;
      case 'createdBy': return r.createdBy ?? '';
      case 'updatedAt': return r.updatedAt ?? new Date(0);
      case 'updatedBy': return r.updatedBy ?? '';
      case 'operationCount': return r.operationCount ?? 0;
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
  statusLabel(s: RoutingStatus) { return ROUTING_STATUS_LABEL[s] ?? String(s); }
  usageLabel(u: Usage)          { return USAGE_LABEL[u] ?? String(u); }
  unitLabel(u: UnitOfMeasure)   { return UOM_LABEL[u] ?? String(u); }

  /* ------------ trackBy ------------ */
  trackById(_: number, r: RoutingVM) { return r.id; }

  
}
