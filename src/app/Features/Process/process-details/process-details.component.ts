import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, ActivatedRoute, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { take } from 'rxjs/operators';

import { ProcessService } from '../../../core/service/process.service';
import { MaterialService } from '../../../core/service/material.service';
import { ToastService } from '../../../core/ui/toast.service'; // ✅ pour les toasts

type Proc = {
  id: number; code: string; name: string; description?: string | null;
  status: string; processType: string;
  effectiveFrom?: string | Date | null; effectiveTo?: string | Date | null;
  timeUnit: string; currency: string;
  setupTime?: number | null; laborTime?: number | null; stdCycleTime?: number | null;
  setupCost?: number | null; laborCost?: number | null; cycleCost?: number | null;
  createdDate: string | Date; createdBy: string; lastModifiedDate?: string | Date | null; lastModifiedBy?: string | null;
  materialCount?: number; materials?: any[];
};

type MatCard = { id: number; name: string; type: string; status: string; uom: string; };

@Component({
  selector: 'app-process-details',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule], // ✅ FormsModule pour [(ngModel)]
  templateUrl: './process-details.component.html',
  styleUrls: ['./process-details.component.scss']
})
export class ProcessDetailsComponent {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private api = inject(ProcessService);
  private materialsApi = inject(MaterialService);
  private toast = inject(ToastService);

  // ===== Page state =====
  loading = signal<boolean>(false);
  error   = signal<string>('');
  p       = signal<Proc | null>(null);

  // ===== Delete modal state =====
  confirmOpen = signal<boolean>(false);
  deleting    = signal<boolean>(false);
  deleteError = signal<string | null>(null);

  // ===== Materials + pagination =====
  matsLoading = signal<boolean>(false);
  matsError   = signal<string | null>(null);
  matsAll     = signal<MatCard[]>([]);

  matPage     = signal<number>(1);
  matPageSize = signal<number>(6);

  matTotal      = computed(() => this.matsAll().length);
  matTotalPages = computed(() => Math.max(1, Math.ceil(this.matTotal() / this.matPageSize())));
  matPageRows   = computed(() => {
    const start = (this.matPage() - 1) * this.matPageSize();
    return this.matsAll().slice(start, start + this.matPageSize());
  });
  // bornes affichées (évite d’appeler Math dans le template)
  pageStart = computed(() => this.matTotal() ? (this.matPage() - 1) * this.matPageSize() + 1 : 0);
  pageEnd   = computed(() => Math.min(this.matPage() * this.matPageSize(), this.matTotal()));

  matPages = computed(() => {
    const total = this.matTotalPages(); const cur = this.matPage();
    const windowSize = 6;
    let start = Math.max(1, cur - 2);
    let end   = Math.min(total, start + windowSize - 1);
    start     = Math.max(1, end - windowSize + 1);
    return Array.from({ length: end - start + 1 }, (_, i) => start + i);
  });

  matGoTo(p: number){ this.matPage.set(Math.min(Math.max(1, p), this.matTotalPages())); }
  matPrev(){ this.matGoTo(this.matPage() - 1); }
  matNext(){ this.matGoTo(this.matPage() + 1); }
  matOnPageSizeChange(v: string | number){
    const size = Math.max(1, Number(v) || 6);
    this.matPageSize.set(size);
    this.matGoTo(1);
  }
  trackByMat = (_: number, m: MatCard) => m.id;

  // ===== Derived =====
  setupTime  = computed(() => +(this.p()?.setupTime ?? 0));
  laborTime  = computed(() => +(this.p()?.laborTime ?? 0));
  cycleTime  = computed(() => +(this.p()?.stdCycleTime ?? 0));
  totalTimes = computed(() => +(this.setupTime() + this.laborTime() + this.cycleTime()).toFixed(4));

  setupCost  = computed(() => +(this.p()?.setupCost ?? 0));
  laborCost  = computed(() => +(this.p()?.laborCost ?? 0));
  cycleCost  = computed(() => +(this.p()?.cycleCost ?? 0));
  totalCosts = computed(() => +(this.setupCost() + this.laborCost() + this.cycleCost()).toFixed(4));

  costPerTime = computed(() => {
    const t = this.totalTimes();
    if (!t) return null;
    return +(this.totalCosts() / t).toFixed(4);
  });

  timeUnit = computed(() => this.p()?.timeUnit ?? '');
  currency = computed(() => this.p()?.currency ?? '');

  validityLabel = computed(() => {
    const from = this.p()?.effectiveFrom ? new Date(this.p()!.effectiveFrom as any) : null;
    const to   = this.p()?.effectiveTo   ? new Date(this.p()!.effectiveTo as any)   : null;
    if (!from && !to) return '—';
    if (from && !to)  return `From ${from.toISOString().slice(0,10)}`;
    if (!from && to)  return `Until ${to.toISOString().slice(0,10)}`;
    return `${from!.toISOString().slice(0,10)} → ${to!.toISOString().slice(0,10)}`;
  });

  // ===== Lifecycle =====
  ngOnInit() {
    const id = +(this.route.snapshot.paramMap.get('id') || 0);
    if (!id) { this.error.set('Invalid process id.'); return; }
    this.fetch(id);
  }

