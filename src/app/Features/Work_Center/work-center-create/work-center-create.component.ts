// src/app/Features/Work_Center/work-center-create/work-center-create.component.ts
import { Component, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { map } from 'rxjs/operators';

import { ToastService } from '../../../core/ui/toast.service';
import {
  WORK_CENTER_CATEGORY_OPTIONS, WORK_CENTER_CATEGORY_LABEL, WorkCenterCategory,
  WORK_CENTER_TIME_CATEGORY_OPTIONS, WORK_CENTER_TIME_CATEGORY_LABEL, WorkCenterTimeCategory,
  TIME_UNIT_OPTIONS, TIME_UNIT_LABEL, TimeUnit,
  CURRENCY_OPTIONS, CURRENCY_LABEL, Currency,
  STATUS_OPTIONS, STATUS_LABEL, Status,
  WORK_CENTER_FUNCTIONALITY_OPTIONS, WORK_CENTER_FUNCTIONALITY_LABEL, WorkCenterFunctionality
} from '../../../core/enum';

import { WorkCenterService, AddWorkCenterPayload } from '../../../core/service/work-center.service';

type OptE<T> = { label: string; value: T };
type Opt = { label: string; value: string };

// API roots (mêmes que services)
const HOST = 'https://localhost:7286';
const ROOT = 'CMESManagement';

@Component({
  standalone: true,
  selector: 'app-work-center-create',
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  templateUrl: './work-center-create.component.html',
  styleUrls: ['./work-center-create.component.scss'],
})
export class WorkCenterCreateComponent {
  private fb     = inject(FormBuilder);
  private router = inject(Router);
  private api    = inject(WorkCenterService);
  private http   = inject(HttpClient);
  private toast  = inject(ToastService);

  loading   = signal(false);
  submitted = false;
  title     = computed(() => 'Create Work Center');

  // options
  plantOptions: Opt[] = []; // rempli via /Plant/Codes
  categoryOptions: OptE<WorkCenterCategory>[] = WORK_CENTER_CATEGORY_OPTIONS.map(v => ({ value: v, label: WORK_CENTER_CATEGORY_LABEL[v] ?? String(v) }));
  timeCategoryOptions: OptE<WorkCenterTimeCategory>[] = WORK_CENTER_TIME_CATEGORY_OPTIONS.map(v => ({ value: v, label: WORK_CENTER_TIME_CATEGORY_LABEL[v] ?? String(v) }));
  timeUnitOptions: OptE<TimeUnit>[] = TIME_UNIT_OPTIONS.map(v => ({ value: v, label: TIME_UNIT_LABEL[v] ?? String(v) }));
  currencyOptions: OptE<Currency>[] = CURRENCY_OPTIONS.map(v => ({ value: v, label: CURRENCY_LABEL[v] ?? String(v) }));
  statusOptions: OptE<Status>[] = STATUS_OPTIONS.map(v => ({ value: v, label: STATUS_LABEL[v] ?? String(v) }));
  functionalityOptions: OptE<WorkCenterFunctionality>[] = WORK_CENTER_FUNCTIONALITY_OPTIONS.map(v => ({ value: v, label: WORK_CENTER_FUNCTIONALITY_LABEL[v] ?? String(v) }));

  // form
  form = this.fb.group({
    name: ['', [Validators.required, Validators.maxLength(200)]],
    description: ['', [Validators.maxLength(500)]],

    plantCode:    [null as string | null, Validators.required],   // ⬅️ string FK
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

  ngOnInit() { this.loadPlants(); }

  private loadPlants() {
    const url = `${HOST}/${ROOT}/Plant/Codes`;
    this.http.get<string[] | { data: string[] }>(url).pipe(
      map(res => (res && typeof res === 'object' && 'data' in (res as any)) ? (res as any).data as string[] : (res as string[])),
      map(codes => (Array.isArray(codes) ? codes : [])),
    ).subscribe({
      next: codes => {
        this.plantOptions = [{ label: 'Select plant…', value: '' }, ...codes.map(c => ({ label: c, value: c }))];
      },
      error: _ => {
        this.plantOptions = [{ label: 'Select plant…', value: '' }];
      }
    });
  }

  // bordure rouge mais aucun message inline
  hasErr(key: keyof typeof this.form.controls) {
    const c = this.form.get(key as string);
    return !!c && c.invalid && (this.submitted || c.dirty || c.touched);
  }

  // résumé d’erreurs global (affiché en haut)
  get globalErrors(): string[] {
    if (!this.submitted || this.form.valid) return [];
    const msgs: string[] = [];
    const push = (k: keyof typeof this.form.controls, m: string) => {
      if (this.form.get(k as string)?.errors) msgs.push(m);
    };

    push('name', 'Name is required (max 200).');
    push('plantCode', 'Plant is required.');           // ⬅️ plantCode
    push('category', 'Category is required.');
    push('timeCategory', 'Time category is required.');
    push('timeUnit', 'Time unit is required.');
    push('setupTime', 'Setup time must be ≥ 0.');
    push('machineTime', 'Machine time must be ≥ 0.');
    push('laborTime', 'Labor time must be ≥ 0.');
    push('setupCost', 'Setup cost must be ≥ 0.');
    push('machineCost', 'Machine cost must be ≥ 0.');
    push('laborCost', 'Labor cost must be ≥ 0.');
    push('currency', 'Currency is required.');
    push('status', 'Status is required.');
    if (this.form.get('description')?.errors?.['maxlength']) {
      msgs.push('Description must be ≤ 500 chars.');
    }
    return msgs;
  }

  // utilitaires message d’API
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
  private successMessage(res: any, fallback: string): string {
    if (typeof res === 'string' && res.trim()) return res;
    const candidate = res?.Message ?? res?.message ?? res?.Data ?? res?.data;
    if (typeof candidate === 'string' && candidate.trim()) return candidate;
    return fallback;
  }

  // actions
  save() {
    this.submitted = true;

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.toast.warning('Please review the highlighted fields.');
      return;
    }

    this.loading.set(true);
    const raw = this.form.getRawValue();
    const payload: AddWorkCenterPayload = {
      name: (raw.name ?? '').trim(),
      description: raw.description?.trim() || null,

      plantCode:    (raw.plantCode ?? '').trim(),   // ⬅️ string FK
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

    this.api.create(payload).subscribe({
      next: (res) => {
        this.loading.set(false);
        const msg = this.successMessage(res, `Work Center "${payload.name}" created successfully.`);
        this.toast.success(msg, 6000);
        this.router.navigate(['/work-centers']);
      },
      error: (e) => {
        this.loading.set(false);
        this.toast.error(this.onlyMessage(e), 15000);
      }
    });
  }

  reset() {
    this.submitted = false;
    this.form.reset({
      name: '',
      description: '',
      plantCode: null,                  // ⬅️
      category: null,
      timeCategory: null,
      timeUnit: null,
      setupTime: 0, machineTime: 0, laborTime: 0,
      machineCost: 0, setupCost: 0, laborCost: 0,
      currency: Currency.TND,
      status: Status.Active,
      functionality: null
    });
  }

  cancel() { this.router.navigate(['/work-centers']); }
}
