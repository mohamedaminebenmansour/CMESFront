import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { forkJoin, of, Observable } from 'rxjs';
import { catchError, retry, timeout } from 'rxjs/operators';

import { ClassificationCharacteristicService } from '../../../core/service/classification-characteristic.service';
import { ClassificationCharacteristicVM } from '../../../core/model/classes/classification-characteristic.model';

import { NavModalComponent } from '../../../shared/nav-modal/nav-modal.component';

type SortKey =
  | 'code' | 'classificationCode' | 'characteristicCode'
  | 'isPrimary' | 'validFrom' | 'validTo'
  | 'createdAt' | 'createdBy' | 'updatedAt' | 'updatedBy';

type Opt = { value: string; label: string };

function isString(v: unknown): v is string { return typeof v === 'string' && v.length > 0; }
function safe<T>(obs: Observable<T>, fallback: T): Observable<T> {
  return obs.pipe(timeout(8000), retry(1), catchError(() => of(fallback)));
}

@Component({
  standalone: true,
  selector: 'app-classification-characteristic-list',
  imports: [CommonModule, FormsModule, RouterModule, NavModalComponent],
  templateUrl: './classification-characteristics-list.component.html',
  styleUrls: ['./classification-characteristics-list.component.scss']
})
export class ClassificationCharacteristicListComponent {
  /* DI */
  private router = inject(Router);
  private api = inject(ClassificationCharacteristicService);

  /* State */
  loading = false;
  error = '';

  all: ClassificationCharacteristicVM[] = [];
  filtered: ClassificationCharacteristicVM[] = [];
  paged: ClassificationCharacteristicVM[] = [];

  // search + filters
  q = '';
  classification = '';
  characteristic = '';
  isPrimary: boolean | null = null;

  /** valeur liée à <input type="datetime-local"> (locale, sans timezone) */
  activeAtLocal: string | null = null;

  // options
  classificationOptions: Opt[] = [{ value: '', label: 'All classifications' }];
  characteristicOptions: Opt[] = [{ value: '', label: 'All characteristics' }];

  // sorting
  sortKey: SortKey = 'createdAt';
  sortDir: 'asc' | 'desc' = 'desc';
  sortOptions: { value: SortKey; label: string }[] = [
    { value: 'code', label: 'Code' },
    { value: 'classificationCode', label: 'Classification' },
    { value: 'characteristicCode', label: 'Characteristic' },
    { value: 'isPrimary', label: 'Primary' },
    { value: 'validFrom', label: 'Valid from' },
    { value: 'validTo', label: 'Valid to' },
    { value: 'createdAt', label: 'Created at' },
    { value: 'createdBy', label: 'Created by' },
    { value: 'updatedAt', label: 'Updated at' },
    { value: 'updatedBy', label: 'Updated by' },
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

    // Charge liste + codes (si besoin)
    forkJoin({
      list: safe<ClassificationCharacteristicVM[]>(this.api.list(), []),
      codes: safe<string[]>(this.api.getCodes(), []), // non indispensable ici, mais utile à d'autres écrans
    }).subscribe({
      next: ({ list }) => {
        this.all = Array.isArray(list) ? list : [];

        // options basées sur la liste
        const classList = Array.from(new Set(this.all.map(x => x.classificationCode))).filter(isString).sort((a,b)=>a.localeCompare(b));
        const charList  = Array.from(new Set(this.all.map(x => x.characteristicCode))).filter(isString).sort((a,b)=>a.localeCompare(b));

        this.classificationOptions = [{ value: '', label: 'All classifications' }, ...classList.map(v => ({ value: v, label: v }))];
        this.characteristicOptions = [{ value: '', label: 'All characteristics'  }, ...charList.map(v => ({ value: v, label: v }))];

        this.applyFilters();
        this.loading = false;
      },
      error: () => {
        this.error = 'Failed to load links.';
        this.loading = false;
      }
    });
  }

  /* API */
  load() {
    this.loading = true;
    safe<ClassificationCharacteristicVM[]>(this.api.list(), []).subscribe(list => {
      this.all = list ?? [];
      this.applyFilters();
      this.loading = false;
    });
  }

  /* navigation */
  openDetails(x: ClassificationCharacteristicVM) { this.router.navigate(['/classification-characteristic', x.id]); }
  goCreate() { this.router.navigate(['/classification-characteristic/create']); }

  /* filters + sorting */
  onFilterChange() { this.page = 1; this.applyFilters(); }
  clearFilters() {
    this.q = ''; this.classification = ''; this.characteristic = '';
    this.isPrimary = null; this.activeAtLocal = null;
    this.onFilterChange();
  }
  toggleSortDir() { this.sortDir = this.sortDir === 'asc' ? 'desc' : 'asc'; this.applySort(); this.goTo(1); }
  onSortKeyChange() { this.applySort(); this.goTo(1); }

  /** Convertit l’input local en ISO UTC pour filtrage côté client */
  private localToIsoUtc(local?: string | null): string | null {
    if (!local) return null;
    const d = new Date(local);
    return isFinite(+d) ? d.toISOString() : null;
  }
  onActiveAtChange() { this.onFilterChange(); }

  private applyFilters() {
    const q = this.q.trim().toLowerCase();
    const activeIso = this.localToIsoUtc(this.activeAtLocal);
    const activeDate = activeIso ? new Date(activeIso) : null;

    this.filtered = this.all.filter(x => {
      const matchesQ =
        !q ||
        [
          x.code, x.classificationCode, x.characteristicCode,
          x.createdBy, x.updatedBy,
          x.validFrom?.toISOString?.() ?? x.validFrom,
          x.validTo?.toISOString?.() ?? x.validTo
        ].some(s => (s ?? '').toString().toLowerCase().includes(q));

      const byCls = !this.classification || x.classificationCode === this.classification;
      const byChr = !this.characteristic || x.characteristicCode === this.characteristic;
      const byPri = this.isPrimary === null || x.isPrimary === this.isPrimary;

      const byActive =
        !activeDate || x.isActiveAt(activeDate);

      return matchesQ && byCls && byChr && byPri && byActive;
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

  private getSortable(x: ClassificationCharacteristicVM, key: SortKey): string | number | Date {
    switch (key) {
      case 'code': return x.code ?? '';
      case 'classificationCode': return x.classificationCode ?? '';
      case 'characteristicCode': return x.characteristicCode ?? '';
      case 'isPrimary': return x.isPrimary ? 1 : 0;
      case 'validFrom': return x.validFrom ?? new Date(0);
      case 'validTo': return x.validTo ?? new Date(8640000000000000);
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

  /* trackBy */
  trackById(_: number, x: ClassificationCharacteristicVM) { return x.id; }
}
