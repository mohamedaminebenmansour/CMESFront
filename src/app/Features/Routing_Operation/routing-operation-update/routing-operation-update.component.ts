import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';

import { ToastService } from '../../../core/ui/toast.service';
import { RoutingOperationService, UpdateRoutingOperationPayload } from '../../../core/service/routing-operation.service';
import { WorkCenterService } from '../../../core/service/work-center.service';
import { RoutingOperationVM } from '../../../core/model/classes/routing-operation.model';

// Enums + labels
import {
  TimeUnit,
  UnitOfMeasure,
  TIME_UNIT_LABEL,
  UOM_LABEL
} from '../../../core/enum';

type Opt<T> = { label: string; value: T };

@Component({
  standalone: true,
  selector: 'app-routing-operation-update',
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  templateUrl: './routing-operation-update.component.html',
  styleUrls: ['./routing-operation-update.component.scss']
})
export class RoutingOperationUpdateComponent {
  // DI
  private fb     = inject(FormBuilder);
  private route  = inject(ActivatedRoute);
  private router = inject(Router);
  private api    = inject(RoutingOperationService);
  private wcApi  = inject(WorkCenterService);
  private toast  = inject(ToastService);

  // State
  loading   = signal(false);
  submitted = false;
  id        = signal<number | null>(null);
  item      = signal<RoutingOperationVM | null>(null);
  error     = signal<string | null>(null);

  // Options
  workCenterOptions: Opt<string>[] = [];

  timeUnitOptions: Opt<TimeUnit>[] = Object
    .keys(TimeUnit)
    .filter(k => isNaN(Number(k)))
    .map(k => {
      const val = (TimeUnit as any)[k] as TimeUnit;
      return { value: val, label: TIME_UNIT_LABEL?.[val as keyof typeof TIME_UNIT_LABEL] ?? k };
    });

  unitOfMeasureOptions: Opt<UnitOfMeasure>[] = Object
    .keys(UnitOfMeasure)
    .filter(k => isNaN(Number(k)))
    .map(k => {
      const val = (UnitOfMeasure as any)[k] as UnitOfMeasure;
      return { value: val, label: UOM_LABEL?.[val as keyof typeof UOM_LABEL] ?? k };
    });

  // Titre
  title = computed(() => `Update Routing Operation`);

  // ===== Helpers de coercition enum =====
  private coerceEnumValue<T>(en: any, v: any): T {
    if (v == null) return v as T;
    if (typeof v === 'number') return v as T;
    const s = String(v).trim();

    for (const k of Object.keys(en)) {
      if (isNaN(Number(k)) && k.toLowerCase() === s.toLowerCase()) {
        return en[k] as T;
      }
    }
    for (const k of Object.keys(en)) {
      if (en[k] === s) return en[k] as T;
    }
    return v as T;
  }
  private coerceTimeUnit(v: any): TimeUnit { return this.coerceEnumValue<TimeUnit>(TimeUnit, v); }
  private coerceUom(v: any): UnitOfMeasure { return this.coerceEnumValue<UnitOfMeasure>(UnitOfMeasure, v); }

  // ===== Form =====
  form = this.fb.group({
    id:              [{ value: 0, disabled: true }],
    code:            [{ value: '', disabled: true }, [Validators.required, Validators.maxLength(200)]], // <— AJOUTÉ
    routingCode:     [{ value: '', disabled: true }, [Validators.required, Validators.maxLength(200)]],
    operationNumber: [{ value: '', disabled: true }, [Validators.required, Validators.maxLength(50)]],
    plantCode:       [{ value: '', disabled: true }, [Validators.required, Validators.maxLength(20)]],

    workCenterName:  ['', [Validators.required, Validators.maxLength(200)]],
    description:     ['', [Validators.maxLength(500)]],
    sequence:        [1,  [Validators.required, Validators.min(1)]],

    setupTime:       [0,  [Validators.required, Validators.min(0)]],
    machineTime:     [0,  [Validators.required, Validators.min(0)]],
    laborTime:       [0,  [Validators.required, Validators.min(0)]],

    timeUnit:        [null as TimeUnit | null, [Validators.required]],
    baseQuantity:    [0,  [Validators.required, Validators.min(0)]],
    unitOfMeasure:   [null as UnitOfMeasure | null, [Validators.required]],
  });

  /** Snapshot pour reset */
  loaded: RoutingOperationVM | null = null;

  // ===== Lifecycle =====
  ngOnInit() {
    // Charger les WorkCenters
    this.wcApi.getNames().subscribe({
      next: (list) => {
        const arr = Array.isArray(list) ? list : [];
        this.workCenterOptions = arr.map(n => ({ value: n, label: n }));
      },
      error: () => { this.workCenterOptions = []; }
    });

    const raw = this.route.snapshot.paramMap.get('id');
    const id  = raw ? Number(raw) : NaN;
    if (!Number.isFinite(id)) {
      this.toast.error('Invalid operation id.');
      this.cancel();
      return;
    }
    this.id.set(id);
    this.fetch(id);
  }

