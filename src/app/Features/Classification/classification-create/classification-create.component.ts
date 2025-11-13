import { Component, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import {
  ReactiveFormsModule, FormBuilder, Validators,
  AbstractControl, ValidationErrors, AsyncValidatorFn
} from '@angular/forms';
import { of, timer } from 'rxjs';
import { map, switchMap, catchError } from 'rxjs/operators';

import { ToastService } from '../../../core/ui/toast.service';
import { ClassificationService, AddClassificationPayload } from '../../../core/service/classification.service';

/* ------------ Enums + labels + options (nouveaux) ------------ */
import {
  ClassType,
  CLASS_TYPE_OPTIONS,
  CLASS_TYPE_LABEL
} from '../../../core/enum/class-type.enum';

import {
  ProcurementType,
  PROCUREMENT_OPTIONS,
  PROCUREMENT_LABEL
} from '../../../core/enum/procurement-type.enum';

import {
  ClassificationCategory,
  CLASSIFICATION_CATEGORY_OPTIONS,
  CLASSIFICATION_CATEGORY_LABEL
} from '../../../core/enum/classification-category.enum';

import {
  PriorityLevel,
  PRIORITY_LEVEL_OPTIONS,
  PRIORITY_LEVEL_LABEL
} from '../../../core/enum/priority-level.enum';

type Opt<T = string> = { value: T; label: string };

/** Group validator: ValidityEnd >= ValidityStart (si End fourni) */
function validityWindowValidator(group: AbstractControl): ValidationErrors | null {
  const start = group.get('validityStartDate')?.value as string;
  const end = group.get('validityEndDate')?.value as string | null;
  if (!start || !end) return null;
  const s = new Date(start);
  const e = new Date(end);
  if (isFinite(+s) && isFinite(+e) && e < s) return { dateOrder: true };
  return null;
}

/** Async validator: unicité du Code */
function codeUniqueValidator(api: ClassificationService): AsyncValidatorFn {
  return (ctrl: AbstractControl) => {
    const raw = String(ctrl.value ?? '').trim();
    if (!raw) return of(null);
    return timer(250).pipe(
      switchMap(() => api.getByCode(raw)),
      map(() => ({ codeTaken: true })),  // trouvé → déjà pris
      catchError(() => of(null))         // non trouvé/404 → disponible
    );
  };
}

@Component({
  standalone: true,
  selector: 'app-classification-create',
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  templateUrl: './classification-create.component.html',
  styleUrls: ['./classification-create.component.scss']
})
export class ClassificationCreateComponent {
  private fb = inject(FormBuilder);
  private router = inject(Router);
  private toast = inject(ToastService);
  private api = inject(ClassificationService);

  loading = signal(false);
  submitted = false;
  title = computed(() => 'Create Classification');

  /* ---------- Select options ---------- */
  classTypeOptions: Opt<ClassType>[] = CLASS_TYPE_OPTIONS.map(v => ({ value: v, label: CLASS_TYPE_LABEL[v] ?? String(v) }));
  procurementTypeOptions: Opt<ProcurementType>[] = PROCUREMENT_OPTIONS.map(v => ({ value: v, label: PROCUREMENT_LABEL[v] ?? String(v) }));
  categoryOptions: Opt<ClassificationCategory>[] = CLASSIFICATION_CATEGORY_OPTIONS.map(v => ({ value: v, label: CLASSIFICATION_CATEGORY_LABEL[v] ?? String(v) }));
  priorityOptions: Opt<PriorityLevel>[] = PRIORITY_LEVEL_OPTIONS.map(v => ({ value: v, label: PRIORITY_LEVEL_LABEL[v] ?? String(v) }));

  /* ---------- Form ---------- */
  form = this.fb.group({
    code: ['', {
      validators: [Validators.required, Validators.maxLength(200)],
      asyncValidators: [codeUniqueValidator(this.api)],
      updateOn: 'blur'
    }],
    description: ['', [Validators.maxLength(500)]],

    classType: [null as unknown as ClassType, [Validators.required]],
    procurementType: [null as unknown as ProcurementType, [Validators.required]],
    category: [null as unknown as ClassificationCategory, [Validators.required]],
    priority: [null as unknown as PriorityLevel, [Validators.required]],

    validityStartDate: ['', [Validators.required]],
    validityEndDate: ['']
  }, { validators: [validityWindowValidator] });

  /* ---------- Utils ---------- */
  touched(key: keyof typeof this.form.controls) {
    const c = this.form.get(key as string);
    return !!c && (c.dirty || c.touched);
  }
  hasErr(key: keyof typeof this.form.controls) {
    const c = this.form.get(key as string);
    return !!c && c.invalid && (this.submitted || c.dirty || c.touched);
  }

  get globalErrors(): string[] {
    if (!this.submitted || this.form.valid) return [];
    const f = this.form;
    const msgs: string[] = [];

    if (f.errors?.['dateOrder']) msgs.push('ValidityEndDate must be on or after ValidityStartDate.');

    const req = (k: string, msg: string) => f.get(k)?.errors?.['required'] && msgs.push(msg);
    req('code', 'Code is required.');
    if (f.get('code')?.errors?.['maxlength']) msgs.push('Code must be ≤ 200 characters.');
    if (f.get('code')?.errors?.['codeTaken']) msgs.push('This code is already in use.');

    if (f.get('description')?.errors?.['maxlength']) msgs.push('Description must be ≤ 500 characters.');
    req('classType', 'ClassType must be selected.');
    req('procurementType', 'ProcurementType must be selected.');
    req('category', 'Category must be selected.');
    req('priority', 'Priority must be selected.');
    req('validityStartDate', 'ValidityStartDate is required.');

    return msgs;
  }

  private toIsoUtc(local?: string | null): string | null {
    if (!local) return null;
    const d = new Date(local);
    return isFinite(+d) ? d.toISOString() : null;
  }

  /* ---------- Actions ---------- */
  save() {
    this.submitted = true;
    this.form.updateValueAndValidity({ onlySelf: false, emitEvent: true });

    if (this.form.pending) {
      this.toast.error('Validating form… please wait a second.', 4000);
      return;
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      const msgs = this.globalErrors;
      this.toast.error(msgs.length ? msgs.join('\n') : 'Please review the highlighted fields.', 10000);
      const el = document.querySelector('.field.is-invalid, .ng-invalid') as HTMLElement | null;
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    this.loading.set(true);
    const raw = this.form.getRawValue();
    const payload: AddClassificationPayload = {
      code: (raw.code ?? '').trim(),
      description: (raw.description ?? '')?.trim() || null,
      classType: raw.classType as ClassType,
      procurementType: raw.procurementType as ProcurementType,
      category: raw.category as ClassificationCategory,
      priority: raw.priority as PriorityLevel,
      validityStartDate: this.toIsoUtc(raw.validityStartDate) ?? new Date().toISOString(),
      validityEndDate: this.toIsoUtc(raw.validityEndDate ?? null)
    };

    this.api.create(payload).subscribe({
      next: (msg) => {
        this.loading.set(false);
        this.toast.success(msg || 'Classification created.', 6000);
        this.router.navigate(['/classifications']);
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
      description: '',
      classType: null,
      procurementType: null,
      category: null,
      priority: null,
      validityStartDate: '',
      validityEndDate: ''
    });
  }

  cancel() {
    this.router.navigate(['/classifications']);
  }
}
