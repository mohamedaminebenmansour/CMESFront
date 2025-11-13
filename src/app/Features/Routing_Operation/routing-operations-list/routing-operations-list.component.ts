import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';

import { take, catchError } from 'rxjs/operators';
import { forkJoin, of } from 'rxjs';

import { RoutingOperationService } from '../../../core/service/routing-operation.service';
import { RoutingService } from '../../../core/service/routing.service';
import { RoutingOperationVM } from '../../../core/model/classes/routing-operation.model';
import { NavModalComponent } from '../../../shared/nav-modal/nav-modal.component';

import { TimeUnit } from '../../../core/enum';

/* ---------------- Types ---------------- */
type Opt = { value: string; label: string };
type SortKey =
  | 'sequence' | 'operationNumber' | 'workCenterName'
  | 'timePerUnit' | 'baseQuantity' | 'uom'
  | 'code' | 'plantCode'
  | 'createdAt' | 'createdBy' | 'updatedAt' | 'updatedBy';
type SortDir = 'asc' | 'desc';

interface RoutingState {
  loaded: boolean;
  loading: boolean;
  error: string;

  // Data
  all: RoutingOperationVM[];

  // View
  filtered: RoutingOperationVM[];
  pageRows: RoutingOperationVM[];

  // Pagination (mode single routing)
  page: number;
  pageSize: number;
  pages: number[];
}

@Component({
  selector: 'app-routing-operations-list',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, NavModalComponent],
  templateUrl: './routing-operations-list.component.html',
  styleUrls: ['./routing-operations-list.component.scss'],
})
export class RoutingOperationsListComponent {

  /** expose Math for template min/max */
  public Math = Math;

  /* Services */
  private opsApi = inject(RoutingOperationService);
  private routingApi = inject(RoutingService);

  /* Routings */
  routingOptions = signal<Opt[]>([{ value: '', label: '— Select a routing —' }]);
  routingOrder   = signal<string[]>([]);
  selectedRouting = signal<string>(''); // '' => overview

  /* Filters & sort */
  q          = signal<string>('');
  workCenter = signal<string>('');      // filter by WC
  uom        = signal<string>('');      // filter by UoM
  plant      = signal<string>('');      // filter by plant
  code       = signal<string>('');      // filter by routing code (in overview)

  workCenterOptions = signal<Opt[]>([{ value: '', label: 'All work centers' }]);
  uomOptions       = signal<Opt[]>([{ value: '', label: 'All UoM' }]);
  plantOptions     = signal<Opt[]>([{ value: '', label: 'All plants' }]);
  codeOptions      = signal<Opt[]>([{ value: '', label: 'All routings' }]);

  sortKey = signal<SortKey>('sequence');
  sortDir = signal<SortDir>('asc');
  sortOptions: { value: SortKey; label: string }[] = [
    { value: 'sequence',        label: 'Sequence' },
    { value: 'operationNumber', label: 'Operation #' },
    { value: 'workCenterName',  label: 'Work Center' },
    { value: 'timePerUnit',     label: 'Time / Unit' },
    { value: 'baseQuantity',    label: 'Base Qty' },
    { value: 'uom',             label: 'UoM' },
    { value: 'code',            label: 'Routing code' },
    { value: 'plantCode',       label: 'Plant' },
    { value: 'createdAt',       label: 'Created at' },
    { value: 'createdBy',       label: 'Created by' },
    { value: 'updatedAt',       label: 'Updated at' },
    { value: 'updatedBy',       label: 'Updated by' },
  ];

  /* Per-routing state */
  readonly routingState = signal<Partial<Record<string, RoutingState>>>({});

  /* UI global */
  loading = signal<boolean>(false);
  error   = signal<string>('');

  /* Labels */
  routingLabel = computed(() => this.routingLabelOf(this.selectedRouting()));
  routingLabelOf(code: string): string {
    const opt = this.routingOptions().find(o => o.value === code);
    return opt?.label ?? code ?? '';
  }

  /* Overview pagination (tables per page) */
  overviewPage      = signal<number>(1);
  overviewPageSize  = signal<number>(6);
  overviewPages     = signal<number[]>([]);

  get overviewTotal(): number { return this.routingOrder().length; }
  get overviewTotalPages(): number { return Math.max(1, Math.ceil(this.overviewTotal / this.overviewPageSize())); }
  get overviewPagedRoutings(): string[] {
    const start = (this.overviewPage() - 1) * this.overviewPageSize();
    return this.routingOrder().slice(start, start + this.overviewPageSize());
  }

