import { Component, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators, AbstractControl, AsyncValidatorFn } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { catchError, map, of, switchMap, timer } from 'rxjs';

import { ToastService } from '../../../core/ui/toast.service';
import {
  Currency, CURRENCY_OPTIONS, CURRENCY_LABEL,
  TimeZoneId, TIME_ZONE_ID_OPTIONS, TIME_ZONE_ID_LABEL
} from '../../../core/enum';

import { PlantService, AddPlantPayload } from '../../../core/service/plant.service';

/* ---------- Helpers Types ---------- */
type OptE<T> = { label: string; value: T };

/* ---------- Async validator: unique code ---------- */
function codeUniqueValidator(api: PlantService): AsyncValidatorFn {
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

@Component({
  standalone: true,
  selector: 'app-plant-create',
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  templateUrl: './plant-create.component.html',
  styleUrls: ['./plant-create.component.scss']
})
export class PlantCreateComponent {
  private fb     = inject(FormBuilder);
  private router = inject(Router);
  private api    = inject(PlantService);
  private toast  = inject(ToastService);

  loading   = signal(false);
  submitted = false;
  title     = computed(() => 'Create Plant');

  /* ---------- Options ---------- */
  currencyOptions: OptE<Currency>[] =
    CURRENCY_OPTIONS.map(v => ({ value: v, label: CURRENCY_LABEL[v] ?? String(v) }));

  timeZoneOptions: OptE<TimeZoneId>[] =
    TIME_ZONE_ID_OPTIONS.map(v => ({ value: v, label: TIME_ZONE_ID_LABEL[v] ?? String(v) }));

  /* ---------- Form ---------- */
  form = this.fb.group({
    code: ['', {
      validators: [
        Validators.required,                                     // "Code is required."
        Validators.maxLength(20),                                // "Code must be ≤ 20 characters."
      ],
      asyncValidators: [codeUniqueValidator(this.api)],          // "A plant with code “{code}” already exists."
      updateOn: 'blur'
    }],
    name: ['', [Validators.required, Validators.maxLength(120)]], // "Name is required.", "Name must be ≤ 120 characters."
    address: ['', [Validators.maxLength(250)]],                   // "Address must be ≤ 250 characters."
    city: ['', [Validators.maxLength(120)]],                      // "City must be ≤ 120 characters."
    country: ['', [Validators.maxLength(120)]],                   // "Country must be ≤ 120 characters."
    currency: [Currency.TND as Currency, [Validators.required]],  // "Currency is invalid." (front: required)
    timeZoneId: [TimeZoneId.UTC as TimeZoneId, [Validators.required]] // "TimeZoneId is invalid." (front: required)
  });

  // ----- Helpers -----
  hasErr(key: keyof typeof this.form.controls) {
    const c = this.form.get(key as string);
    return !!c && c.invalid && (this.submitted || c.dirty || c.touched);
  }

  get codeVal(): string {
    return (this.form.get('code')?.value ?? '').toString().trim();
  }

  // Bandeau d’erreurs globales avec EXACTEMENT les messages backend
  get globalErrors(): string[] {
    if (!this.submitted || this.form.valid) return [];
    const msgs: string[] = [];
    const f = this.form;

    if (f.get('code')?.errors?.['required'])         msgs.push('Code is required.');
    if (f.get('code')?.errors?.['maxlength'])        msgs.push('Code must be ≤ 20 characters.');
    if (f.get('code')?.errors?.['codeExists'])       msgs.push(`A plant with code “${this.codeVal}” already exists.`);

    if (f.get('name')?.errors?.['required'])         msgs.push('Name is required.');
    if (f.get('name')?.errors?.['maxlength'])        msgs.push('Name must be ≤ 120 characters.');

    if (f.get('address')?.errors?.['maxlength'])     msgs.push('Address must be ≤ 250 characters.');
    if (f.get('city')?.errors?.['maxlength'])        msgs.push('City must be ≤ 120 characters.');
    if (f.get('country')?.errors?.['maxlength'])     msgs.push('Country must be ≤ 120 characters.');

    if (f.get('currency')?.errors?.['required'])     msgs.push('Currency is invalid.');
    if (f.get('timeZoneId')?.errors?.['required'])   msgs.push('TimeZoneId is invalid.');

    return msgs;
  }

  // ----- Actions -----
  save() {
    this.submitted = true;

    // retrigger async validator if needed when user didn't blur
    this.form.get('code')?.updateValueAndValidity();

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.toast.warning('Please review the highlighted fields.');
      return;
    }

    this.loading.set(true);
    const raw = this.form.getRawValue();
    const payload: AddPlantPayload = {
      code: (raw.code ?? '').trim(),
      name: (raw.name ?? '').trim(),
      address: raw.address?.trim() || null,
      city: raw.city?.trim() || null,
      country: raw.country?.trim() || null,
      currency: raw.currency!,                // enum
      timeZoneId: raw.timeZoneId!,            // enum
    };

    this.api.create(payload).subscribe({
      next: (res) => {
        this.loading.set(false);
        const msg = (typeof res === 'string' && res.trim())
          ? res
          : `Plant “${payload.code}” created successfully.`;
        this.toast.success(msg, 6000);
        this.router.navigate(['/plants']);
      },
      error: (e) => {
        this.loading.set(false);
        // on laisse le backend remonter ses messages (déjà identiques)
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
      address: '',
      city: '',
      country: '',
      currency: Currency.TND,
      timeZoneId: TimeZoneId.UTC
    });
  }

  cancel() { this.router.navigate(['/plants']); }
}
