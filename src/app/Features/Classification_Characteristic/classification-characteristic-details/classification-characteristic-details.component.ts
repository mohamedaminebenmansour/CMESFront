import { Component, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';

import { ClassificationCharacteristicService } from '../../../core/service/classification-characteristic.service';
import { ClassificationCharacteristicVM } from '../../../core/model/classes/classification-characteristic.model';
import { ToastService } from '../../../core/ui/toast.service';

@Component({
  standalone: true,
  selector: 'app-classification-characteristic-details',
  imports: [CommonModule, RouterModule],
  templateUrl: './classification-characteristic-details.component.html',
  styleUrls: ['./classification-characteristic-details.component.scss'],
})
export class ClassificationCharacteristicDetailsComponent {
  // DI
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private api    = inject(ClassificationCharacteristicService);
  private toast  = inject(ToastService);

  // state
  loading = signal(true);
  error   = signal<string | null>(null);
  item    = signal<ClassificationCharacteristicVM | null>(null);
  id      = signal<number | null>(null);

  // delete modal
  confirmOpen = signal(false);
  deleting    = signal(false);
  deleteError = signal<string | null>(null);

  title = computed(() => this.item()?.displayLabel ?? 'Link details');

  ngOnInit() {
    const raw = this.route.snapshot.paramMap.get('id');
    const id  = raw ? Number(raw) : NaN;
    if (!Number.isFinite(id)) {
      this.error.set('Invalid link id.');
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
        const msg = e?.error?.message || e?.message || 'Failed to load link details.';
        this.error.set(msg); this.loading.set(false);
      }
    });
  }

  back() { this.router.navigate(['/classification-characteristics']); }

  // ----- Delete flow
  askDelete() { this.deleteError.set(null); this.confirmOpen.set(true); }
  cancelDelete() { if (!this.deleting()) this.confirmOpen.set(false); }
  confirmDelete() {
    const id = this.id(); if (!id) return;
    this.deleting.set(true); this.deleteError.set(null);
    this.api.delete(id).subscribe({
      next: (backendMsg) => {
        this.deleting.set(false); this.confirmOpen.set(false);
        const label = this.item()?.displayLabel ?? `#${id}`;
        const msg = (typeof backendMsg === 'string' && backendMsg.trim())
          ? backendMsg : `Link ${label} deleted successfully.`;
        this.toast.success(msg, 6000);
        this.router.navigate(['/classification-characteristics']);
      },
      error: (e) => {
        const err = e?.error?.message || e?.message || 'Delete failed.';
        this.deleteError.set(err); this.deleting.set(false); this.toast.error(err);
      }
    });
  }

  /* ================= Helpers ================= */

  /** Badge (active / future / expired) selon la validité */
  stateBadge(cc: ClassificationCharacteristicVM): 'active'|'expired'|'future' {
    const now = new Date();
    const vf = cc.validFrom;
    const vt = cc.validTo ?? null;
    if (!vf) return 'expired';
    if (vt && now > vt) return 'expired';
    if (now < vf) return 'future';
    return 'active';
  }

  /** YYYY-MM-DD HH:mm */
  fmtDate(v?: string | Date | null): string {
    if (!v) return '—';
    const d = new Date(v);
    if (!Number.isFinite(+d)) return '—';
    const pad = (n: number) => (n < 10 ? '0' + n : '' + n);
    return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  private daysBetween(a?: string | Date | null, b?: string | Date | null): number | null {
    if (!a || !b) return null;
    const d1 = new Date(a).getTime(), d2 = new Date(b).getTime();
    if (!Number.isFinite(d1) || !Number.isFinite(d2)) return null;
    return Math.max(0, Math.round((d2 - d1) / (1000 * 60 * 60 * 24)));
  }

  windowDays(cc: ClassificationCharacteristicVM): number | null {
    return this.daysBetween(cc.validFrom, cc.validTo ?? null);
  }

  remainingDays(cc: ClassificationCharacteristicVM): number | null {
    if (!cc.validTo) return null;
    const now = new Date();
    return this.daysBetween(now, cc.validTo);
  }
}