  overviewRangeStart(): number {
    const len = this.routingOrder().length;
    if (!len) return 0;
    return (this.overviewPage() - 1) * this.overviewPageSize() + 1;
  }
  overviewRangeEnd(): number {
    const len = this.routingOrder().length;
    const end = this.overviewPage() * this.overviewPageSize();
    return end > len ? len : end;
  }
  private updateOverviewPages() {
    this.overviewPages.set(this.computePages(this.overviewTotalPages, this.overviewPage(), 6));
  }

  /* -------- Routing → Plant cache (when VM has no plantCode) -------- */
  private plantByCode = new Map<string, string>(); // rc -> plant
  private prefetchInFlight = false;

  private prefetchPlantForCodes(codes: string[]) {
    const todo = Array.from(new Set(codes.filter(c => c && !this.plantByCode.has(c))));
    if (!todo.length || this.prefetchInFlight) return;

    this.prefetchInFlight = true;
    forkJoin(
      todo.map(c =>
        this.routingApi.getByCode(c).pipe(take(1), catchError(() => of(null)))
      )
    ).pipe(take(1)).subscribe(results => {
      let updated = false;
      results.forEach((vm: any) => {
        if (vm && vm.code && vm.plantCode && !this.plantByCode.has(vm.code)) {
          this.plantByCode.set(vm.code, vm.plantCode);
          updated = true;
        }
      });
      this.prefetchInFlight = false;
      if (updated) {
        this.rebuildFilterOptions();
        this.recomputeAll();
      }
    });
  }

  private collectVisibleCodes(): string[] {
    const set = new Set<string>();
    if (this.selectedRouting()) set.add(this.selectedRouting()!);
    else this.overviewPagedRoutings.forEach(rc => set.add(rc));
    return Array.from(set);
  }

  /* ---------------- Init ---------------- */
  ngOnInit() { this.loadRoutingOptions(); }

  /* ---------------- Loaders ---------------- */
  private loadRoutingOptions() {
    this.loading.set(true);
    this.routingApi.getCodes().pipe(take(1)).subscribe({
      next: list => {
        const codes = (list ?? []).slice().sort((a,b) => a.localeCompare(b));
        this.routingOptions.set([{ value: '', label: '— Select a routing —' },
          ...codes.map(c => ({ value: c, label: c }))]);
        this.routingOrder.set(codes);
        this.loading.set(false);

        if (!this.selectedRouting()) {
          this.overviewPage.set(1);
          this.updateOverviewPages();
          this.loadMultiple(this.overviewPagedRoutings);
        }
      },
      error: err => { this.loading.set(false); this.error.set(err?.message ?? 'Failed to load routing codes.'); }
    });
  }

  private ensureState(routingCode: string): RoutingState {
    const map = this.routingState();
    let st = map[routingCode];
    if (!st) {
      st = {
        loaded: false,
        loading: false,
        error: '',
        all: [],
        filtered: [],
        pageRows: [],
        page: 1,
        pageSize: 12,
        pages: []
      };
      this.routingState.set({ ...map, [routingCode]: st });
    }
    return st;
  }

 // Nav modal
  showNav = false;
  onNavClosed() { /* optional: analytics, focus restore, etc. */ }

  /** Safe accessor for template */
  state(rc: string): RoutingState | undefined { return this.routingState()[rc]; }

  /* Single routing load */
  private loadForRouting(rc: string, force = false) {
    const st = this.ensureState(rc);
    if (st.loaded && !force) { this.recomputeFor(rc); return; }

    this.routingState.set({ ...this.routingState(), [rc]: { ...st, loading: true, error: '' } });

    this.opsApi.byRoutingCode(rc).pipe(take(1)).subscribe({
      next: list => {
        const rows = this.sortRows(list ?? []);
        const newSt: RoutingState = { ...st, loaded: true, loading: false, error: '', all: rows };
        this.routingState.set({ ...this.routingState(), [rc]: newSt });

        if (this.plant()) this.prefetchPlantForCodes([rc]);

        this.rebuildFilterOptions();
        this.recomputeFor(rc);
      },
      error: err => {
        this.routingState.set({
          ...this.routingState(),
          [rc]: { ...st, loading: false, error: err?.message ?? 'Failed to load operations.' }
        });
      }
    });
  }

