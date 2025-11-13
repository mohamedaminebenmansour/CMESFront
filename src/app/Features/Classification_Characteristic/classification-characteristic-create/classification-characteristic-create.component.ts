import { Component, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import {
  ReactiveFormsModule, FormBuilder, Validators,
  AbstractControl, ValidationErrors
} from '@angular/forms';
import { ToastService } from '../../../core/ui/toast.service';

import {
  ClassificationCharacteristicService,
  AddClassificationCharacteristicPayload
} from '../../../core/service/classification-characteristic.service';

import { ClassificationService } from '../../../core/service/classification.service';
import { CharacteristicService } from '../../../core/service/characteristic.service';

/* --------- Group validator: ValidTo >= ValidFrom (si fourni) --------- */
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
  selector: 'app-classification-characteristic-create',
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  templateUrl: './classification-characteristic-create.component.html',
  styleUrls: ['./classification-characteristic-create.component.scss']
})
export class ClassificationCharacteristicCreateComponent {
  private fb = inject(FormBuilder);
  private router = inject(Router);
  private toast = inject(ToastService);
  private api = inject(ClassificationCharacteristicService);
  private classApi = inject(ClassificationService);
  private charApi = inject(CharacteristicService);

  loading = signal(false);
  submitted = false;
  title = computed(() => 'Create Classification Characteristic');

  /* ---------- Options ----------- */
  classificationCodes: string[] = [];
  characteristicCodes: string[] = [];

  /* ---------- Form ---------- */
  form = this.fb.group({
    classificationCode: ['', [Validators.required, Validators.maxLength(200)]],
    characteristicCode: ['', [Validators.required, Validators.maxLength(100)]],
    validFrom: ['', [Validators.required]],
    validTo: [''],
    isPrimary: [false]
  }, { validators: [validityWindowValidator] });

  ngOnInit() {
    // Charger les codes pour les listes déroulantes
    this.classApi.getCodes().subscribe({
      next: codes => { this.classificationCodes = codes ?? []; },
      error: () => { this.toast.error('Failed to load Classification codes.', 6000); }
    });
    this.charApi.getCodes().subscribe({
      next: codes => { this.characteristicCodes = codes ?? []; },
      error: () => { this.toast.error('Failed to load Characteristic codes.', 6000); }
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

    req('classificationCode', 'ClassificationCode is required.');
    if (f.get('classificationCode')?.errors?.['maxlength']) msgs.push('ClassificationCode must be ≤ 200 characters.');

    req('characteristicCode', 'CharacteristicCode is required.');
    if (f.get('characteristicCode')?.errors?.['maxlength']) msgs.push('CharacteristicCode must be ≤ 100 characters.');

    req('validFrom', 'ValidFrom is required.');
    if (f.errors?.['dateOrder']) msgs.push('ValidTo must be on or after ValidFrom.');

    return msgs;
  }

  private toIsoUtc(local?: string | null): string | null {
    if (!local) return null;
    const d = new Date(local);
    return isFinite(+d) ? d.toISOString() : null;
  }

  /* --------- Form events (facultatif pour UX) --------- */
  onClassificationChange() { /* hook si besoin de filtrer les caractéristiques */ }
  onCharacteristicChange() { /* hook si besoin */ }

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
    const payload: AddClassificationCharacteristicPayload = {
      classificationCode: String(raw.classificationCode ?? '').trim(),
      characteristicCode: String(raw.characteristicCode ?? '').trim(),
      validFrom: this.toIsoUtc(raw.validFrom)!,                 // required donc non nul
      validTo: this.toIsoUtc(raw.validTo ?? null) ?? null,      // optionnel
      isPrimary: !!raw.isPrimary
    };

    this.loading.set(true);
    this.api.create(payload).subscribe({
      next: (msg) => {
        this.loading.set(false);
        this.toast.success(msg || 'Link created.', 6000);
        this.router.navigate(['/classification-characteristics']);
      },
      error: (e) => {
        this.loading.set(false);
        // remonter les messages “overlap / primary exists / not found…” venant du validator/service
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
      classificationCode: '',
      characteristicCode: '',
      validFrom: '',
      validTo: '',
      isPrimary: false
    });
  }

  cancel() {
    this.router.navigate(['/classification-characteristics']);
  }
}
