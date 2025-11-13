import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators, AbstractControl, ValidationErrors } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';

import { ToastService } from '../../../core/ui/toast.service';
import {
  Usage, USAGE_OPTIONS, USAGE_LABEL,
  RoutingStatus, ROUTING_STATUS_OPTIONS, ROUTING_STATUS_LABEL,
  UnitOfMeasure, UOM_OPTIONS, UOM_LABEL            // ✅ unit imports
} from '../../../core/enum';

import { RoutingService, UpdateRoutingPayload } from '../../../core/service/routing.service';
import { RoutingVM } from '../../../core/model/classes/routing.model';

/* --------- Helpers --------- */
type Opt<T> = { label: string; value: T };

// datetime-local helper ("yyyy-MM-ddTHH:mm")
const toLocalInput = (v?: string | Date | null): string => {
  if (!v) return '';
  const d = (v instanceof Date) ? v : new Date(v);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

@Component({
  standalone: true,
  selector: 'app-routing-update',
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  templateUrl: './routing-update.component.html',
  styleUrls: ['./routing-update.component.scss']
})
export class RoutingUpdateComponent {
  private fb     = inject(FormBuilder);
  private route  = inject(ActivatedRoute);
  private router = inject(Router);
  private api    = inject(RoutingService);
  private toast  = inject(ToastService);

  loading   = signal(false);
  submitted = false;
  id        = signal<number | null>(null);

  private loaded: RoutingVM | null = null;
  title = computed(() => `Update Routing`);

  /* ---------- Options ---------- */
  usageOptions: Opt<Usage>[] =
    USAGE_OPTIONS.map(v => ({ value: v, label: USAGE_LABEL[v] ?? String(v) }));

  statusOptions: Opt<RoutingStatus>[] =
    ROUTING_STATUS_OPTIONS.map(v => ({ value: v, label: ROUTING_STATUS_LABEL[v] ?? String(v) }));

  // ✅ Unit options + label
  unitOptions = UOM_OPTIONS as UnitOfMeasure[];
  unitLabel = (u: UnitOfMeasure) => UOM_LABEL[u] ?? String(u);

  /* ---------- Form ---------- */
  form = this.fb.group({
    // Locked fields
    id:           [{ value: 0,  disabled: true }],
    code:         [{ value: '', disabled: true }, [Validators.required, Validators.maxLength(200)]],
    materialName: [{ value: '', disabled: true }, [Validators.required, Validators.maxLength(200)]],
    plantCode:    [{ value: '', disabled: true }, [Validators.required, Validators.maxLength(20)]],
    isMainRouting:[{ value: false, disabled: true }],

    // Editable
    description: ['',[Validators.maxLength(500)]],
    usage:  [null as any as Usage, [Validators.required]],
    status: [null as any as RoutingStatus, [Validators.required]],
    fromLotSize: [0, [Validators.required, Validators.min(0)]],
    toLotSize:   [0, [Validators.required, Validators.min(0)]],

    // ✅ Unit (required)
    unit: [null as any as UnitOfMeasure, [Validators.required]],

    // Dates (strings for datetime-local)
    validFromUtc: ['', [Validators.required]],
    validToUtc:   [''],
  }, {
    validators: [RoutingUpdateComponent.validateLotSize, RoutingUpdateComponent.validateDates]
  });

  /* ---------- Cross-field validators ---------- */
  static validateLotSize(g: AbstractControl): ValidationErrors | null {
    const from = Number(g.get('fromLotSize')?.value ?? 0);
    const to   = Number(g.get('toLotSize')?.value ?? 0);
    return (from >= 0 && to >= from) ? null : { lotSize: true };
  }
  static validateDates(g: AbstractControl): ValidationErrors | null {
    const from = g.get('validFromUtc')?.value as string;
    const to   = g.get('validToUtc')?.value as string | null;
    if (!from || !to) return null;
    const f = new Date(from);
    const t = new Date(to);
    return f < t ? null : { dateOrder: true };
  }

  /* ---------- Lifecycle ---------- */
  ngOnInit() {
    const raw = this.route.snapshot.paramMap.get('id');
    const id = raw ? Number(raw) : NaN;
    if (!Number.isFinite(id) || id <= 0) {
      this.toast.error('A valid Routing Id is required.');
      this.cancel();
      return;
    }
    this.id.set(id);
    this.fetch(id);
  }

  private fetch(id: number) {
    this.loading.set(true);
    this.api.getById(id, true).subscribe({
      next: (vm: RoutingVM) => {
        this.loaded = vm;
        this.form.reset({
          id: vm.id,
          code: vm.code ?? '',
          materialName: vm.materialName ?? '',
          plantCode: vm.plantCode ?? '',
          isMainRouting: !!vm.isMainRouting,

          description: vm.description ?? '',
          usage: vm.usage as Usage,
          status: vm.status as RoutingStatus,
          fromLotSize: vm.fromLotSize ?? 0,
          toLotSize: vm.toLotSize ?? 0,

          // ✅ map unit from VM
          unit: vm.unit as UnitOfMeasure,

          validFromUtc: toLocalInput(vm.validFrom ?? null),
          validToUtc:   toLocalInput(vm.validTo   ?? null),
        }, { emitEvent: false });

        ['id','code','materialName','plantCode','isMainRouting'].forEach(k =>
          this.form.get(k)?.disable({ emitEvent: false })
        );

        this.form.markAsPristine();
        this.submitted = false;
        this.loading.set(false);
      },
      error: (e) => {
        this.loading.set(false);
        this.toast.error(this.onlyMessage(e));
        this.cancel();
      }
    });
  }

  /* ---------- UI helpers ---------- */
  hasErr(key: keyof typeof this.form.controls) {
    const c = this.form.get(key as string);
    return !!c && c.invalid && (this.submitted || c.dirty || c.touched);
  }

  get globalErrors(): string[] {
    if (!this.submitted || this.form.valid) return [];
    const f = this.form;
    const msgs: string[] = [];

    if (f.get('code')?.errors?.['required'])      msgs.push('Code is required.');
    if (f.get('code')?.errors?.['maxlength'])     msgs.push('Code must be ≤ 200 characters.');
    if (f.get('materialName')?.errors?.['required'])  msgs.push('MaterialName is required.');
    if (f.get('materialName')?.errors?.['maxlength']) msgs.push('MaterialName must be ≤ 200 characters.');
    if (f.get('plantCode')?.errors?.['required']) msgs.push('PlantCode is required.');
    if (f.get('plantCode')?.errors?.['maxlength'])msgs.push('PlantCode must be ≤ 20 characters.');
    if (f.get('description')?.errors?.['maxlength']) msgs.push('Description must be ≤ 500 characters.');
    if (f.get('usage')?.errors?.['required'])        msgs.push('Usage must be selected.');
    if (f.get('status')?.errors?.['required'])       msgs.push('Status must be selected.');
    if (f.get('unit')?.errors?.['required'])         msgs.push('Unit is required.');  // ✅

    if (f.get('fromLotSize')?.errors?.['min'] || f.get('toLotSize')?.errors?.['min'] || f.errors?.['lotSize'])
      msgs.push('FromLotSize must be ≥ 0 and ToLotSize ≥ FromLotSize.');

    if (f.get('validFromUtc')?.errors?.['required']) msgs.push('ValidFromUtc is required.');
    if (f.errors?.['dateOrder']) msgs.push('ValidFromUtc must be strictly earlier than ValidToUtc.');

    return Array.from(new Set(msgs));
  }

  /* ---------- Actions ---------- */
  save() {
    this.submitted = true;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.toast.warning('Please review the highlighted fields.');
      return;
    }
    const id = this.id(); if (!id) return;

    const raw = this.form.getRawValue();

    // Guard: keep isMainRouting unchanged even if someone fiddles the DOM
    if (this.loaded && raw.isMainRouting !== this.loaded.isMainRouting) {
      this.toast.error('“Is main routing” is fixed because changing it would change the routing code.');
      this.form.patchValue({ isMainRouting: this.loaded.isMainRouting }, { emitEvent: false });
      this.form.get('isMainRouting')?.disable({ emitEvent: false });
      return;
    }

    const payload: UpdateRoutingPayload = {
      id,
      code: (raw.code ?? '').trim(),
      description: raw.description?.trim() || null,
      materialName: (raw.materialName ?? '').trim(),
      plantCode: (raw.plantCode ?? '').trim(),
      usage: raw.usage as Usage,
      status: raw.status as RoutingStatus,

      fromLotSize: Number(raw.fromLotSize ?? 0),
      toLotSize:   Number(raw.toLotSize   ?? 0),

      // ✅ send unit to backend
      unit: raw.unit as UnitOfMeasure,

      isMainRouting: !!raw.isMainRouting,

      validFromUtc: raw.validFromUtc ? new Date(raw.validFromUtc) : new Date(),
      validToUtc:   raw.validToUtc   ? new Date(raw.validToUtc)   : null
    };

    this.loading.set(true);
    this.api.update(payload).subscribe({
      next: (res) => {
        this.loading.set(false);
        const msg = (typeof res === 'string' && res.trim())
          ? res
          : `Routing “${payload.code}” updated successfully.`;
        this.toast.success(msg, 6000);
        this.router.navigate(['/routings', id]);
      },
      error: (e) => {
        this.loading.set(false);
        this.toast.error(this.onlyMessage(e), 15000);
      }
    });
  }

  resetToLoaded() {
    const vm = this.loaded; if (!vm) return;

    this.form.reset({
      id: vm.id,
      code: vm.code ?? '',
      materialName: vm.materialName ?? '',
      plantCode: vm.plantCode ?? '',
      isMainRouting: !!vm.isMainRouting,

      description: vm.description ?? '',
      usage: vm.usage as Usage,
      status: vm.status as RoutingStatus,
      fromLotSize: vm.fromLotSize ?? 0,
      toLotSize: vm.toLotSize ?? 0,

      // ✅ unit back to original
      unit: vm.unit as UnitOfMeasure,

      validFromUtc: toLocalInput(vm.validFrom ?? null),
      validToUtc:   toLocalInput(vm.validTo   ?? null),
    }, { emitEvent: false });

    ['id','code','materialName','plantCode','isMainRouting'].forEach(k =>
      this.form.get(k)?.disable({ emitEvent: false })
    );

    this.form.markAsPristine();
    this.submitted = false;
  }

  cancel() {
    const id = this.id();
    if (id) this.router.navigate(['/routings', id]);
    else this.router.navigate(['/routings']);
  }

  /* ---------- Backend message cleanup ---------- */
  private onlyMessage(e: any): string {
    const body = e?.error ?? e;
    let msg: string =
      (typeof body?.Message === 'string' && body.Message) ||
      (typeof body?.message === 'string' && body.message) ||
      (typeof body?.title === 'string' && body.title) ||
      (typeof body?.error_description === 'string' && body.error_description) ||
      (typeof body?.error === 'string' && body.error) ||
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
}