  /** Multiple routings (overview) */
  private loadMultiple = (routings: string[], force = false) => {
    const now = { ...this.routingState() };
    const todo: { key: string; obs: any }[] = [];
    routings.forEach(rc => {
      const st = this.ensureState(rc);
      if (force || !st.loaded) {
        now[rc] = { ...st, loading: true, error: '' };
        const obs = this.opsApi.byRoutingCode(rc).pipe(catchError(() => of([] as RoutingOperationVM[])));
        todo.push({ key: rc, obs });
      }
    });
    this.routingState.set(now);

    if (!todo.length) { this.recomputeAll(); return; }

    forkJoin(todo.map(t => t.obs)).pipe(take(1)).subscribe(results => {
      const map = { ...this.routingState() };
      results.forEach((list, i) => {
        const rc = todo[i].key;
        const rows = this.sortRows(list ?? []);
        const st = map[rc] as RoutingState;
        map[rc] = { ...st, loaded: true, loading: false, error: '', all: rows };
      });
      this.routingState.set(map);

      if (this.plant()) this.prefetchPlantForCodes(this.collectVisibleCodes());

      this.rebuildFilterOptions();
      this.recomputeAll();
    });
  };

  /* ---------------- Select / Refresh ---------------- */
  onRoutingChange(v: string) {
    this.selectedRouting.set(v);
    if (v) {
      this.loadForRouting(v);
    } else {
      this.overviewPage.set(1);
      this.updateOverviewPages();
      this.loadMultiple(this.overviewPagedRoutings);
    }
  }

  refresh() {
    const sel = this.selectedRouting();
    if (sel) this.loadForRouting(sel, true);
    else     this.loadMultiple(this.overviewPagedRoutings, true);
  }

  /* ---------------- Filters / Sort ---------------- */
  setQ(v: string)        { this.q.set(v);       this.recomputeAll(); }
  setSortKey(v: SortKey) { this.sortKey.set(v); this.recomputeAll(true); }
  toggleSortDir() {
    this.sortDir.set(this.sortDir() === 'asc' ? 'desc' : 'asc');
    this.recomputeAll(true);
  }

  setWorkCenter(v: string) { this.workCenter.set(v); this.recomputeAll(); }
  setUom(v: string)        { this.uom.set(v);        this.recomputeAll(); }
  setPlant(v: string)      {
    this.plant.set(v);
    if (v) this.prefetchPlantForCodes(this.collectVisibleCodes());
    this.recomputeAll();
  }
  setCode(v: string)       { this.code.set(v);       this.recomputeAll(); }

  clearFilters() {
    this.q.set('');
    this.workCenter.set('');
    this.uom.set('');
    this.plant.set('');
    this.code.set('');
    this.recomputeAll();
  }

  /* ---------------- Core: filter / sort ---------------- */
  private filterRows(base: RoutingOperationVM[], q: string): RoutingOperationVM[] {
    const tq = (q || '').toLowerCase();
    const wc = this.workCenter();
    const uom = this.uom();
    const plant = this.plant();
    const code = this.code() || (this.selectedRouting() || '');

    return base.filter(r => {
      const matchesQ =
        !tq ||
        [r.code, r.operationNumber, r.workCenterName, r.description ?? '']
          .some(v => String(v ?? '').toLowerCase().includes(tq));

      const matchesWC   = !wc   || r.workCenterName === wc;
      const matchesUom  = !uom  || String(r.uom) === uom;
      const matchesCode = !code || r.code === code;

      const rPlant = (r as any).plantCode || this.plantByCode.get(r.code) || '';
      const matchesPlant = !plant || rPlant === plant;

      return matchesQ && matchesWC && matchesUom && matchesCode && matchesPlant;
    });
  }

  private sortRows(rows: RoutingOperationVM[]): RoutingOperationVM[] {
    const key = this.sortKey(); const dir = this.sortDir() === 'asc' ? 1 : -1;
    const val = (n: RoutingOperationVM): any => {
      switch (key) {
        case 'sequence':        return +(n.sequence ?? 0);
        case 'operationNumber': return (n.operationNumber ?? '').toLowerCase();
        case 'workCenterName':  return (n.workCenterName ?? '').toLowerCase();
        case 'timePerUnit':     return +(n.timePerUnit ?? 0);
        case 'baseQuantity':    return +(n.baseQuantity ?? 0);
        case 'uom':             return String(n.uom ?? '').toLowerCase();
        case 'code':            return (n.code ?? '').toLowerCase();
        case 'plantCode':       return String((n as any).plantCode ?? this.plantByCode.get(n.code) ?? '').toLowerCase();
        case 'createdAt':       return (n.createdAt instanceof Date ? n.createdAt : new Date(n.createdAt)).getTime();
        case 'createdBy':       return (n.createdBy ?? '').toLowerCase();
        case 'updatedAt':       return (n.updatedAt instanceof Date ? n.updatedAt : new Date(n.updatedAt)).getTime();
        case 'updatedBy':       return (n.updatedBy ?? '').toLowerCase();
      }
    };
    const arr = rows.slice();
    arr.sort((a, b) => {
      const av = val(a); const bv = val(b);
      return ((av > bv ? 1 : av < bv ? -1 : 0) * dir) || 0;
    });
    return arr;
  }

