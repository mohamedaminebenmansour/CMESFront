import { Component, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';

import { BomComponentService } from '../../../core/service/bom-component.service';
import { BomComponentDto } from '../../../core/model/interfaces/bom-component.dto';

import { BomHeaderService } from '../../../core/service/bom-header.service';

import { UnitOfMeasure, UOM_LABEL } from '../../../core/enum';
import { take } from 'rxjs/operators';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';


import { NavModalComponent } from '../../../shared/nav-modal/nav-modal.component';


/* ---------------- Types ---------------- */
type Opt = { value: string; label: string };

type SortKey =
  | 'sequence' | 'componentNumber' | 'description'
  | 'materialName' | 'quantity' | 'uom' | 'scrap';
type SortDir = 'asc' | 'desc';

interface BomNode extends BomComponentDto { children: BomNode[]; }
interface FlatRow extends BomNode { depth: number; parentKey: string | null; }

interface HeaderState {
  loaded: boolean;
  loading: boolean;
  error: string;

  // Data
  all: BomComponentDto[];
  roots: BomNode[];
  expanded: Record<string, boolean>;

  // View
  filteredRows: FlatRow[];
  pagedRows:   FlatRow[];

  // Pagination (mode single header)
  page: number;
  pageSize: number;
  pages: number[];
}

@Component({
  selector: 'app-bom-components-list',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, NavModalComponent],
  templateUrl: './bom-components-list.component.html',
  styleUrls: ['./bom-components-list.component.scss'],
})
export class BomComponentsListComponent {
  /* Services */
  private api = inject(BomComponentService);
  private headersApi = inject(BomHeaderService);

  /* Headers */
  headerOptions = signal<Opt[]>([{ value: '', label: '— Select a BOM header —' }]);
  headersOrder  = signal<string[]>([]);
  selectedHeader = signal<string>(''); // '' => overview

  /* Etat par header */
  readonly headerState = signal<Partial<Record<string, HeaderState>>>({});

  /* UI global */
  loading = signal<boolean>(false);
  error   = signal<string>('');

  /* Filtres & tri */
  q       = signal<string>('');
  uom     = signal<string>('');
  sortKey = signal<SortKey>('sequence');
  sortDir = signal<SortDir>('asc');

  uomOptions: Opt[] = [{ value: '', label: 'All UoM' },
    ...Object.entries(UOM_LABEL).map(([v, l]) => ({ value: v, label: l }))];

  sortOptions: { value: SortKey; label: string }[] = [
    { value: 'sequence',        label: 'Sequence' },
    { value: 'componentNumber', label: 'Component #' },
    { value: 'description',     label: 'Description' },
    { value: 'materialName',    label: 'Material' },
    { value: 'quantity',        label: 'Quantity' },
    { value: 'uom',             label: 'UoM' },
    { value: 'scrap',           label: 'Scrap %' },
  ];

  /* Libellés */
  uomLabel = (u: UnitOfMeasure) => (UOM_LABEL as any)[u] ?? String(u);

  /* Etiquettes */
  headerLabel = computed(() => this.headerLabelOf(this.selectedHeader()));
  headerLabelOf(num: string): string {
    const opt = this.headerOptions().find(o => o.value === num);
    return opt?.label ?? num ?? '';
  }

  /* ---------- Pagination GLOBALE (overview = tables / page) ---------- */
  overviewPage      = signal<number>(1);
  overviewPageSize  = signal<number>(4); // 6 tableaux par page
  overviewPages     = signal<number[]>([]);

  get overviewTotal(): number { return this.headersOrder().length; }
  get overviewTotalPages(): number { return Math.max(1, Math.ceil(this.overviewTotal / this.overviewPageSize())); }
  get overviewPagedHeaders(): string[] {
    const start = (this.overviewPage() - 1) * this.overviewPageSize();
    return this.headersOrder().slice(start, start + this.overviewPageSize());
  }

  // navmodal
  showNav = false;
  onNavClosed() {}

