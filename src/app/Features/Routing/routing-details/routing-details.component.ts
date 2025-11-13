import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';

import { RoutingService, GetSingleRoutingResponse } from '../../../core/service/routing.service';
import { ToastService } from '../../../core/ui/toast.service';
import { UnitOfMeasure, UOM_LABEL } from '../../../core/enum';

@Component({
  standalone: true,
  selector: 'app-routing-details',
  imports: [CommonModule, RouterModule, FormsModule],
  templateUrl: './routing-details.component.html',
  styleUrls: ['./routing-details.component.scss']
})
export class RoutingDetailsComponent {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private api    = inject(RoutingService);
  private toast  = inject(ToastService);

  /* ===== State ===== */
  loading = signal(true);
  error   = signal<string | null>(null);
  item    = signal<GetSingleRoutingResponse | null>(null);
  id      = signal<number | null>(null);

  /* ===== Delete modal ===== */
  confirmOpen = signal(false);
  deleting    = signal(false);
  deleteError = signal<string | null>(null);

  title = computed(() => this.item() ? `Routing: ${this.item()!.code}` : 'Routing details');

  /* ===== Ops pagination (cumulative) ===== */
  pageSize  = signal<number>(4);
  pageIndex = signal<number>(0);

  opsAll   = computed<any[]>(() => this.item()?.operations ?? []);
  opsTotal = computed(() => this.opsAll().length);

  showCount        = computed(() => Math.min((this.pageIndex() + 1) * this.pageSize(), this.opsTotal()));
  pagedOperations  = computed(() => this.opsAll().slice(0, this.showCount()));
  pageCount        = computed(() => Math.max(1, Math.ceil(this.opsTotal() / this.pageSize())));
  pages            = computed(() => Array.from({ length: this.pageCount() }, (_, i) => i));
  canPrev          = computed(() => this.pageIndex() > 0);
  canNext          = computed(() => this.pageIndex() < this.pageCount() - 1);
  startIndex       = computed(() => this.opsTotal() ? 1 : 0);
  endIndex         = computed(() => this.showCount());

  /* ===== Lifecycle ===== */
  ngOnInit() {
    const raw = this.route.snapshot.paramMap.get('id');
    const id  = raw ? Number(raw) : NaN;

    if (!Number.isFinite(id)) {
      this.error.set('Invalid Routing id.');
      this.loading.set(false);
      return;
    }
    this.id.set(id);
    this.load(id);
  }

  load(id: number) {
    this.loading.set(true);
    this.error.set(null);

    this.api.getDetails(id).subscribe({
      next: (res) => {
        this.item.set(res);
        this.pageIndex.set(0);
        this.loading.set(false);
      },
      error: (e) => {
        const msg = e?.error?.message || e?.message || 'Failed to load Routing.';
        this.error.set(msg);
        this.loading.set(false);
      }
    });
  }

  /* ===== Navigation ===== */
  back() { this.router.navigate(['/routings']); }
  edit() {
    const id = this.id(); if (!id) return;
    // adapte si ton route path est différent
    this.router.navigate(['/edit-routings', id]);
  }

  /* ===== Unit label helper ===== */
  unitLabel(u?: UnitOfMeasure | string | null): string {
    if (!u) return '—';
    // marche si u est un littéral de l’enum ; sinon on retourne le texte brut
    return (UOM_LABEL as any)[u] ?? String(u);
  }

  /* ===== Accent (status → couleur) ===== */
  accentFor(r: GetSingleRoutingResponse | null): string {
    const s = (r?.status || '').toLowerCase();
    if (s.includes('released')) return '#2dd4bf';
    if (s.includes('hold') || s.includes('await')) return '#f59e0b';
    if (s.includes('obsolete') || s.includes('archiv')) return '#94a3b8';
    if (s.includes('blocked')) return '#fb7185';
    return '#60a5fa';
  }

  /* ===== Delete flow ===== */
  askDelete() {
    this.deleteError.set(null);
    this.confirmOpen.set(true);
  }
  cancelDelete() {
    if (this.deleting()) return;
    this.confirmOpen.set(false);
  }
  confirmDelete() {
    const id = this.id(); if (!id) return;

    this.deleting.set(true);
    this.deleteError.set(null);

    this.api.delete(id).subscribe({
      next: (backendMsg) => {
        this.deleting.set(false);
        this.confirmOpen.set(false);

        const label = this.item()?.code ?? `#${id}`;
        const msg = (typeof backendMsg === 'string' && backendMsg.trim())
          ? backendMsg
          : `Routing "${label}" deleted successfully.`;

        this.toast.success(msg, 6000);
        this.router.navigate(['/routings']);
      },
      error: (e) => {
        const errMsg = e?.error?.message || e?.message || 'Delete failed.';
        this.deleteError.set(errMsg);
        this.deleting.set(false);
        this.toast.error(errMsg);
      }
    });
  }

  /* ===== Ops pager handlers ===== */
  goFirst() { if (this.pageIndex() !== 0) this.pageIndex.set(0); }
  goPrev()  { if (this.canPrev()) this.pageIndex.update(i => i - 1); }
  goNext()  { if (this.canNext()) this.pageIndex.update(i => i + 1); }
  goLast()  { const last = this.pageCount() - 1; if (this.pageIndex() !== last) this.pageIndex.set(last); }
  goTo(i: number) { if (i >= 0 && i < this.pageCount()) this.pageIndex.set(i); }

  changePageSize(size: number | string) {
    const v = Math.max(1, Number(size) || 4);
    this.pageSize.set(v);
    this.pageIndex.set(0);
  }

  /* ===== Utils ===== */
  trackByOpId(i: number, op: any) { return op?.id ?? i; }
}
