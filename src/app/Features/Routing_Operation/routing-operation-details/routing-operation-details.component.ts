import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';

import { RoutingOperationService } from '../../../core/service/routing-operation.service';
import { RoutingOperationVM } from '../../../core/model/classes/routing-operation.model';
import { TimeUnit } from '../../../core/enum';
import { ToastService } from '../../../core/ui/toast.service';

@Component({
  standalone: true,
  selector: 'app-routing-operation-details',
  imports: [CommonModule, RouterModule],
  templateUrl: './routing-operation-details.component.html',
  styleUrls: ['./routing-operation-details.component.scss'],
})
export class RoutingOperationDetailsComponent {
  // DI
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private api    = inject(RoutingOperationService);
  private toast  = inject(ToastService);

  // State
  loading = signal(true);
  error   = signal<string | null>(null);
  item    = signal<RoutingOperationVM | null>(null);

  // id from route
  id = signal<number | null>(null);

  // Delete modal
  confirmOpen = signal(false);
  deleting    = signal(false);
  deleteError = signal<string | null>(null);

  // Title
  title = computed(() => {
    const it = this.item();
    return it ? `Routing Operation: ${it.operationNumber}` : 'Routing Operation details';
  });

  // Lifecycle
  ngOnInit() {
    const raw = this.route.snapshot.paramMap.get('id');
    const id  = raw ? Number(raw) : NaN;

    if (!Number.isFinite(id)) {
      this.error.set('Invalid operation id.');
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
      next: (vm) => {
        // vm est déjà un RoutingOperationVM (map dans le service)
        this.item.set(vm);
        this.loading.set(false);
      },
      error: (e) => {
        const msg = e?.error?.message || e?.message || 'Failed to load routing operation.';
        this.error.set(msg);
        this.loading.set(false);
      },
    });
  }

  // Navigation
  back() {
    const rc = this.item()?.code || this.item()?.routingCode || '';
    if (rc) {
      this.router.navigate(['/routing-operations'], { queryParams: { routingCode: rc } });
    } else {
      this.router.navigate(['/routing-operations']);
    }
  }

  edit() {
    const id = this.id();
    if (!id) return;
    this.router.navigate(['/edit-routing-operation', id]);
  }

  // Helpers UI
  unitShort(u: TimeUnit | string): string {
    const s = String(u).toLowerCase();
    if (s.includes('second')) return 's';
    if (s.includes('minute')) return 'min';
    if (s.includes('hour'))   return 'h';
    return String(u);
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

        const label = this.item()?.operationNumber ?? `#${id}`;
        const msg = (typeof backendMsg === 'string' && backendMsg.trim())
          ? backendMsg
          : `Operation ${label} deleted successfully.`;

        this.toast.success(msg, 6000);

        const rc = this.item()?.code || this.item()?.routingCode || '';
        if (rc) this.router.navigate(['/routing-operations'], { queryParams: { routingCode: rc } });
        else    this.router.navigate(['/routing-operations'] );
      },
      error: (e) => {
        const err = e?.error?.message || e?.message || 'Delete failed.';
        this.deleteError.set(err);
        this.deleting.set(false);
        this.toast.error(err);
      }
    });
  }


  calcTimePerUnit(op: RoutingOperationVM): number {
  // 1) si le VM fournit déjà timePerUnit, on s'en sert
  const anyOp: any = op as any;
  const provided = Number(anyOp.timePerUnit);
  if (!Number.isNaN(provided) && Number.isFinite(provided) && provided > 0) {
    return +provided.toFixed(4);
  }

  // 2) sinon, on estime: (setup + machine + labor) / baseQty (si > 0)
  const setup   = +op.setupTime   || 0;
  const machine = +op.machineTime || 0;
  const labor   = +op.laborTime   || 0;
  const total   = setup + machine + labor;

  const bq = +op.baseQuantity || 0;
  const perUnit = bq > 0 ? total / bq : total; // si baseQuantity==0, on affiche total
  return +perUnit.toFixed(4);
}

}
