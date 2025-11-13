import { Component, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  ReactiveFormsModule, FormBuilder, Validators, AbstractControl, ValidationErrors, FormGroup
} from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { ToastService } from '../../../core/ui/toast.service';
import { ProcessService, UpdateProcessPayload } from '../../../core/service/process.service';
import {
  Status, STATUS_LABEL, STATUS_OPTIONS,
  ProcessType, PROCESS_TYPE_LABEL, PROCESS_TYPE_OPTIONS,
  TimeUnit, TIME_UNIT_LABEL, TIME_UNIT_OPTIONS,
  Currency, CURRENCY_LABEL, CURRENCY_OPTIONS
} from '../../../core/enum';

type Opt<T = string> = { value: T; label: string };

function dateOrderValidator(g: AbstractControl): ValidationErrors | null {
  const f = g as FormGroup;
  const from = f.get('effectiveFrom')?.value as string;
  const to   = f.get('effectiveTo')?.value as string;
  if (!from || !to) return null;
  const d1 = new Date(from);
  const d2 = new Date(to);
  return (isFinite(+d1) && isFinite(+d2) && d1.getTime() <= d2.getTime()) ? null : { dateOrder: true };
}

@Component({
  standalone: true,
  selector: 'app-process-update',
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  templateUrl: './process-update.component.html',
  styleUrls: ['./process-update.component.scss']
})
export class ProcessUpdateComponent {
  private fb     = inject(FormBuilder);
  private route  = inject(ActivatedRoute);
  private router = inject(Router);
  private toast  = inject(ToastService);
  private api    = inject(ProcessService);

  // state
  loading    = signal(true);
  loadError  = signal<string | null>(null);
  loaded     = signal(false);
  submitted  = false;

  title = computed(() => 'Update Process');

  // options
  statusOptions: Opt<string>[]   = STATUS_OPTIONS.map(v => ({ value: String(v), label: STATUS_LABEL[v] ?? String(v) }));
  typeOptions: Opt<string>[]     = PROCESS_TYPE_OPTIONS.map(v => ({ value: String(v), label: PROCESS_TYPE_LABEL[v] ?? String(v) }));
  timeUnitOptions: Opt<string>[] = TIME_UNIT_OPTIONS.map(v => ({ value: String(v), label: TIME_UNIT_LABEL[v] ?? String(v) }));
  currencyOptions: Opt<string>[] = CURRENCY_OPTIONS.map(v => ({ value: String(v), label: CURRENCY_LABEL[v] ?? String(v) }));

  // form (id + code désactivés)
  form = this.fb.group({
    id:        [{ value: '', disabled: true }],
    code:      [{ value: '', disabled: true }, [Validators.required, Validators.maxLength(128)]],
    name:      ['', [Validators.required, Validators.maxLength(128)]],
    description: ['', [Validators.maxLength(256)]],

    status:       ['', [Validators.required]],
    processType:  ['', [Validators.required]],

    effectiveFrom: [''],   // datetime-local
    effectiveTo:   [''],

    timeUnit:    ['', [Validators.required]],
    setupTime:   [null, [Validators.min(0)]],
    laborTime:   [null, [Validators.min(0)]],
    stdCycleTime:[null, [Validators.min(0)]],

    currency:  ['', [Validators.required]],
    setupCost: [null, [Validators.min(0)]],
    laborCost: [null, [Validators.min(0)]],
    cycleCost: [null, [Validators.min(0)]],
  }, { validators: [dateOrderValidator] });

  // snapshot original pour Reset
  private original: any = null;

  ngOnInit() {
    const raw = this.route.snapshot.paramMap.get('id');
    const id  = raw ? Number(raw) : NaN;
    if (!Number.isFinite(id) || id <= 0) {
      this.loadError.set('Invalid Process id.');
      this.loading.set(false);
      return;
    }

    this.api.getById(id, true).subscribe({
      next: (vm) => {
        this.fillFormFromVM(vm);
        this.original = this.form.getRawValue(); // après patch
        this.loaded.set(true);
        this.loading.set(false);
      },
      error: (e) => {
        const msg = e?.error?.message || e?.message || 'Failed to load Process.';
        this.loadError.set(msg);
        this.loading.set(false);
        this.toast.error(msg);
      }
    });
  }