  private fetch(id: number) {
    this.loading.set(true);
    this.error.set('');
    this.api.getById(id, true).pipe(take(1)).subscribe({
      next: (vm: any) => {
        const data: Proc = {
          id: vm.id,
          code: vm.code, name: vm.name, description: vm.description ?? null,
          status: vm.statusLabel ?? vm.status ?? '—',
          processType: vm.processTypeLabel ?? vm.processType ?? '—',
          timeUnit: vm.timeUnitLabel ?? vm.timeUnit ?? '—',
          currency: vm.currencyLabel ?? vm.currency ?? '—',
          effectiveFrom: vm.effectiveFrom ?? null,
          effectiveTo: vm.effectiveTo ?? null,
          setupTime: +(vm.setupTime ?? 0),
          laborTime: +(vm.laborTime ?? 0),
          stdCycleTime: +(vm.stdCycleTime ?? 0),
          setupCost: +(vm.setupCost ?? 0),
          laborCost: +(vm.laborCost ?? 0),
          cycleCost: +(vm.cycleCost ?? 0),
          createdDate: vm.createdAt ?? vm.createdDate,
          createdBy: vm.createdBy,
          lastModifiedDate: vm.updatedAt ?? vm.lastModifiedDate ?? null,
          lastModifiedBy: vm.updatedBy ?? vm.lastModifiedBy ?? null,
          materialCount: vm.materialCount ?? (vm.materials?.length || 0),
          materials: vm.materials ?? []
        };
        this.p.set(data);
        this.loading.set(false);
        this.loadMaterialsForProcess(data);
      },
      error: (e) => {
        this.loading.set(false);
        this.error.set(e?.message || 'Failed to load process.');
      }
    });
  }

  private loadMaterialsForProcess(proc: Proc) {
    this.matsError.set(null);
    this.matsLoading.set(true);

    const raw = Array.isArray(proc.materials) ? proc.materials : [];
    const mappedFromProc = raw.map((m: any): MatCard => ({
      id: Number(m?.id ?? 0),
      name: String(m?.materialName ?? m?.name ?? '—'),
      type: String(m?.materialType ?? m?.type ?? '—'),
      status: String(m?.materialStatus ?? m?.status ?? '—'),
      uom: String(m?.baseUnitOfMeasurement ?? m?.uom ?? m?.unitOfMeasure ?? '—')
    }));

    if (mappedFromProc.length) {
      this.matsAll.set(mappedFromProc);
      this.matsLoading.set(false);
      this.matGoTo(1);
      return;
    }

    this.materialsApi.getAll().pipe(take(1)).subscribe({
      next: (vms: any[]) => {
        const list = (vms || [])
          .filter(vm => (vm?.processCode ?? vm?.process ?? '') === proc.code)
          .map((vm): MatCard => ({
            id: Number(vm?.id ?? 0),
            name: String(vm?.name ?? vm?.materialName ?? '—'),
            type: String(vm?.type ?? vm?.materialType ?? '—'),
            status: String(vm?.status ?? vm?.materialStatus ?? '—'),
            uom: String(vm?.uom ?? vm?.baseUnitOfMeasurement ?? '—'),
          }));
        this.matsAll.set(list);
        this.matsLoading.set(false);
        this.matGoTo(1);
      },
      error: (e) => {
        this.matsError.set(e?.message || 'Failed to load materials.');
        this.matsAll.set([]);
        this.matsLoading.set(false);
      }
    });
  }

  // ===== Delete flow =====
  askDelete(){ this.deleteError.set(null); this.confirmOpen.set(true); }
  cancelDelete(){ if (!this.deleting()) this.confirmOpen.set(false); }
  confirmDelete(){
    const id = this.p()?.id; if (!id) return;
    this.deleting.set(true);
    this.deleteError.set(null);

    this.api.delete(id).pipe(take(1)).subscribe({
      next: (backendMsg) => {
        this.deleting.set(false);
        this.confirmOpen.set(false);
        const label = this.p()?.code ?? `#${id}`;
        const msg = (typeof backendMsg === 'string' && backendMsg.trim())
          ? backendMsg
          : `Process "${label}" deleted successfully.`;
        this.toast.success(msg, 6000);
        this.router.navigate(['/processes']);
      },
      error: (e) => {
        const errMsg = e?.error?.message || e?.message || 'Delete failed.';
        this.deleteError.set(errMsg);
        this.deleting.set(false);
        this.toast.error(errMsg);
      }
    });
  }

  // Raccourci d’unité de temps utilisé par le template
unitShort(u?: string | null): string {
  const s = (u ?? '').toLowerCase().trim();
  if (!s) return '';
  if (s.includes('millisecond')) return 'ms';
  if (s.includes('second'))      return 's';
  if (s.includes('minute'))      return 'min';
  if (s.includes('hour'))        return 'h';
  if (s.includes('day'))         return 'd';
  if (s.includes('week'))        return 'wk';
  if (s.includes('month'))       return 'mo';
  if (s.includes('year'))        return 'y';
  return u as string; // par défaut, renvoie la valeur d’origine
}


  // ===== Utils =====
  toIso(v: any): string | null {
    if (!v) return null;
    const d = v instanceof Date ? v : new Date(v);
    return isNaN(d.getTime()) ? null : d.toISOString();
  }
  back(){ this.router.navigate(['/processes']); }
  
  edit() {
  const id = this.p()?.id;
  if (!id) return;
  this.router.navigate(['/edit-process', id]);
}
  refresh(){ if (this.p()?.id) this.fetch(this.p()!.id); }
}
