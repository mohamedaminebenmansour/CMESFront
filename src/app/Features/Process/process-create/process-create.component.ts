import { Component, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  ReactiveFormsModule, FormBuilder, Validators, AbstractControl,
  AsyncValidatorFn, ValidationErrors, FormGroup
} from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { catchError, map, of, switchMap, timer } from 'rxjs';

import { ToastService } from '../../../core/ui/toast.service';
import { ProcessService, AddProcessPayload } from '../../../core/service/process.service';
import {
  Status, STATUS_LABEL, STATUS_OPTIONS,
  ProcessType, PROCESS_TYPE_LABEL, PROCESS_TYPE_OPTIONS,
  TimeUnit, TIME_UNIT_LABEL, TIME_UNIT_OPTIONS,
  Currency, CURRENCY_LABEL, CURRENCY_OPTIONS
} from '../../../core/enum';

/* ---------- Async validator: Code uniqueness ---------- */
function processCodeUniqueValidator(api: ProcessService): AsyncValidatorFn {
  return (ctrl: AbstractControl) => {
    const raw = (ctrl.value ?? '') as string;
    const code = raw.trim();
    if (!code) return of(null);
    return timer(300).pipe(
      switchMap(() => api.existsByCode(code)),
      map(exists => (exists ? { codeExists: true } : null)),
      catchError(() => of(null))
    );
  };
}

/* ---------- Sync validator: dates order & non-negatives already per-field ---------- */
function dateOrderValidator(g: AbstractControl): ValidationErrors | null {
  const f = g as FormGroup;
  const from = f.get('effectiveFrom')?.value as string;
  const to   = f.get('effectiveTo')?.value as string;
  if (!from || !to) return null;
  const d1 = new Date(from);
  const d2 = new Date(to);
  return (isFinite(+d1) && isFinite(+d2) && d1.getTime() <= d2.getTime()) ? null : { dateOrder: true };
}

type Opt<T = string> = { value: T; label: string };

@Component({
  standalone: true,
  selector: 'app-process-create',
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  templateUrl: './process-create.component.html',
  styleUrls: ['./process-create.component.scss']
})
export class ProcessCreateComponent {
  private fb = inject(FormBuilder);
  private router = inject(Router);
  private toast = inject(ToastService);
  private api = inject(ProcessService);

  /* ---------- state ---------- */
  loading = signal(false);
  submitted = false;
  title = computed(() => 'Create Process');

  /* ---------- options ---------- */
  statusOptions: Opt<string>[] = STATUS_OPTIONS.map(v => ({ value: String(v), label: STATUS_LABEL[v] ?? String(v) }));
  typeOptions: Opt<string>[]   = PROCESS_TYPE_OPTIONS.map(v => ({ value: String(v), label: PROCESS_TYPE_LABEL[v] ?? String(v) }));
  timeUnitOptions: Opt<string>[] = TIME_UNIT_OPTIONS.map(v => ({ value: String(v), label: TIME_UNIT_LABEL[v] ?? String(v) }));
  currencyOptions: Opt<string>[] = [{ value: '' as any, label: 'Select currency…' }]
    .concat(CURRENCY_OPTIONS.map(v => ({ value: String(v), label: CURRENCY_LABEL[v] ?? String(v) })));

  /* ---------- form ---------- */
  form = this.fb.group({
    code: ['', {
      validators: [Validators.required, Validators.maxLength(128)],
      asyncValidators: [processCodeUniqueValidator(this.api)],
      updateOn: 'blur'
    }],
    name: ['', [Validators.required, Validators.maxLength(128)]],
    description: ['', [Validators.maxLength(256)]],

    status: [Status.Draft as unknown as string, [Validators.required]],
    processType: [ProcessType.Standard as unknown as string, [Validators.required]],

    effectiveFrom: [''],  // datetime-local
    effectiveTo: [''],

    timeUnit: [TimeUnit.Seconds as unknown as string, [Validators.required]],
    setupTime: [null, [Validators.min(0)]],
    laborTime: [null, [Validators.min(0)]],
    stdCycleTime: [null, [Validators.min(0)]],

    currency: [Currency.EUR as unknown as string, [Validators.required]],
    setupCost: [null, [Validators.min(0)]],
    laborCost: [null, [Validators.min(0)]],
    cycleCost: [null, [Validators.min(0)]],
  }, {
    validators: [dateOrderValidator]
  });

