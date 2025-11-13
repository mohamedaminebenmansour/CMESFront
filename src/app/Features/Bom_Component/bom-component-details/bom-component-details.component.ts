import { Component, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';

import { BomComponentService } from '../../../core/service/bom-component.service';
import { BomComponentVM } from '../../../core/model/classes/bom-component.model';
import { UOM_LABEL } from '../../../core/enum';
import { ToastService } from '../../../core/ui/toast.service';

@Component({
  standalone: true,
  selector: 'app-bom-component-details',
  imports: [CommonModule, RouterModule],
  templateUrl: './bom-component-details.component.html',
  styleUrls: ['./bom-component-details.component.scss'],
})
export class BomComponentDetailsComponent {
  // DI
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private api    = inject(BomComponentService);
  private toast  = inject(ToastService);

  // State
  loading = signal(true);
  error   = signal<string | null>(null);
  item    = signal<BomComponentVM | null>(null);

  // route id
  id = signal<number | null>(null);

  // Delete modal state
  confirmOpen = signal(false);
  deleting    = signal(false);
  deleteError = signal<string | null>(null);

  // Title
  title = computed(() => {
    const c = this.item();
    return c ? `BOM Component: ${c.componentNumber}` : 'BOM Component details';
  });

  // Lifecycle
  ngOnInit() {
    const raw = this.route.snapshot.paramMap.get('id');
    const id  = raw ? Number(raw) : NaN;

    if (!Number.isFinite(id)) {
      this.error.set('Invalid component id.');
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
      next: (dto) => {
        const vm = BomComponentVM.fromDto(dto);
        this.item.set(vm);
        this.loading.set(false);
      },
      error: (e) => {
        const msg = e?.error?.message || e?.message || 'Failed to load component.';
        this.error.set(msg);
        this.loading.set(false);
      },
    });
  }

  // Navigation
  back() {
    // vers la liste des composants ; ajuste si ta route diffère
    this.router.navigate(['/bom-components']);
  }

  // Labels
  uomLabel(v?: keyof typeof UOM_LABEL) { return v != null ? (UOM_LABEL[v] ?? v) : '—'; }

  // Accent dynamique (selon disponibilité d’un matériau / parent)
  accentFor(c: BomComponentVM | null): string {
    if (!c) return '#2dd4bf';
    if (c.material?.name) return '#2dd4bf';     // teal pour matériel direct
    if (c.subComponentNumber) return '#fb7185'; // coral si sous-composant
    return '#a78bfa';                            // violet fallback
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

        const label = this.item()?.componentNumber ?? `#${id}`;
        const msg = (typeof backendMsg === 'string' && backendMsg.trim())
          ? backendMsg
          : `Component ${label} deleted successfully.`;

        this.toast.success(msg, 6000);
        this.router.navigate(['/bom-components']);
      },
      error: (e) => {
        const err = e?.error?.message || e?.message || 'Delete failed.';
        this.deleteError.set(err);
        this.deleting.set(false);
        this.toast.error(err);
      }
    });
  }
}
