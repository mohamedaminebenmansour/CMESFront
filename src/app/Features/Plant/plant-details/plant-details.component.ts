import { Component, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';

import { PlantService } from '../../../core/service/plant.service';
import { PlantVM } from '../../../core/model/classes/plant.model';



import {
  CURRENCY_LABEL,
  TIME_ZONE_ID_LABEL,
  Currency,        // ⬅️ add
  TimeZoneId       // ⬅️ add
} from '../../../core/enum';

import { ToastService } from '../../../core/ui/toast.service';

@Component({
  standalone: true,
  selector: 'app-plant-details',
  imports: [CommonModule, RouterModule],
  templateUrl: './plant-details.component.html',
  styleUrls: ['./plant-details.component.scss']
})
export class PlantDetailsComponent {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private api    = inject(PlantService);
  private toast  = inject(ToastService);

  loading = signal(true);
  error   = signal<string | null>(null);
  item    = signal<PlantVM | null>(null);

  id = signal<number | null>(null);

  // Delete modal state
  confirmOpen = signal(false);
  deleting    = signal(false);
  deleteError = signal<string | null>(null);

  title = computed(() => this.item() ? `Plant: ${this.item()!.name}` : 'Plant details');

  ngOnInit() {
    const raw = this.route.snapshot.paramMap.get('id');
    const id  = raw ? Number(raw) : NaN;

    if (!Number.isFinite(id)) {
      this.error.set('Invalid Plant id.');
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
        const msg = e?.error?.message || e?.message || 'Failed to load Plant.';
        this.error.set(msg);
        this.loading.set(false);
      }
    });
  }

  // Navigation
  back() { this.router.navigate(['/plants']); }
  edit() {
    const id = this.id(); if (!id) return;
    // adapte si ta route d’édition est différente
    this.router.navigate(['/edit-plants/', id]);
  }
 

  // Labels (fallback “—”)
  currencyLabel(v: unknown) {
  return typeof v === 'string' ? (CURRENCY_LABEL as Record<string,string>)[v] ?? v : '—';
}
timeZoneLabel(v: unknown) {
  return typeof v === 'string' ? (TIME_ZONE_ID_LABEL as Record<string,string>)[v] ?? v : '—';
}

  // Accent dynamique (couleur carte)
  accentFor(p: PlantVM | null): string {
    const cur = String(p?.currency || '').toUpperCase();
    if (cur === 'EUR') return '#60a5fa';
    if (cur === 'USD') return '#22d3ee';
    if (cur === 'GBP') return '#a78bfa';
    if (cur === 'TND' || cur === 'MAD' || cur === 'DZD') return '#34d399';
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

        const label = this.item()?.code ?? `#${id}`;
        const msg = (typeof backendMsg === 'string' && backendMsg.trim())
          ? backendMsg
          : `Plant "${label}" deleted successfully.`;

        this.toast.success(msg, 6000);
        this.router.navigate(['/plants']);
      },
      error: (e) => {
        const errMsg = e?.error?.message || e?.message || 'Delete failed.';
        this.deleteError.set(errMsg);
        this.deleting.set(false);
        this.toast.error(errMsg);
      }
    });
  }

  trackByWcId(_: number, w: { id: number }) { return w.id; }


}


