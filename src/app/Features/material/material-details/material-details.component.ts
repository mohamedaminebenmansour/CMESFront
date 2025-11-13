// features/materials/material-details/material-details.component.ts
import { Component, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, ActivatedRoute, Router } from '@angular/router';

import { MaterialService } from '../../../core/service/material.service';
import { MaterialVM } from '../../../core/model/classes/material.model';
import { STATUS_LABEL, MATERIAL_TYPE_LABEL, UOM_LABEL } from '../../../core/enum';
import { ToastService } from '../../../core/ui/toast.service';

@Component({
  standalone: true,
  selector: 'app-material-details',
  imports: [CommonModule, RouterModule],
  templateUrl: './material-details.component.html',
  styleUrls: ['./material-details.component.scss']
})
export class MaterialDetailsComponent {
  // DI
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private api    = inject(MaterialService);
  private toast  = inject(ToastService);

  // State
  loading = signal(true);
  error   = signal<string | null>(null);
  item    = signal<MaterialVM | null>(null);

  // route id
  id = signal<number | null>(null);

  // Delete modal state
  confirmOpen = signal(false);
  deleting    = signal(false);
  deleteError = signal<string | null>(null);

  // Title
  title = computed(() => this.item() ? `Material: ${this.item()!.name}` : 'Material details');

  // ---------------- Helpers (labels & UI) ----------------
  statusLabel(v?: string) { return v ? (STATUS_LABEL[v as keyof typeof STATUS_LABEL] ?? v) : '—'; }
  typeLabel(v?: string)   { return v ? (MATERIAL_TYPE_LABEL[v as keyof typeof MATERIAL_TYPE_LABEL] ?? v) : '—'; }
  uomLabel(v?: string)    { return v ? (UOM_LABEL[v as keyof typeof UOM_LABEL] ?? v) : '—'; }

  accentFor(m: MaterialVM | null): string {
    const t = String(m?.type || '').toLowerCase();
    if (t.includes('raw')) return '#22d3ee';
    if (t.includes('semi')) return '#f59e0b';
    if (t.includes('finish') || t.includes('fg')) return '#10b981';
    return '#a78bfa';
  }

  // ---------------- Error extractor (only message) ----------------
  private onlyMessage(e: any): string {
    const body = e?.error ?? e;
    let msg: string =
      body?.Data ?? body?.data ??
      body?.Message ?? body?.message ?? body?.title ??
      body?.error_description ?? body?.error ??
      (typeof body === 'string' ? body : '');
    if (msg) msg = msg.replace(/\r\n/g, ' ').replace(/\s+/g, ' ').trim();
    if (/request validation failed/i.test(msg)) {
      const i = msg.lastIndexOf(':'); if (i !== -1 && i < msg.length - 1) msg = msg.slice(i + 1).trim();
    }
    if (!msg) {
      const errors = body?.Errors ?? body?.errors;
      if (Array.isArray(errors)) msg = errors.filter((x: any) => typeof x === 'string').join('\n');
      else if (errors && typeof errors === 'object') {
        const lines: string[] = [];
        for (const [k, v] of Object.entries(errors)) {
          if (Array.isArray(v)) (v as any[]).forEach(s => typeof s === 'string' && lines.push(`${k}: ${s}`));
          else if (typeof v === 'string') lines.push(`${k}: ${v}`);
        }
        msg = lines.join('\n');
      }
    }
    return msg || 'Request failed.';
  }

  // ---------------- Lifecycle ----------------
  ngOnInit() {
    const raw = this.route.snapshot.paramMap.get('id');
    const id  = raw ? Number(raw) : NaN;
    if (!Number.isFinite(id)) {
      this.error.set('Invalid material id.');
      this.loading.set(false);
      return;
    }
    this.id.set(id);
    this.load(id);
  }

  // ---------------- API ----------------
  load(id: number) {
    this.loading.set(true);
    this.error.set(null);

    this.api.getById(id).subscribe({
      next: (vm) => { this.item.set(vm); this.loading.set(false); },
      error: (e)  => { this.error.set(this.onlyMessage(e)); this.loading.set(false); }
    });
  }

  // ---------------- Navigation ----------------
  back() { this.router.navigate(['/materials']); }

  // ---------------- Delete flow ----------------
  askDelete() {
    this.deleteError.set(null);
    this.confirmOpen.set(true);
  }
  cancelDelete() {
    if (!this.deleting()) this.confirmOpen.set(false);
  }

  confirmDelete() {
    const materialId = this.id();
    if (!materialId) return;

    this.deleting.set(true);
    this.deleteError.set(null);

    this.api.delete(materialId).subscribe({
      next: (backendMsg /* string, grâce à unwrap() */) => {
        this.deleting.set(false);
        this.confirmOpen.set(false);

        // ✅ Affiche EXACTEMENT le message backend (ou fallback)
        const label = this.item()?.name ?? `#${materialId}`;
        const msg = (typeof backendMsg === 'string' && backendMsg.trim())
          ? backendMsg.trim()
          : `Material ${label} deleted successfully.`;

        this.toast.success(msg, 6000);
        this.router.navigate(['/materials']);
      },
      error: (e) => {
        const err = this.onlyMessage(e);
        this.deleteError.set(err);
        this.deleting.set(false);
        this.toast.error(err, 12000);
      }
    });
  }
}
