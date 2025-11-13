// src/app/Features/Work_Center/work-center-update/work-center-update.component.ts
import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { HttpClient } from '@angular/common/http';

import { ToastService } from '../../../core/ui/toast.service';
import {
  WORK_CENTER_CATEGORY_OPTIONS, WORK_CENTER_CATEGORY_LABEL, WorkCenterCategory,
  WORK_CENTER_TIME_CATEGORY_OPTIONS, WORK_CENTER_TIME_CATEGORY_LABEL, WorkCenterTimeCategory,
  TIME_UNIT_OPTIONS, TIME_UNIT_LABEL, TimeUnit,
  CURRENCY_OPTIONS, CURRENCY_LABEL, Currency,
  STATUS_OPTIONS, STATUS_LABEL, Status,
  WORK_CENTER_FUNCTIONALITY_OPTIONS, WORK_CENTER_FUNCTIONALITY_LABEL, WorkCenterFunctionality,
} from '../../../core/enum';

import { WorkCenterService, UpdateWorkCenterPayload } from '../../../core/service/work-center.service';
import { WorkCenterVM } from '../../../core/model/classes/work-center.model';

type Opt<T> = { label: string; value: T };

/** mêmes roots que dans le service pour /Plant/Codes */
const HOST = 'https://localhost:7286';
const ROOT = 'CMESManagement';

@Component({
  standalone: true,
  selector: 'app-work-center-update',
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  templateUrl: './work-center-update.component.html',
  styleUrls: ['./work-center-update.component.scss'],
})
export class WorkCenterUpdateComponent {
  private fb     = inject(FormBuilder);
  private route  = inject(ActivatedRoute);
  private router = inject(Router);
  private http   = inject(HttpClient);
  private api    = inject(WorkCenterService);
  private toast  = inject(ToastService);

  loading   = signal(false);
  submitted = false;
  id        = signal<number | null>(null);

  title = computed(() => `Update Work Center #${this.id() ?? '—'}`);

  // options
  plantCodeOptions: Opt<string>[] = [{ value: '', label: '—' }]; // rempli via API
  categoryOptions: Opt<WorkCenterCategory>[] =
    WORK_CENTER_CATEGORY_OPTIONS.map(v => ({ value: v, label: WORK_CENTER_CATEGORY_LABEL[v] ?? String(v) }));
  timeCategoryOptions: Opt<WorkCenterTimeCategory>[] =
    WORK_CENTER_TIME_CATEGORY_OPTIONS.map(v => ({ value: v, label: WORK_CENTER_TIME_CATEGORY_LABEL[v] ?? String(v) }));
  timeUnitOptions: Opt<TimeUnit>[] =
    TIME_UNIT_OPTIONS.map(v => ({ value: v, label: TIME_UNIT_LABEL[v] ?? String(v) }));
  currencyOptions: Opt<Currency>[] =
    CURRENCY_OPTIONS.map(v => ({ value: v, label: CURRENCY_LABEL[v] ?? String(v) }));
  statusOptions: Opt<Status>[] =
    STATUS_OPTIONS.map(v => ({ value: v, label: STATUS_LABEL[v] ?? String(v) }));
  functionalityOptions: Opt<WorkCenterFunctionality>[] =
    WORK_CENTER_FUNCTIONALITY_OPTIONS.map(v => ({ value: v, label: WORK_CENTER_FUNCTIONALITY_LABEL[v] ?? String(v) }));

  // form (plantCode string)
  form = this.fb.group({
    name: [{ value: '', disabled: true }, [Validators.required, Validators.maxLength(200)]],
    description: ['', [Validators.maxLength(500)]],

    plantCode:    [null as string | null, Validators.required],
    category:     [null as WorkCenterCategory | null, Validators.required],
    timeCategory: [null as WorkCenterTimeCategory | null, Validators.required],
    timeUnit:     [null as TimeUnit | null, Validators.required],

    setupTime:   [0, [Validators.required, Validators.min(0)]],
    machineTime: [0, [Validators.required, Validators.min(0)]],
    laborTime:   [0, [Validators.required, Validators.min(0)]],

    machineCost: [0, [Validators.required, Validators.min(0)]],
    setupCost:   [0, [Validators.required, Validators.min(0)]],
    laborCost:   [0, [Validators.required, Validators.min(0)]],

    currency: [Currency.TND as Currency, Validators.required],
    status:   [Status.Active as Status, Validators.required],

    functionality: [null as WorkCenterFunctionality | null],
  });

  /** Snapshot chargé (pour reset) */
  private loaded: WorkCenterVM | null = null;

  ngOnInit() {
    this.loadPlantCodes();
    const raw = this.route.snapshot.paramMap.get('id');
    const id = raw ? Number(raw) : NaN;
    if (!Number.isFinite(id)) {
      this.toast.error('Invalid Work Center id.');
      this.cancel();
      return;
    }
    this.id.set(id);
    this.fetch(id);
  }

  /** Charge la liste des codes plant pour le select */
  private loadPlantCodes() {
    this.http.get<string[] | { data: string[] }>(`${HOST}/${ROOT}/Plant/Codes`).subscribe({
      next: (res) => {
        const codes = Array.isArray(res) ? res : (res as any)?.data ?? [];
        this.plantCodeOptions = codes.map((c: string) => ({ value: c, label: c }));
      },
      error: () => { this.plantCodeOptions = []; }
    });
  }