  overviewRangeStart(): number {
    const len = this.headersOrder().length;
    if (!len) return 0;
    return (this.overviewPage() - 1) * this.overviewPageSize() + 1;
  }
  overviewRangeEnd(): number {
    const len = this.headersOrder().length;
    const end = this.overviewPage() * this.overviewPageSize();
    return end > len ? len : end;
  }

  private updateOverviewPages() {
    this.overviewPages.set(this.computePages(this.overviewTotalPages, this.overviewPage(), 6));
  }

  /* ---------------- Init ---------------- */
  ngOnInit() { this.loadHeaderOptions(); }

  /* ---------------- Loaders ---------------- */
  private loadHeaderOptions() {
    this.loading.set(true);
    this.headersApi.getAll().pipe(take(1)).subscribe({
      next: list => {
        const nums = (list ?? [])
          .map(h => h.bomNumber)
          .filter(Boolean)
          .sort((a, b) => a.localeCompare(b));
        this.headerOptions.set([{ value: '', label: '— Select a BOM header —' },
          ...nums.map(n => ({ value: n, label: n }))]);
        this.headersOrder.set(nums);
        this.loading.set(false);

        // Overview par défaut
        if (!this.selectedHeader()) {
          this.overviewPage.set(1);
          this.updateOverviewPages();
          this.loadMultiple(this.overviewPagedHeaders);
        }
      },
      error: err => { this.loading.set(false); this.error.set(err?.message ?? 'Failed to load BOM headers.'); }
    });
  }

  private ensureState(bomHeaderNumber: string): HeaderState {
    const map = this.headerState();
    let st = map[bomHeaderNumber];
    if (!st) {
      st = {
        loaded: false,
        loading: false,
        error: '',
        all: [],
        roots: [],
        expanded: {},
        filteredRows: [],
        pagedRows: [],
        page: 1,
        pageSize: 12,
        pages: []
      };
      this.headerState.set({ ...map, [bomHeaderNumber]: st });
    }
    return st;
  }

  /** Accès safe depuis le template */
  state(h: string): HeaderState | undefined { return this.headerState()[h]; }

  /* Charge un header à la demande (single header) */
  private loadForHeader(h: string, force = false) {
    const st = this.ensureState(h);
    if (st.loaded && !force) { this.recomputeFor(h); return; }

    this.headerState.set({ ...this.headerState(), [h]: { ...st, loading: true, error: '' } });

    this.api.getByBomHeaderNumber(h).pipe(take(1)).subscribe({
      next: list => {
        const cleaned = this.api.sanitize(list ?? []);
        const roots   = this.buildTree(cleaned);
        const sorted  = this.sortTree(roots);

        const newSt: HeaderState = { ...st, loaded: true, loading: false, error: '', all: cleaned, roots: sorted };
        this.headerState.set({ ...this.headerState(), [h]: newSt });
        this.recomputeFor(h);
      },
      error: err => {
        this.headerState.set({
          ...this.headerState(),
          [h]: { ...st, loading: false, error: err?.message ?? 'Failed to load BOM components.' }
        });
      }
    });
  }

  /** Charge plusieurs headers (overview) */
  private loadMultiple(headers: string[], force = false) {
    const now = { ...this.headerState() };
    const todo: { key: string; obs: any }[] = [];
    headers.forEach(h => {
      const st = this.ensureState(h);
      if (force || !st.loaded) {
        now[h] = { ...st, loading: true, error: '' };
        const obs = this.api.getByBomHeaderNumber(h).pipe(catchError(() => of([] as BomComponentDto[])));
        todo.push({ key: h, obs });
      }
    });
    this.headerState.set(now);

    if (!todo.length) { this.recomputeAll(); return; }

    forkJoin(todo.map(t => t.obs)).pipe(take(1)).subscribe(results => {
      const map = { ...this.headerState() };
      results.forEach((list, i) => {
        const h = todo[i].key;
        const cleaned = this.api.sanitize(list ?? []);
        const roots   = this.buildTree(cleaned);
        const sorted  = this.sortTree(roots);
        const st = map[h] as HeaderState;
        map[h] = { ...st, loaded: true, loading: false, error: '', all: cleaned, roots: sorted };
      });
      this.headerState.set(map);
      this.recomputeAll();
    });
  }

