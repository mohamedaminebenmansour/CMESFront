import { Component, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';

import { WorkCenterService } from '../../../core/service/work-center.service';
import { WorkCenterVM } from '../../../core/model/classes/work-center.model';

import {
  WORK_CENTER_CATEGORY_LABEL,
  WORK_CENTER_TIME_CATEGORY_LABEL,
  TIME_UNIT_LABEL,
  CURRENCY_LABEL,
  STATUS_LABEL,
  WORK_CENTER_FUNCTIONALITY_LABEL
} from '../../../core/enum';

import { ToastService } from '../../../core/ui/toast.service';

@Component({
  standalone: true,
  selector: 'app-work-center-details',
  imports: [CommonModule, RouterModule],
  templateUrl: './work-center-details.component.html',
  styleUrls: ['./work-center-details.component.scss']
})
export class WorkCenterDetailsComponent {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private api    = inject(WorkCenterService);
  private toast  = inject(ToastService);

  loading = signal(true);
  error   = signal<string | null>(null);
  item    = signal<WorkCenterVM | null>(null);

  id = signal<number | null>(null);

  // Delete modal state
  confirmOpen = signal(false);
  deleting    = signal(false);
  deleteError = signal<string | null>(null);

  title = computed(() => this.item() ? `Work Center: ${this.item()!.name}` : 'Work Center details');

  ngOnInit() {
    const raw = this.route.snapshot.paramMap.get('id');
    const id  = raw ? Number(raw) : NaN;

    if (!Number.isFinite(id)) {
      this.error.set('Invalid Work Center id.');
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
      error: e  => {
        const msg = e?.error?.message || e?.message || 'Failed to load Work Center.';
        this.error.set(msg);
        this.loading.set(false);
      }
    });
  }

  // Navigation
  back() { this.router.navigate(['/work-centers']); }
  edit() {
    const id = this.id(); if (!id) return;
    this.router.navigate(['/edit-work-centers/', id]); // adapte à ta route
  }

  // Labels (fallback “—”)
  catLabel(v: unknown) {
    // @ts-ignore
    return v != null ? (WORK_CENTER_CATEGORY_LABEL[v as any] ?? String(v)) : '—';
  }
  timeCatLabel(v: unknown) {
    // @ts-ignore
    return v != null ? (WORK_CENTER_TIME_CATEGORY_LABEL[v as any] ?? String(v)) : '—';
  }
  unitLabel(v: unknown) {
    // @ts-ignore
    return v != null ? (TIME_UNIT_LABEL[v as any] ?? String(v)) : '—';
  }
  currencyLabel(v: unknown) {
    // @ts-ignore
    return v != null ? (CURRENCY_LABEL[v as any] ?? String(v)) : '—';
  }
  statusLabel(v: unknown) {
    // @ts-ignore
    return v != null ? (STATUS_LABEL[v as any] ?? String(v)) : '—';
  }
  funcLabel(v: unknown) {
    // @ts-ignore
    return v != null ? (WORK_CENTER_FUNCTIONALITY_LABEL[v as any] ?? String(v)) : '—';
  }

  // Accent dynamique (couleur carte)
  accentFor(w: WorkCenterVM | null): string {
    const cat = String(w?.category || '').toLowerCase();
    if (cat.includes('machine')) return '#60a5fa';
    if (cat.includes('labor'))   return '#fb7185';
    if (cat.includes('setup'))   return '#eab308';
    return '#2dd4bf';
  }

  // ----- Delete flow -----
  askDelete() {
    this.deleteError.set(null);
    this.confirmOpen.set(true);
  }
  cancelDelete() {
    if (this.deleting()) return;
    this.confirmOpen.set(false);
  }

  confirmDelete() {
    const id = this.id();
    if (!id) return;

    this.deleting.set(true);
    this.deleteError.set(null);

    this.api.delete(id).subscribe({
      next: (backendMsg) => {
        this.deleting.set(false);
        this.confirmOpen.set(false);

        const label = this.item()?.name ?? `#${id}`;
        const msg = (typeof backendMsg === 'string' && backendMsg.trim())
          ? backendMsg
          : `Work Center "${label}" deleted successfully.`;

        this.toast.success(msg, 6000);
        this.router.navigate(['/work-centers']);
      },
      error: (e) => {
        const errMsg = e?.error?.message || e?.message || 'Delete failed.';
        this.deleteError.set(errMsg);
        this.deleting.set(false);
        this.toast.error(errMsg);
      }
    });
  }

  // Totaux
  get totalTime(): number {
    const w = this.item();
    return w ? +(w.setupTime + w.machineTime + w.laborTime).toFixed(4) : 0;
  }
  get totalCost(): number {
    const w = this.item();
    return w ? +(w.setupCost + w.machineCost + w.laborCost).toFixed(4) : 0;
  }

  // (optionnel) unit short
  unitShort(u?: string | null) {
    const v = (u || '').toLowerCase();
    if (v.includes('second')) return 's';
    if (v.includes('minute')) return 'min';
    if (v.includes('hour'))   return 'h';
    return u || '';
  }
}