  private fetch(id: number) {
    this.loading.set(true);
    this.api.getById(id).subscribe({
      next: (vm) => {
        this.loaded = vm;
        this.form.reset({
          name: vm.name ?? '',
          description: vm.description ?? '',

          /** VM -> formControl plantCode */
          plantCode:    vm.plantCode ?? null,
          category:     vm.category ?? null,
          timeCategory: vm.timeCategory ?? null,
          timeUnit:     vm.unit ?? null,

          setupTime:   vm.setupTime ?? 0,
          machineTime: vm.machineTime ?? 0,
          laborTime:   vm.laborTime ?? 0,

          machineCost: vm.machineCost ?? 0,
          setupCost:   vm.setupCost ?? 0,
          laborCost:   vm.laborCost ?? 0,

          currency: vm.currency ?? Currency.TND,
          status:   vm.status ?? Status.Active,

          functionality: vm.functionality ?? null,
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

  // UI helpers
  hasErr(key: keyof typeof this.form.controls) {
    const c = this.form.get(key as string);
    return !!c && c.invalid && (this.submitted || c.dirty || c.touched);
  }
  get globalErrors(): string[] {
    if (!this.submitted || this.form.valid) return [];
    const msgs: string[] = [];
    const has = (k: keyof typeof this.form.controls) => !!this.form.get(k as string)?.errors;

    if (has('name')) msgs.push('Name is required (max 200).');
    if (has('plantCode')) msgs.push('Plant is required.');
    if (has('category')) msgs.push('Category is required.');
    if (has('timeCategory')) msgs.push('Time category is required.');
    if (has('timeUnit')) msgs.push('Time unit is required.');

    if (has('setupTime')) msgs.push('Setup time must be ≥ 0.');
    if (has('machineTime')) msgs.push('Machine time must be ≥ 0.');
    if (has('laborTime')) msgs.push('Labor time must be ≥ 0.');

    if (has('setupCost')) msgs.push('Setup cost must be ≥ 0.');
    if (has('machineCost')) msgs.push('Machine cost must be ≥ 0.');
    if (has('laborCost')) msgs.push('Labor cost must be ≥ 0.');

    if (has('currency')) msgs.push('Currency is required.');
    if (has('status')) msgs.push('Status is required.');
    if (this.form.get('description')?.errors?.['maxlength']) {
      msgs.push('Description must be ≤ 500 chars.');
    }
    return msgs;
  }

  // actions
  save() {
    this.submitted = true;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.toast.warning('Please review the highlighted fields.');
      return;
    }
    const id = this.id(); if (!id) return;

    this.loading.set(true);
    const raw = this.form.getRawValue();

    const payload: UpdateWorkCenterPayload = {
      id,
      name: (raw.name ?? '').trim(),
      description: raw.description?.trim() || null,

      /** ✅ plantCode attendu par le service/backend */
      plantCode:    raw.plantCode!,
      category:     raw.category!,
      timeCategory: raw.timeCategory!,
      timeUnit:     raw.timeUnit!,

      setupTime:   Number(raw.setupTime ?? 0),
      machineTime: Number(raw.machineTime ?? 0),
      laborTime:   Number(raw.laborTime ?? 0),

      machineCost: Number(raw.machineCost ?? 0),
      setupCost:   Number(raw.setupCost ?? 0),
      laborCost:   Number(raw.laborCost ?? 0),

      currency: raw.currency!,
      status:   raw.status!,

      functionality: raw.functionality ?? null,
    };

    this.api.update(payload).subscribe({
      next: (res) => {
        this.loading.set(false);
        const msg = (typeof res === 'string' && res.trim())
          ? res
          : `Work Center "${payload.name}" updated successfully.`;
        this.toast.success(msg, 6000);
        this.router.navigate(['/work-centers', id]);
      },
      error: (e) => {
        this.loading.set(false);
        this.toast.error(this.onlyMessage(e), 15000);
      }
    });
  }

  resetToLoaded() {
    if (!this.loaded) return;
    this.form.reset({
      name: this.loaded.name ?? '',
      description: this.loaded.description ?? '',

      plantCode:    this.loaded.plantCode ?? null,
      category:     this.loaded.category ?? null,
      timeCategory: this.loaded.timeCategory ?? null,
      timeUnit:     this.loaded.unit ?? null,

      setupTime:   this.loaded.setupTime ?? 0,
      machineTime: this.loaded.machineTime ?? 0,
      laborTime:   this.loaded.laborTime ?? 0,

      machineCost: this.loaded.machineCost ?? 0,
      setupCost:   this.loaded.setupCost ?? 0,
      laborCost:   this.loaded.laborCost ?? 0,

      currency: this.loaded.currency ?? Currency.TND,
      status:   this.loaded.status ?? Status.Active,

      functionality: this.loaded.functionality ?? null,
    });
    this.submitted = false;
  }

  cancel() {
    const id = this.id();
    if (id) this.router.navigate(['/work-centers', id]);
    else this.router.navigate(['/work-centers']);
  }

  // messages API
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