  /* ---------------- Sélection / Refresh ---------------- */
  onHeaderChange(v: string) {
    this.selectedHeader.set(v);
    if (v) {
      this.loadForHeader(v);
    } else {
      this.overviewPage.set(1);
      this.updateOverviewPages();
      this.loadMultiple(this.overviewPagedHeaders);
    }
  }

  refresh() {
    const sel = this.selectedHeader();
    if (sel) this.loadForHeader(sel, true);
    else     this.loadMultiple(this.overviewPagedHeaders, true);
  }

  /* ---------------- Filtres / Tri ---------------- */
  setQ(v: string)        { this.q.set(v);       this.recomputeAll(); }
  setUom(v: string)      { this.uom.set(v);     this.recomputeAll(); }
  setSortKey(v: SortKey) { this.sortKey.set(v); this.recomputeAll(true); }
  toggleSortDir() {
    this.sortDir.set(this.sortDir() === 'asc' ? 'desc' : 'asc');
    this.recomputeAll(true);
  }
  clearFilters() { this.q.set(''); this.uom.set(''); this.recomputeAll(); }

  /* ---------------- Core: tree / tri / filtre / flatten ---------------- */
  private buildTree(list: BomComponentDto[]): BomNode[] {
    const map = new Map<string, BomNode>();
    for (const c of list) map.set(c.componentNumber, { ...c, children: [] });

    const roots: BomNode[] = [];
    for (const c of list) {
      const node = map.get(c.componentNumber)!;
      const parentKey = c.subComponentNumber ?? (c.subComponent as any)?.componentNumber ?? null;
      if (!parentKey || !map.has(parentKey)) roots.push(node);
      else map.get(parentKey)!.children.push(node);
    }
    return roots;
  }

  private sortTree(nodes: BomNode[]): BomNode[] {
    const key = this.sortKey(); const dir = this.sortDir() === 'asc' ? 1 : -1;
    const val = (n: BomNode): any => {
      switch (key) {
        case 'sequence':        return n.sequence ?? 0;
        case 'componentNumber': return (n.componentNumber || '').toLowerCase();
        case 'description':     return (n.description || '').toLowerCase();
        case 'materialName':    return (n.materialName || '').toLowerCase();
        case 'quantity':        return n.quantity ?? 0;
        case 'uom':             return this.uomLabel(n.unitOfMeasurement).toLowerCase();
        case 'scrap':           return n.scrapPercentage ?? 0;
      }
    };
    const sortLevel = (arr: BomNode[]) => {
      arr.sort((a, b) => (val(a) > val(b) ? 1 : val(a) < val(b) ? -1 : 0) * dir);
      for (const n of arr) sortLevel(n.children);
    };
    const cloned = nodes.map(n => ({ ...n, children: n.children.map(c => ({ ...c, children: c.children })) }));
    sortLevel(cloned);
    return cloned;
  }

  private filterTree(nodes: BomNode[], q: string, uom: string): BomNode[] {
    const hits = (n: BomNode) => {
      const hitQ = !q || [n.componentNumber, n.materialName ?? '', n.description ?? '']
        .some(v => String(v).toLowerCase().includes(q));
      const hitU = !uom || String(n.unitOfMeasurement) === uom;
      return hitQ && hitU;
    };
    const walk = (arr: BomNode[]): BomNode[] => {
      const out: BomNode[] = [];
      for (const n of arr) {
        const kids = walk(n.children || []);
        if (hits(n) || kids.length) out.push({ ...n, children: kids });
      }
      return out;
    };
    return walk(nodes || []);
  }

