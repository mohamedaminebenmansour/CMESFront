import { Component, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';

import { ClassificationService } from '../../../core/service/classification.service';
import { ClassificationVM } from '../../../core/model/classes/classification.model';
import { ToastService } from '../../../core/ui/toast.service';

@Component({
  standalone: true,
  selector: 'app-classification-details',
  imports: [CommonModule, RouterModule],
  templateUrl: './classification-details.component.html',
  styleUrls: ['./classification-details.component.scss'],
})
export class ClassificationDetailsComponent {
  // DI
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private api    = inject(ClassificationService);
  private toast  = inject(ToastService);

  // state
  loading = signal(true);
  error   = signal<string | null>(null);
  item    = signal<ClassificationVM | null>(null);
  id      = signal<number | null>(null);

  // delete modal
  confirmOpen = signal(false);
  deleting    = signal(false);
  deleteError = signal<string | null>(null);

  title = computed(() => this.item()?.code ?? 'Classification details');

  ngOnInit() {
    const raw = this.route.snapshot.paramMap.get('id');
    const id  = raw ? Number(raw) : NaN;
    if (!Number.isFinite(id)) {
      this.error.set('Invalid classification id.');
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
        const msg = e?.error?.message || e?.message || 'Failed to load classification.';
        this.error.set(msg); this.loading.set(false);
      }
    });
  }

  back() { this.router.navigate(['/classifications']); }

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
          ? backendMsg : `Classification ${label} deleted successfully.`;
        this.toast.success(msg, 6000);
        this.router.navigate(['/classifications']);
      },
      error: (e) => {
        const err = e?.error?.message || e?.message || 'Delete failed.';
        this.deleteError.set(err); this.deleting.set(false); this.toast.error(err);
      }
    });
  }

  /* ================= Helpers ================= */

  /** Badge (active / future / expired) selon la validité */
  validityBadge(c: ClassificationVM): 'active'|'expired'|'future' {
    const now = new Date();
    const vf = c.validityStartDate;
    const vt = c.validityEndDate ?? null;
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

  /** Fenêtre totale (si fin connue) */
  classWindowDays(c: ClassificationVM): number | null {
    return this.daysBetween(c.validityStartDate, c.validityEndDate ?? null);
  }

  /** Jours restants jusqu’à ValidityEndDate (si défini) */
  classRemainingDays(c: ClassificationVM): number | null {
    if (!c.validityEndDate) return null;
    const now = new Date();
    return this.daysBetween(now, c.validityEndDate);
  }
}
