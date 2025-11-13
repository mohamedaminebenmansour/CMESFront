import { Component, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { ToastService } from '../../../core/ui/toast.service';
import { ProductionVersionService } from '../../../core/service/production-version.service';
import { ProductionVersionVM } from '../../../core/model/classes/production-version.model';

@Component({
  standalone: true,
  selector: 'app-production-version-details',
  imports: [CommonModule, RouterModule],
  templateUrl: './production-version-details.component.html',
  styleUrls: ['./production-version-details.component.scss'],
})
export class ProductionVersionDetailsComponent {
  // DI
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private api    = inject(ProductionVersionService);
  private toast  = inject(ToastService);

  // state
  loading = signal(true);
  error   = signal<string | null>(null);
  item    = signal<ProductionVersionVM | null>(null);

  // id
  id = signal<number | null>(null);

  // delete modal
  confirmOpen = signal(false);
  deleting    = signal(false);
  deleteError = signal<string | null>(null);

  title = computed(() => {
    const it = this.item();
    if (!it) return 'Production Version details';
    return `${it.code}`;
  });

  ngOnInit() {
    const raw = this.route.snapshot.paramMap.get('id');
    const id  = raw ? Number(raw) : NaN;
    if (!Number.isFinite(id)) {
      this.error.set('Invalid production version id.');
      this.loading.set(false);
      return;
    }
    this.id.set(id);
    this.load(id);
  }

  load(id: number) {
    this.loading.set(true);
    this.error.set(null);
    this.api.getById(id).subscribe({
      next: vm => { this.item.set(vm); this.loading.set(false); },
      error: e => {
        const msg = e?.error?.message || e?.message || 'Failed to load production version.';
        this.error.set(msg); this.loading.set(false);
      }
    });
  }

  back() { this.router.navigate(['/production-versions']); }
  edit() { const id = this.id(); if (id) this.router.navigate(['/edit-production-version', id]); }

  // ----- Delete flow
  askDelete() { this.deleteError.set(null); this.confirmOpen.set(true); }
  cancelDelete() { if (!this.deleting()) this.confirmOpen.set(false); }
  confirmDelete() {
    const id = this.id(); if (!id) return;
    this.deleting.set(true); this.deleteError.set(null);
    this.api.delete(id).subscribe({
      next: (backendMsg) => {
        this.deleting.set(false); this.confirmOpen.set(false);
        const label = this.item()?.code ?? `#${id}`;
        const msg = (typeof backendMsg === 'string' && backendMsg.trim())
          ? backendMsg : `Production Version ${label} deleted successfully.`;
        this.toast.success(msg, 6000);
        this.router.navigate(['/production-versions']);
      },
      error: (e) => {
        const err = e?.error?.message || e?.message || 'Delete failed.';
        this.deleteError.set(err); this.deleting.set(false); this.toast.error(err);
      }
    });
  }

  /* ================= Helpers / Calculs ================= */

  /** Procurement à afficher (gère plusieurs champs possibles dans le VM). */
  getProcurement(pv: any): string {
    return pv?.procurementTypeOverride
        ?? pv?.procurementType
        ?? pv?.procurement
        ?? '—';
  }

  isCurrentlyValid(pv: ProductionVersionVM): boolean {
    const now = new Date();
    const vf = pv.validFrom ? new Date(pv.validFrom) : null;
    const vt = pv.validTo   ? new Date(pv.validTo)   : null;
    if (!vf) return false;
    if (vt) return now >= vf && now <= vt;
    return now >= vf;
  }

  validityBadge(pv: ProductionVersionVM): 'active'|'expired'|'future' {
    const now = new Date();
    const vf = pv.validFrom ? new Date(pv.validFrom) : null;
    const vt = pv.validTo   ? new Date(pv.validTo)   : null;
    if (!vf) return 'expired';
    if (vt && now > vt) return 'expired';
    if (now < vf) return 'future';
    return 'active';
  }

  daysBetween(a?: string | Date | null, b?: string | Date | null): number | null {
    if (!a || !b) return null;
    const d1 = new Date(a).getTime(), d2 = new Date(b).getTime();
    if (!Number.isFinite(d1) || !Number.isFinite(d2)) return null;
    return Math.max(0, Math.round((d2 - d1) / (1000*60*60*24)));
  }

  windowDays(pv: ProductionVersionVM): number | null {
    return this.daysBetween(pv.validFrom, pv.validTo ?? null);
  }

  remainingDays(pv: ProductionVersionVM): number | null {
    if (!pv.validTo) return null;
    const now = new Date();
    const days = this.daysBetween(now, pv.validTo);
    return days === null ? null : days;
  }

  lotSpan(pv: ProductionVersionVM): number {
    const f = Number(pv.fromLotSize) || 0;
    const t = Number(pv.toLotSize) || 0;
    return Math.max(0, +(t - f).toFixed(4));
  }

  lotInRouting(pv: ProductionVersionVM) {
    const fac = Number(pv.unitFactorToRouting) || 0;
    const from = Number(pv.fromLotSize) || 0;
    const to   = Number(pv.toLotSize)   || 0;
    if (fac <= 0) return null;
    return { from: +(from * fac).toFixed(4), to: +(to * fac).toFixed(4) };
  }

  lotInBom(pv: ProductionVersionVM) {
    const fac = Number(pv.unitFactorToBom) || 0;
    const from = Number(pv.fromLotSize) || 0;
    const to   = Number(pv.toLotSize)   || 0;
    if (fac <= 0) return null;
    return { from: +(from * fac).toFixed(4), to: +(to * fac).toFixed(4) };
  }

  avgLot(pv: ProductionVersionVM): number {
    const f = Number(pv.fromLotSize) || 0;
    const t = Number(pv.toLotSize)   || 0;
    if (f <= 0 && t <= 0) return 0;
    return +(((f + t) / 2) || 0).toFixed(4);
  }

  fmtDate(v?: string | Date | null): string {
    if (!v) return '—';
    const d = new Date(v);
    if (!Number.isFinite(+d)) return '—';
    // yyyy-MM-dd HH:mm
    const pad = (n: number) => (n < 10 ? '0' + n : '' + n);
    return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }
}