  /** aplati en respectant l’état expanded du header */
  private flattenFor(h: string, nodes: BomNode[]): FlatRow[] {
    const st = this.state(h)!;
    const out: FlatRow[] = [];
    const walk = (arr: BomNode[], depth: number, parentKey: string | null) => {
      for (const n of arr) {
        out.push({ ...n, depth, parentKey });
        const open = st.expanded[n.componentNumber] ?? true;
        if (open && (n.children?.length ?? 0) > 0) walk(n.children, depth + 1, n.componentNumber);
      }
    };
    walk(nodes, 0, null);
    return out;
  }

  /** Recalcule pour UN header */
  private recomputeFor(h: string, reSort = false) {
    const st = this.state(h); if (!st || !st.loaded) return;

    const sorted = reSort ? this.sortTree(st.roots) : st.roots;
    const q = this.q().trim().toLowerCase();
    const u = this.uom();
    const filteredTree = this.filterTree(sorted, q, u);
    const rows = this.flattenFor(h, filteredTree);

    // pagination (single header seulement)
    let page = st.page;
    if (!reSort) page = 1;
    const pageSize = st.pageSize;

    const total = rows.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    page = Math.min(Math.max(1, page), totalPages);
    const start = (page - 1) * pageSize;
    const end   = start + pageSize;

    const pagedRows = rows.slice(start, end);
    const pages = this.computePages(totalPages, page, 6);

    const newSt: HeaderState = { ...st, roots: sorted, filteredRows: rows, pagedRows, page, pages };
    this.headerState.set({ ...this.headerState(), [h]: newSt });
  }

  /** Recalcule pour le header sélectionné OU pour les headers visibles en overview */
  private recomputeAll(reSort = false) {
    const sel = this.selectedHeader();
    if (sel) { this.recomputeFor(sel, reSort); return; }
    this.overviewPagedHeaders.forEach(h => this.recomputeFor(h, reSort));
  }

  private computePages(totalPages: number, page: number, windowSize = 6): number[] {
    let start = Math.max(1, page - 2);
    let end   = Math.min(totalPages, start + windowSize - 1);
    start = Math.max(1, end - windowSize + 1);
    return Array.from({ length: end - start + 1 }, (_, i) => start + i);
  }

  /* ---------------- Expand / Collapse ---------------- */
  isExpandedOf(h: string, n: BomNode) {
    const st = this.state(h); if (!st) return true;
    return st.expanded[n.componentNumber] ?? true;
  }
  toggleOf(h: string, n: BomNode) {
    const st = this.state(h); if (!st) return;
    const expanded = { ...st.expanded, [n.componentNumber]: !this.isExpandedOf(h, n) };
    this.headerState.set({ ...this.headerState(), [h]: { ...st, expanded } });
    this.recomputeFor(h);
  }
  expandAllOf(h: string) {
    const st = this.state(h); if (!st) return;
    const expanded: Record<string, boolean> = {};
    const visit = (arr: BomNode[]) => arr.forEach(x => { expanded[x.componentNumber] = true; visit(x.children || []); });
    visit(st.roots);
    this.headerState.set({ ...this.headerState(), [h]: { ...st, expanded } });
    this.recomputeFor(h);
  }
  collapseAllOf(h: string) {
    const st = this.state(h); if (!st) return;
    const expanded: Record<string, boolean> = {};
    const visit = (arr: BomNode[]) => arr.forEach(x => { expanded[x.componentNumber] = false; visit(x.children || []); });
    visit(st.roots);
    this.headerState.set({ ...this.headerState(), [h]: { ...st, expanded } });
    this.recomputeFor(h);
  }

  // Wrappers single header
  isExpanded(n: BomNode) { return this.isExpandedOf(this.selectedHeader() || '', n); }
  toggle(n: BomNode)     { const h = this.selectedHeader(); if (h) this.toggleOf(h, n); }
  expandAll()            { const h = this.selectedHeader(); if (h) this.expandAllOf(h); }
  collapseAll()          { const h = this.selectedHeader(); if (h) this.collapseAllOf(h); }