  // ===== API load =====
  private fetch(id: number) {
  this.loading.set(true);
  this.api.getById(id).subscribe({
    next: (vm) => {
      this.loaded = vm;
      this.item.set(vm);

      const wc = (vm.workCenterName ?? '').trim();
      if (wc && !this.workCenterOptions.some(o => o.value === wc)) {
        this.workCenterOptions = [{ value: wc, label: wc }, ...this.workCenterOptions];
      }

      this.form.reset({
        id:              vm.id,
        code:            vm.code || '',
        routingCode:     vm.routingCode || '',
        operationNumber: vm.operationNumber || '',
        plantCode:       vm.plantCode || '',

        workCenterName:  wc,                    // <- sera maintenant présent dans les options
        description:     vm.description || '',
        sequence:        vm.sequence ?? 1,
        setupTime:       vm.setupTime ?? 0,
        machineTime:     vm.machineTime ?? 0,
        laborTime:       vm.laborTime ?? 0,
        timeUnit:        this.coerceTimeUnit(vm.timeUnit),
        baseQuantity:    vm.baseQuantity ?? 0,
        unitOfMeasure:   this.coerceUom((vm as any).uom ?? (vm as any).unitOfMeasure),
      }, { emitEvent: false });

      this.loading.set(false);
    },
      error: (e) => {
        this.loading.set(false);
        this.toast.error(this.onlyMessage(e));
        this.cancel();
      }
    });
  }

  // ===== UI helpers =====
  hasErr(k: keyof typeof this.form.controls) {
    const c = this.form.get(k as string);
    return !!c && c.invalid && (this.submitted || c.dirty || c.touched);
  }

  get globalErrors(): string[] {
    if (!this.submitted || this.form.valid) return [];
    const f = this.form.controls;
    const msgs: string[] = [];

    if (f['workCenterName']?.errors?.['required'])  msgs.push('WorkCenterName is required.');
    if (f['workCenterName']?.errors?.['maxlength']) msgs.push('WorkCenterName must be ≤ 200 characters.');
    if (f['description']?.errors?.['maxlength'])    msgs.push('Description must be ≤ 500 characters.');

    if (f['sequence']?.errors)      msgs.push('Sequence must be > 0.');
    if (f['setupTime']?.errors)     msgs.push('SetupTime must be ≥ 0.');
    if (f['machineTime']?.errors)   msgs.push('MachineTime must be ≥ 0.');
    if (f['laborTime']?.errors)     msgs.push('LaborTime must be ≥ 0.');
    if (f['baseQuantity']?.errors)  msgs.push('BaseQuantity must be ≥ 0.');
    if (f['timeUnit']?.errors)      msgs.push('TimeUnit is required.');
    if (f['unitOfMeasure']?.errors) msgs.push('UnitOfMeasure is required.');

    return msgs;
  }

  // ===== Actions =====
  save() {
    this.submitted = true;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.toast.warning('Please review the highlighted fields.');
      return;
    }
    const id = this.id(); if (!id) return;

    this.loading.set(true);
    const raw = this.form.getRawValue(); // inclut disabled

    const payload: UpdateRoutingOperationPayload = {
      id,
      // immuables
      code:            String(raw.code ?? '').trim(),             // <— AJOUTÉ
      routingCode:     String(raw.routingCode ?? '').trim(),
      operationNumber: String(raw.operationNumber ?? '').trim(),
      plantCode:       String(raw.plantCode ?? '').trim(),

      // modifiables
      workCenterName:  String(raw.workCenterName ?? '').trim(),
      description:     (raw.description ?? '').trim() || null,
      sequence:        Number(raw.sequence ?? 0),

      setupTime:       Number(raw.setupTime ?? 0),
      machineTime:     Number(raw.machineTime ?? 0),
      laborTime:       Number(raw.laborTime ?? 0),

      timeUnit:        raw.timeUnit as TimeUnit,
      baseQuantity:    Number(raw.baseQuantity ?? 0),
      unitOfMeasure:   raw.unitOfMeasure as UnitOfMeasure,
    };

    this.api.update(payload).subscribe({
      next: (res) => {
        this.loading.set(false);
        const msg = (typeof res === 'string' && res.trim())
          ? res
          : `Routing Operation "${payload.operationNumber}" updated successfully.`;
        this.toast.success(msg, 6000);
        this.router.navigate(['/routing-operation', id]); // détail
      },
      error: (e) => {
        this.loading.set(false);
        this.toast.error(this.onlyMessage(e), 15000);
      }
    });
  }

  resetToLoaded() {
    if (!this.loaded) return;
    const vm = this.loaded;
    this.form.reset({
      id:              vm.id,
      code:            vm.code || '',                               // <— AJOUTÉ
      routingCode:     vm.routingCode || '',
      operationNumber: vm.operationNumber || '',
      plantCode:       vm.plantCode || '',

      workCenterName:  vm.workCenterName || '',
      description:     vm.description || '',
      sequence:        vm.sequence ?? 1,

      setupTime:       vm.setupTime ?? 0,
      machineTime:     vm.machineTime ?? 0,
      laborTime:       vm.laborTime ?? 0,

      timeUnit:        this.coerceTimeUnit(vm.timeUnit),
      baseQuantity:    vm.baseQuantity ?? 0,
      unitOfMeasure:   this.coerceUom((vm as any).uom ?? (vm as any).unitOfMeasure),
    });
    this.submitted = false;
  }

  cancel() {
    const id = this.id();
    if (id) this.router.navigate(['/routing-operation', id]);
    else this.router.navigate(['/routing-operations']);
  }

  // ===== Messages API =====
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
