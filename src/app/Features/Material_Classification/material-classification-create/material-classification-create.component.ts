import { Component, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import {
  ReactiveFormsModule, FormBuilder, Validators,
  AbstractControl, ValidationErrors
} from '@angular/forms';

import { ToastService } from '../../../core/ui/toast.service';

import {
  MaterialClassificationService,
  AddMaterialClassificationPayload
} from '../../../core/service/material-classification.service';

import { MaterialService } from '../../../core/service/material.service';
import { ClassificationService } from '../../../core/service/classification.service';

/* --------- Group validator: ValidTo >= ValidFrom (if provided) --------- */
function validityWindowValidator(group: AbstractControl): ValidationErrors | null {
  const from = group.get('validFrom')?.value as string;
  const to = group.get('validTo')?.value as string | null;
  if (!from || !to) return null;
  const f = new Date(from); const t = new Date(to);
  if (isFinite(+f) && isFinite(+t) && t < f) return { dateOrder: true };
  return null;
}

@Component({
  standalone: true,
  selector: 'app-material-classification-create',
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  templateUrl: './material-classification-create.component.html',
  styleUrls: ['./material-classification-create.component.scss']
})
export class MaterialClassificationCreateComponent {
  private fb = inject(FormBuilder);
  private router = inject(Router);
  private toast = inject(ToastService);
  private api = inject(MaterialClassificationService);
  private materialApi = inject(MaterialService);
  private classApi = inject(ClassificationService);

  loading = signal(false);
  submitted = false;
  title = computed(() => 'Create Material Classification');

  /* ---------- Options ---------- */
  materialNames: string[] = [];
  classificationCodes: string[] = [];

  /* ---------- Form ---------- */
  form = this.fb.group({
    materialName: ['', [Validators.required, Validators.maxLength(200)]],
    classificationCode: ['', [Validators.required, Validators.maxLength(200)]],
    validFrom: ['', [Validators.required]],
    validTo: [''],
    isPrimary: [false]
  }, { validators: [validityWindowValidator] });

  ngOnInit() {
    // ✅ Utilise une méthode existante : noms des matériaux actifs (SFG/FERT/Scrap) avec fallback
    this.materialApi.getActiveSfgFertScrapNamesSmart().subscribe({
      next: (list: string[]) => { this.materialNames = list ?? []; },
      error: () => { this.toast.error('Failed to load Material names.', 6000); }
    });

    this.classApi.getCodes().subscribe({
      next: (list: string[]) => { this.classificationCodes = list ?? []; },
      error: () => { this.toast.error('Failed to load Classification codes.', 6000); }
    });
  }

  /* --------- Helpers UI --------- */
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
    const req = (k: string, msg: string) => f.get(k)?.errors?.['required'] && msgs.push(msg);

    req('materialName', 'MaterialName is required.');
    if (f.get('materialName')?.errors?.['maxlength']) msgs.push('MaterialName must be ≤ 200 characters.');

    req('classificationCode', 'ClassificationCode is required.');
    if (f.get('classificationCode')?.errors?.['maxlength']) msgs.push('ClassificationCode must be ≤ 200 characters.');

    req('validFrom', 'ValidFrom is required.');
    if (f.errors?.['dateOrder']) msgs.push('ValidTo must be on or after ValidFrom.');

    return msgs;
  }

  private toIsoUtc(local?: string | null): string | null {
    if (!local) return null;
    const d = new Date(local);
    return isFinite(+d) ? d.toISOString() : null;
  }

  /* --------- Actions --------- */
  save() {
    this.submitted = true;
    this.form.updateValueAndValidity();

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      const msgs = this.globalErrors;
      this.toast.error(msgs.length ? msgs.join('\n') : 'Please review the highlighted fields.', 9000);
      const el = document.querySelector('.field.is-invalid, .ng-invalid') as HTMLElement | null;
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    const raw = this.form.getRawValue();
    const payload: AddMaterialClassificationPayload = {
      materialName: String(raw.materialName ?? '').trim(),
      classificationCode: String(raw.classificationCode ?? '').trim(),
      validFrom: this.toIsoUtc(raw.validFrom)!,                 // required
      validTo: this.toIsoUtc(raw.validTo ?? null) ?? null,      // optional
      isPrimary: !!raw.isPrimary
    };

    this.loading.set(true);
    this.api.create(payload).subscribe({
      next: (msg: string) => {
        this.loading.set(false);
        this.toast.success(msg || 'Link created.', 6000);
        this.router.navigate(['/material-classifications']);
      },
      error: (e: any) => {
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
      materialName: '',
      classificationCode: '',
      validFrom: '',
      validTo: '',
      isPrimary: false
    });
  }

  cancel() {
    this.router.navigate(['/material-classifications']);
  }
}
