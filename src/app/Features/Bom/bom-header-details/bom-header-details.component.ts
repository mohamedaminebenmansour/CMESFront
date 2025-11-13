// features/bom-headers/bom-header-details/bom-header-details.component.ts
import { Component, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, ActivatedRoute, Router } from '@angular/router';

import { BomHeaderService } from '../../../core/service/bom-header.service';
import { BomHeaderVM } from '../../../core/model/classes/bom-header.model';
import { STATUS_LABEL, UOM_LABEL, BOM_VARIANT_LABEL } from '../../../core/enum';
import { ToastService } from '../../../core/ui/toast.service'; // ⟵ AJOUT

@Component({
  standalone: true,
  selector: 'app-bom-header-details',
  imports: [CommonModule, RouterModule],
  templateUrl: './bom-header-details.component.html',
  styleUrls: ['./bom-header-details.component.scss']
})
export class BomHeaderDetailsComponent {
  // DI
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private api    = inject(BomHeaderService);
  private toast  = inject(ToastService);          // ⟵ AJOUT

  // State
  loading = signal(true);
  error   = signal<string | null>(null);
  item    = signal<BomHeaderVM | null>(null);

  // route id
  id = signal<number | null>(null);

  // Delete modal state
  confirmOpen = signal(false);
  deleting    = signal(false);
  deleteError = signal<string | null>(null);

  // Title
  title = computed(() => {
    const b = this.item();
    return b ? `BOM Header: ${b.bomNumber}` : 'BOM Header details';
  });

  // Lifecycle
  ngOnInit() {
    const raw = this.route.snapshot.paramMap.get('id');
    const id  = raw ? Number(raw) : NaN;

    if (!Number.isFinite(id)) {
      this.error.set('Invalid BOM id.');
      this.loading.set(false);
      return;
    }

    this.id.set(id);
    this.load(id);
  }

  // API
  load(id: number) {
    this.loading.set(true);
    this.error.set(null);

    this.api.getById(id).subscribe({
      next: vm => { this.item.set(vm); this.loading.set(false); },
      error: e  => {
        const msg = e?.error?.message || e?.message || 'Failed to load BOM header.';
        this.error.set(msg);
        this.loading.set(false);
      }
    });
  }

  // Navigation
  back() { this.router.navigate(['/bom-headers']); }

  // Labels
  statusLabel(v?: keyof typeof STATUS_LABEL)  { return v != null ? (STATUS_LABEL[v] ?? v) : '—'; }
  uomLabel(v?: keyof typeof UOM_LABEL)        { return v != null ? (UOM_LABEL[v] ?? v) : '—'; }
  variantLabel(v?: keyof typeof BOM_VARIANT_LABEL) { return v != null ? (BOM_VARIANT_LABEL[v] ?? v) : '—'; }

  // Accent par variante
  accentFor(b: BomHeaderVM | null): string {
    const v = String(b?.variant || '').toLowerCase();
    if (v.includes('principal'))   return '#2dd4bf'; // teal
    if (v.includes('alternative')) return '#fb7185'; // coral
    return '#a78bfa'; // violet (fallback)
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

        const label = this.item()?.bomNumber ?? `#${id}`;
        const msg = (typeof backendMsg === 'string' && backendMsg.trim())
          ? backendMsg
          : `BOM ${label} deleted successfully.`;

        // ✅ même pattern que MaterialUpdate: toast + navigation
        this.toast.success(msg, 6000);
        this.router.navigate(['/bom-headers']);
      },
      error: (e) => {
        const errMsg = e?.error?.message || e?.message || 'Delete failed.';
        this.deleteError.set(errMsg);
        this.deleting.set(false);
        this.toast.error(errMsg);
      }
    });
  }
}