  /* ---------------- Pagination SINGLE HEADER ---------------- */
  goTo(p: number)                 { const h = this.selectedHeader(); if (h) this.goToFor(h, p); }
  next()                          { const h = this.selectedHeader(); if (h) this.nextFor(h); }
  prev()                          { const h = this.selectedHeader(); if (h) this.prevFor(h); }
  onPageSizeChange(v: string)     { const h = this.selectedHeader(); if (h) this.onPageSizeChangeFor(h, v); }

  goToFor(h: string, p: number) {
    const st = this.state(h); if (!st) return;
    const total = st.filteredRows.length;
    const totalPages = Math.max(1, Math.ceil(total / st.pageSize));
    const page = Math.min(Math.max(1, p), totalPages);
    const start = (page - 1) * st.pageSize;
    const end   = start + st.pageSize;
    const pages = this.computePages(totalPages, page, 6);
    const newSt: HeaderState = { ...st, page, pages, pagedRows: st.filteredRows.slice(start, end) };
    this.headerState.set({ ...this.headerState(), [h]: newSt });
  }
  nextFor(h: string) { const st = this.state(h); if (st) this.goToFor(h, st.page + 1); }
  prevFor(h: string) { const st = this.state(h); if (st) this.goToFor(h, st.page - 1); }
  onPageSizeChangeFor(h: string, v: string) {
    const st = this.state(h); if (!st) return;
    const pageSize = Math.max(1, +v || 10);
    this.headerState.set({ ...this.headerState(), [h]: { ...st, pageSize, page: 1 } });
    this.recomputeFor(h);
  }

  /* ---------------- Pagination OVERVIEW (tables / page) ---------------- */
  goOverviewTo(p: number) {
    const page = Math.min(Math.max(1, p), this.overviewTotalPages);
    this.overviewPage.set(page);
    this.updateOverviewPages();
    this.loadMultiple(this.overviewPagedHeaders);
  }
  nextOverview() { this.goOverviewTo(this.overviewPage() + 1); }
  prevOverview() { this.goOverviewTo(this.overviewPage() - 1); }
  onOverviewPageSizeChange(v: string) {
    const size = Math.max(1, +v || 6);
    this.overviewPageSize.set(size);
    this.goOverviewTo(1);
  }

  /* ---------------- Compteurs single header ---------------- */
  totalOf(h: string)      { return this.state(h)?.filteredRows.length ?? 0; }
  rangeStartOf(h: string) {
    const st = this.state(h); if (!st || !st.filteredRows.length) return 0;
    return (st.page - 1) * st.pageSize + 1;
  }
  rangeEndOf(h: string) {
    const st = this.state(h); if (!st || !st.filteredRows.length) return 0;
    return Math.min(st.page * st.pageSize, st.filteredRows.length);
  }

  /* ---------------- Drag-to-scroll (extension du tableau) ---------------- */
  private dragActive = false;
  private dragEl?: HTMLElement;
  private dragStartX = 0;
  private dragScrollLeft = 0;

  onTreePointerDown(ev: PointerEvent) {
    const el = ev.currentTarget as HTMLElement | null;
    if (!el) return;

    this.dragActive = true;
    this.dragEl = el;
    this.dragStartX = ev.clientX;
    this.dragScrollLeft = el.scrollLeft;

    // capture pour continuer à recevoir les events
    (ev.target as Element).setPointerCapture?.(ev.pointerId);
    el.classList.add('is-dragging');
  }

  onTreePointerMove(ev: PointerEvent) {
    if (!this.dragActive || !this.dragEl) return;
    const dx = ev.clientX - this.dragStartX;
    this.dragEl.scrollLeft = this.dragScrollLeft - dx * 1.2; // facteur de confort
  }

  onTreePointerUp(_ev?: PointerEvent) {
    if (!this.dragActive) return;
    this.dragActive = false;
    this.dragEl?.classList.remove('is-dragging');
    this.dragEl = undefined;
  }

  /* ---------------- Template helpers ---------------- */
  trackByRow = (_: number, r: FlatRow) => r.componentNumber + '|' + r.depth;
}
