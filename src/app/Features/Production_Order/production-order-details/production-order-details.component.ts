import { Component, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { ToastService } from '../../../core/ui/toast.service';
import { ProductionOrderService } from '../../../core/service/production-order.service';
import { ProductionOrderVM } from '../../../core/model/classes/production-order.model';

@Component({
  standalone: true,
  selector: 'app-production-order-details',
  imports: [CommonModule, RouterModule],
  templateUrl: './production-order-details.component.html',
  styleUrls: ['./production-order-details.component.scss'],
})
export class ProductionOrderDetailsComponent {
  // DI
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private api    = inject(ProductionOrderService);
  private toast  = inject(ToastService);

  // state
  loading = signal(true);
  error   = signal<string | null>(null);
  item    = signal<ProductionOrderVM | null>(null);

  // id
  id = signal<number | null>(null);

  // delete modal
  confirmOpen = signal(false);
  deleting    = signal(false);
  deleteError = signal<string | null>(null);

  title = computed(() => {
    const it = this.item();
    if (!it) return 'Production Order details';
    return `${it.orderNumber}`;
  });

  ngOnInit() {
    const raw = this.route.snapshot.paramMap.get('id');
    const id  = raw ? Number(raw) : NaN;
    if (!Number.isFinite(id)) {
      this.error.set('Invalid production order id.');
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
        const msg = e?.error?.message || e?.message || 'Failed to load production order.';
        this.error.set(msg); this.loading.set(false);
      }
    });
  }

  back() { this.router.navigate(['/production-orders']); }
  edit() { const id = this.id(); if (id) this.router.navigate(['/edit-production-order', id]); }

  // ----- Delete flow
  askDelete() { this.deleteError.set(null); this.confirmOpen.set(true); }
  cancelDelete() { if (!this.deleting()) this.confirmOpen.set(false); }
  confirmDelete() {
    const id = this.id(); if (!id) return;
    this.deleting.set(true); this.deleteError.set(null);
    this.api.delete(id).subscribe({
      next: (backendMsg) => {
        this.deleting.set(false); this.confirmOpen.set(false);
        const label = this.item()?.orderNumber ?? `#${id}`;
        const msg = (typeof backendMsg === 'string' && backendMsg.trim())
          ? backendMsg : `Production Order ${label} deleted successfully.`;
        this.toast.success(msg, 6000);
        this.router.navigate(['/production-orders']);
      },
      error: (e) => {
        const err = e?.error?.message || e?.message || 'Delete failed.';
        this.deleteError.set(err); this.deleting.set(false); this.toast.error(err);
      }
    });
  }

  /* ================= Helpers / Calculs ================= */

  fmtDate(v?: string | Date | null): string {
    if (!v) return '—';
    const d = new Date(v);
    if (!Number.isFinite(+d)) return '—';
    const pad = (n: number) => (n < 10 ? '0' + n : '' + n);
    return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  qtyInPv(po: ProductionOrderVM): number {
    const q = Number(po.plannedQuantity) || 0;
    const f = Number(po.unitFactorToPv) || 0;
    return +(q * f).toFixed(4);
  }

  progressPct(po: ProductionOrderVM): number {
    const plan = Number(po.plannedQuantity) || 0;
    const prod = Math.max(0, Number(po.producedQuantity) || 0);
    if (plan <= 0) return prod > 0 ? 100 : 0;
    return Math.min(100, Math.max(0, (prod / plan) * 100));
  }

  remainingQty(po: ProductionOrderVM): number {
    const plan = Number(po.plannedQuantity) || 0;
    const prod = Number(po.producedQuantity) || 0;
    return +(Math.max(0, plan - prod)).toFixed(4);
  }

  private daysBetween(a?: string | Date | null, b?: string | Date | null): number | null {
    if (!a || !b) return null;
    const d1 = new Date(a).getTime(), d2 = new Date(b).getTime();
    if (!Number.isFinite(d1) || !Number.isFinite(d2)) return null;
    return Math.max(0, Math.round((d2 - d1) / 86400000));
  }

  plannedDurationDays(po: ProductionOrderVM): number | null {
    return this.daysBetween(po.plannedStartDate, po.plannedEndDate);
  }

  remainingPlannedDays(po: ProductionOrderVM): number | null {
    if (!po.plannedEndDate) return null;
    const now = new Date();
    return this.daysBetween(now, po.plannedEndDate);
  }

  actualDurationDays(po: ProductionOrderVM): number | null {
    if (!po.actualStartDate) return null;
    const end = po.actualEndDate ?? new Date();
    return this.daysBetween(po.actualStartDate, end);
  }

  delayDays(po: ProductionOrderVM): number | null {
    if (!po.plannedEndDate) return null;
    const actualEnd = po.actualEndDate ?? new Date();
    const diff = this.daysBetween(po.plannedEndDate, actualEnd);
    const pe = new Date(po.plannedEndDate).getTime();
    const ae = new Date(actualEnd).getTime();
    return Math.sign(ae - pe) * (diff ?? 0);
  }

  throughputPerDay(po: ProductionOrderVM): number | null {
    const days = this.actualDurationDays(po);
    if (!days || days <= 0) return null;
    const prod = Math.max(0, Number(po.producedQuantity) || 0);
    return +(prod / days).toFixed(2);
  }

  isLate(po: ProductionOrderVM): boolean | null {
    const rem = this.remainingPlannedDays(po);
    if (rem == null) return null;
    if (rem === 0 || rem < 0) {
      const plan = Number(po.plannedQuantity) || 0;
      const prod = Number(po.producedQuantity) || 0;
      return prod < plan;
    }
    return false;
  }

  /** ----------------- SCRAP HELPERS ------------------ **/

  /** Quantité de scrap prévue (en UoM de l'ordre). */
  plannedScrapQty(po: ProductionOrderVM): number {
    const plan = Number(po.plannedQuantity) || 0;
    const pct  = Number(po.scrapAllowancePercent);
    if (!Number.isFinite(pct)) return 0;
    return +((plan * pct) / 100).toFixed(4);
  }

  /** Quantité planifiée incluant le scrap (UoM de l'ordre). */
  plannedWithScrap(po: ProductionOrderVM): number {
    const base = Number(po.plannedQuantity) || 0;
    return +(base + this.plannedScrapQty(po)).toFixed(4);
  }

  /** Scrap prévu converti en UoM PV. */
  scrapInPv(po: ProductionOrderVM): number {
    const f = Number(po.unitFactorToPv) || 0;
    return +(this.plannedScrapQty(po) * f).toFixed(4);
  }

  /** (Planifié + scrap) converti en UoM PV. */
  qtyWithScrapInPv(po: ProductionOrderVM): number {
    const f = Number(po.unitFactorToPv) || 0;
    return +(this.plannedWithScrap(po) * f).toFixed(4);
  }
}