  /** Recompute for ONE routing */
  private recomputeFor(rc: string, reSort = false) {
    const st = this.state(rc); if (!st || !st.loaded) return;

    const base = reSort ? this.sortRows(st.all) : st.all;
    const q = this.q().trim();
    const filtered = this.filterRows(base, q);

    // pagination (single routing only)
    let page = st.page;
    if (!reSort) page = 1;
    const pageSize = st.pageSize;

    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    page = Math.min(Math.max(1, page), totalPages);
    const start = (page - 1) * pageSize;
    const end   = start + pageSize;

    const pageRows = filtered.slice(start, end);
    const pages = this.computePages(totalPages, page, 6);

    const newSt: RoutingState = { ...st, all: base, filtered, pageRows, page, pages };
    this.routingState.set({ ...this.routingState(), [rc]: newSt });
  }

  /** Recompute for selected routing OR visible overview routings */
  private recomputeAll(reSort = false) {
    const sel = this.selectedRouting();
    if (sel) { this.recomputeFor(sel, reSort); return; }
    this.overviewPagedRoutings.forEach(rc => this.recomputeFor(rc, reSort));
  }

  private computePages(totalPages: number, page: number, windowSize = 6): number[] {
    let start = Math.max(1, page - 2);
    let end   = Math.min(totalPages, start + windowSize - 1);
    start = Math.max(1, end - windowSize + 1);
    return Array.from({ length: end - start + 1 }, (_, i) => start + i);
  }

  /* ---------------- Pagination SINGLE ROUTING ---------------- */
  goTo(p: number)                 { const rc = this.selectedRouting(); if (rc) this.goToFor(rc, p); }
  next()                          { const rc = this.selectedRouting(); if (rc) this.nextFor(rc); }
  prev()                          { const rc = this.selectedRouting(); if (rc) this.prevFor(rc); }
  onPageSizeChange(v: string)     { const rc = this.selectedRouting(); if (rc) this.onPageSizeChangeFor(rc, v); }