  /* ---------- helpers ---------- */
  hasErr(key: keyof typeof this.form.controls) {
    const c = this.form.get(key as string);
    return !!c && c.invalid && (this.submitted || c.dirty || c.touched);
  }

  get globalErrors(): string[] {
    if (!this.submitted || this.form.valid) return [];
    const f = this.form, msgs: string[] = [];

    if (f.errors?.['dateOrder']) msgs.push('EffectiveFrom must be ≤ EffectiveTo.');

    if (f.get('code')?.errors?.['required'])   msgs.push('Code is required.');
    if (f.get('code')?.errors?.['maxlength'])  msgs.push('Code must be ≤ 128 characters.');
    if (f.get('code')?.errors?.['codeExists']) msgs.push('A process with this code already exists.');

    if (f.get('name')?.errors?.['required'])   msgs.push('Name is required.');
    if (f.get('name')?.errors?.['maxlength'])  msgs.push('Name must be ≤ 128 characters.');

    if (f.get('description')?.errors?.['maxlength']) msgs.push('Description must be ≤ 256 characters.');

    if (f.get('setupTime')?.errors?.['min'])   msgs.push('SetupTime must be ≥ 0.');
    if (f.get('laborTime')?.errors?.['min'])   msgs.push('LaborTime must be ≥ 0.');
    if (f.get('stdCycleTime')?.errors?.['min'])msgs.push('StdCycleTime must be ≥ 0.');

    if (f.get('setupCost')?.errors?.['min'])   msgs.push('SetupCost must be ≥ 0.');
    if (f.get('laborCost')?.errors?.['min'])   msgs.push('LaborCost must be ≥ 0.');
    if (f.get('cycleCost')?.errors?.['min'])   msgs.push('CycleCost must be ≥ 0.');

    return msgs;
  }

  private toIsoOrNull(local: string | null | undefined): string | null {
    if (!local) return null;
    const d = new Date(local);
    return isFinite(+d) ? d.toISOString() : null;
  }

  /* ---------- actions ---------- */
  save() {
    this.submitted = true;
    this.form.updateValueAndValidity();

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.toast.warning('Please review the highlighted fields.');
      return;
    }

    this.loading.set(true);
    const raw = this.form.getRawValue();

    const payload: AddProcessPayload = {
      code: (raw.code ?? '').trim(),
      name: (raw.name ?? '').trim(),
      description: raw.description?.trim() || null,

      status: raw.status as any,
      processType: raw.processType as any,

      effectiveFrom: this.toIsoOrNull(raw.effectiveFrom),
      effectiveTo: this.toIsoOrNull(raw.effectiveTo),

      timeUnit: raw.timeUnit as any,
      setupTime: raw.setupTime != null ? Number(raw.setupTime) : null,
      laborTime: raw.laborTime != null ? Number(raw.laborTime) : null,
      stdCycleTime: raw.stdCycleTime != null ? Number(raw.stdCycleTime) : null,

      currency: raw.currency as any,
      setupCost: raw.setupCost != null ? Number(raw.setupCost) : null,
      laborCost: raw.laborCost != null ? Number(raw.laborCost) : null,
      cycleCost: raw.cycleCost != null ? Number(raw.cycleCost) : null,
    };

    this.api.create(payload).subscribe({
      next: (res) => {
        this.loading.set(false);
        const msg = (typeof res === 'string' && res.trim()) ? res : 'Process created successfully.';
        this.toast.success(msg, 6000);
        this.router.navigate(['/processes']);
      },
      error: (e) => {
        this.loading.set(false);
        const body = e?.error ?? e;
        const msg =
          body?.message || body?.Message || body?.title || body?.error_description || body?.error ||
          (typeof body === 'string' ? body : '') || 'Request failed.';
        this.toast.error(String(msg), 15000);
      }
    });
  }

  reset() {
    this.submitted = false;
    this.form.reset({
      code: '',
      name: '',
      description: '',
      status: Status.Draft as unknown as string,
      processType: ProcessType.Standard as unknown as string,
      effectiveFrom: '',
      effectiveTo: '',
      timeUnit: TimeUnit.Seconds as unknown as string,
      setupTime: null,
      laborTime: null,
      stdCycleTime: null,
      currency: Currency.EUR as unknown as string,
      setupCost: null,
      laborCost: null,
      cycleCost: null,
    });
  }

  cancel() { this.router.navigate(['/processes']); }
}