  /** Helpers mapping */
  private toLocalInput(iso?: string | null): string {
    if (!iso) return '';
    const d = new Date(iso);
    if (!isFinite(+d)) return '';
    // format yyyy-MM-ddTHH:mm
    const pad = (n: number) => String(n).padStart(2, '0');
    const y = d.getFullYear();
    const m = pad(d.getMonth() + 1);
    const da = pad(d.getDate());
    const h = pad(d.getHours());
    const mi = pad(d.getMinutes());
    return `${y}-${m}-${da}T${h}:${mi}`;
  }

  private toIsoOrNull(local: string | null | undefined): string | null {
    if (!local) return null;
    const d = new Date(local);
    return isFinite(+d) ? d.toISOString() : null;
  }

  private fillFormFromVM(x: any) {
    this.form.reset({
      id:            x.id,
      code:          x.code,
      name:          x.name,
      description:   x.description ?? '',

      status:        String(x.status),
      processType:   String(x.processType),

      effectiveFrom: this.toLocalInput(x.effectiveFrom),
      effectiveTo:   this.toLocalInput(x.effectiveTo),

      timeUnit:      String(x.timeUnit),
      setupTime:     x.setupTime ?? null,
      laborTime:     x.laborTime ?? null,
      stdCycleTime:  x.stdCycleTime ?? null,

      currency:      String(x.currency),
      setupCost:     x.setupCost ?? null,
      laborCost:     x.laborCost ?? null,
      cycleCost:     x.cycleCost ?? null,
    }, { emitEvent: false });
  }

  /** UI helpers */
  hasErr(key: keyof typeof this.form.controls) {
    const c = this.form.get(key as string);
    return !!c && c.invalid && (this.submitted || c.dirty || c.touched);
  }

  get globalErrors(): string[] {
    if (!this.submitted || this.form.valid) return [];
    const f = this.form, msgs: string[] = [];

    if (f.errors?.['dateOrder']) msgs.push('EffectiveFrom must be ≤ EffectiveTo.');
    if (f.get('code')?.errors?.['required'])  msgs.push('Code is required.');
    if (f.get('code')?.errors?.['maxlength']) msgs.push('Code must be ≤ 128 characters.');
    if (f.get('name')?.errors?.['required'])  msgs.push('Name is required.');
    if (f.get('name')?.errors?.['maxlength']) msgs.push('Name must be ≤ 128 characters.');
    if (f.get('description')?.errors?.['maxlength']) msgs.push('Description must be ≤ 256 characters.');
    if (f.get('setupTime')?.errors?.['min'])  msgs.push('SetupTime must be ≥ 0.');
    if (f.get('laborTime')?.errors?.['min'])  msgs.push('LaborTime must be ≥ 0.');
    if (f.get('stdCycleTime')?.errors?.['min']) msgs.push('StdCycleTime must be ≥ 0.');
    if (f.get('setupCost')?.errors?.['min'])  msgs.push('SetupCost must be ≥ 0.');
    if (f.get('laborCost')?.errors?.['min'])  msgs.push('LaborCost must be ≥ 0.');
    if (f.get('cycleCost')?.errors?.['min'])  msgs.push('CycleCost must be ≥ 0.');
    return msgs;
  }

  /** Actions */
  save() {
    this.submitted = true;
    this.form.updateValueAndValidity();

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.toast.error('Please review the highlighted fields.');
      return;
    }

    this.loading.set(true);

    const raw = this.form.getRawValue(); // includes disabled? No → getRawValue() DOES include disabled (good)
    const payload: UpdateProcessPayload = {
      id: Number(raw.id),
      code: String(raw.code ?? '').trim(), // backend refuse le changement, mais on renvoie l’existant
      name: String(raw.name ?? '').trim(),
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

    this.api.update(payload).subscribe({
      next: (res) => {
        this.loading.set(false);
        const msg = (typeof res === 'string' && res.trim()) ? res : 'Process updated successfully.';
        this.toast.success(msg, 6000);
        this.router.navigate(['/process', payload.id]);
      },
      error: (e) => {
        this.loading.set(false);
        const body = e?.error ?? e;
        const msg =
          body?.message || body?.Message || body?.title || body?.error_description || body?.error ||
          (typeof body === 'string' ? body : '') || 'Update failed.';
        this.toast.error(String(msg), 15000);
      }
    });
  }

  resetToOriginal() {
    if (!this.original) return;
    this.form.reset(this.original);
    // garder id/code disabled
    this.form.get('id')?.disable({ emitEvent: false });
    this.form.get('code')?.disable({ emitEvent: false });
    this.submitted = false;
  }

  cancel() { this.router.navigate(['/processes']); }

  
}