  goToFor(rc: string, p: number) {
    const st = this.state(rc); if (!st) return;
    const total = st.filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / st.pageSize));
    const page = Math.min(Math.max(1, p), totalPages);
    const start = (page - 1) * st.pageSize;
    const end   = start + st.pageSize;
    const pages = this.computePages(totalPages, page, 6);
    const newSt: RoutingState = { ...st, page, pages, pageRows: st.filtered.slice(start, end) };
    this.routingState.set({ ...this.routingState(), [rc]: newSt });
  }
  nextFor(rc: string) { const st = this.state(rc); if (st) this.goToFor(rc, st.page + 1); }
  prevFor(rc: string) { const st = this.state(rc); if (st) this.goToFor(rc, st.page - 1); }
  onPageSizeChangeFor(rc: string, v: string) {
    const st = this.state(rc); if (!st) return;
    const pageSize = Math.max(1, +v || 10);
    this.routingState.set({ ...this.routingState(), [rc]: { ...st, pageSize, page: 1 } });
    this.recomputeFor(rc);
  }

  /* ---------------- Overview pagination (tables / page) ---------------- */
  goOverviewTo(p: number) {
    const page = Math.min(Math.max(1, p), this.overviewTotalPages);
    this.overviewPage.set(page);
    this.updateOverviewPages();
    this.loadMultiple(this.overviewPagedRoutings);
  }
  nextOverview() { this.goOverviewTo(this.overviewPage() + 1); }
  prevOverview() { this.goOverviewTo(this.overviewPage() - 1); }
  onOverviewPageSizeChange(v: string) {
    const size = Math.max(1, +v || 6);
    this.overviewPageSize.set(size);
    this.goOverviewTo(1);
  }

  /* ---------------- Build filter options after data loads ---------------- */
  private rebuildFilterOptions() {
    const allSets: RoutingOperationVM[] = [];
    if (this.selectedRouting()) {
      const st = this.state(this.selectedRouting()!);
      if (st?.all?.length) allSets.push(...st.all);
    } else {
      this.overviewPagedRoutings.forEach(rc => {
        const st = this.state(rc);
        if (st?.all?.length) allSets.push(...st.all);
      });
    }

    const wcs  = Array.from(new Set(allSets.map(x => x.workCenterName).filter(Boolean))).sort((a,b)=>a!.localeCompare(b!));
    const uoms = Array.from(new Set(allSets.map(x => String(x.uom)).filter(Boolean))).sort((a,b)=>a.localeCompare(b));
    const codes = Array.from(new Set(allSets.map(x => x.code).filter(Boolean))).sort((a,b)=>a.localeCompare(b));

    this.workCenterOptions.set([{ value:'', label:'All Work Centers' }, ...wcs.map(v=>({value:v!, label:v!}))]);
    this.uomOptions.set([{ value:'', label:'All Units' }, ...uoms.map(v=>({value:v, label:v}))]);
    this.codeOptions.set([{ value:'', label:'All Operations' }, ...codes.map(v=>({value:v, label:v}))]);

    // Plants: from VM if present or from cache
    const plantsFromVm = allSets
      .map(x => (x as any).plantCode as string | undefined)
      .filter(Boolean) as string[];
    const plantsFromCache = allSets
      .map(x => this.plantByCode.get(x.code) || '')
      .filter(Boolean);
    const plants = Array.from(new Set([ ...plantsFromVm, ...plantsFromCache ])).sort();
    this.plantOptions.set([{ value:'', label:'All plants' }, ...plants.map(p=>({value:p, label:p}))]);
  }

  /* ---------------- UI helpers ---------------- */
  timePerUnit(op: RoutingOperationVM): number { return +op.timePerUnit.toFixed(4); }
  totalFor(op: RoutingOperationVM, q: number): number { return +op.totalTimeFor(q).toFixed(4); }

  unitShort(u: TimeUnit | string): string {
    const s = String(u).toLowerCase();
    if (s.includes('second')) return 's';
    if (s.includes('minute')) return 'min';
    if (s.includes('hour'))   return 'h';
    return String(u);
  }

  /** dernière date de mise à jour pour un routing (badge header) */
  latestUpdatedOf(rc: string): Date | null {
    const st = this.state(rc);
    if (!st || !st.all || !st.all.length) return null;
    let max = 0;
    for (const op of st.all) {
      const t = (op.updatedAt instanceof Date ? op.updatedAt : new Date(op.updatedAt)).getTime();
      if (t > max) max = t;
    }
    return max ? new Date(max) : null;
  }

  trackByRow = (_: number, r: RoutingOperationVM) => r.code + '|' + r.sequence;

  /* -------------- Drag-to-scroll (meilleure lisibilité) -------------- */
  private dragActive = false;
  private dragEl?: HTMLElement;
  private dragStartX = 0;
  private dragScrollLeft = 0;

  onTablePointerDown(ev: PointerEvent) {
    const el = ev.currentTarget as HTMLElement | null;
    if (!el) return;
    this.dragActive = true;
    this.dragEl = el;
    this.dragStartX = ev.clientX;
    this.dragScrollLeft = el.scrollLeft;
    (ev.target as Element).setPointerCapture?.(ev.pointerId);
    el.classList.add('is-dragging');
  }

  onTablePointerMove(ev: PointerEvent) {
    if (!this.dragActive || !this.dragEl) return;
    const dx = ev.clientX - this.dragStartX;
    this.dragEl.scrollLeft = this.dragScrollLeft - dx * 1.2;
  }

  onTablePointerUp(_ev?: PointerEvent) {
    if (!this.dragActive) return;
    this.dragActive = false;
    this.dragEl?.classList.remove('is-dragging');
    this.dragEl = undefined;
  }


  plantOf(rc: string): string {
  if (!rc) return '';
  // 1) essayer de le lire directement depuis les lignes déjà chargées
  const st = this.state(rc);
  if (st?.all?.length) {
    const found = st.all.find(r => (r as any).plantCode);
    if (found && (found as any).plantCode) {
      return String((found as any).plantCode);
    }
  }
  // 2) fallback sur le cache alimenté par prefetch/getByCode
  return this.plantByCode.get(rc) || '';
}
}
