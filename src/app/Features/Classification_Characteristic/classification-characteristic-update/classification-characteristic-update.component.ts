import { Component, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import {
  ReactiveFormsModule, FormBuilder, Validators,
  AbstractControl, ValidationErrors
} from '@angular/forms';

import { ToastService } from '../../../core/ui/toast.service';
import {
  ClassificationCharacteristicService,
  UpdateClassificationCharacteristicPayload
} from '../../../core/service/classification-characteristic.service';

function dateOrderValidator(g: AbstractControl): ValidationErrors | null {
  const from = g.get('validFrom')?.value as string | null;
  const to   = g.get('validTo')?.value as string | null;
  if (!from || !to) return null;
  const f = new Date(from), t = new Date(to);
  return (isFinite(+f) && isFinite(+t) && t < f) ? { dateOrder: true } : null;
}

@Component({
  standalone: true,
  selector: 'app-classification-characteristic-update',
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  templateUrl: './classification-characteristic-update.component.html',
  styleUrls: ['./classification-characteristic-update.component.scss']
})
export class ClassificationCharacteristicUpdateComponent {
  /* services */
  private fb = inject(FormBuilder);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private toast = inject(ToastService);
  private api = inject(ClassificationCharacteristicService);

  /* state */
  loading = signal(false);
  submitted = false;
  private _loaded = signal<any | null>(null);
  loaded = computed(() => this._loaded());
  title  = computed(() => 'Update Classification–Characteristic');

  /* form */
  form = this.fb.group({
    id: [{ value: 0, disabled: true }, [Validators.required]],
    code: [{ value: '', disabled: true }, [Validators.required, Validators.maxLength(600)]],
    classificationCode: [{ value: '', disabled: true }, [Validators.required, Validators.maxLength(200)]],
    characteristicCode: [{ value: '', disabled: true }, [Validators.required, Validators.maxLength(100)]],
    validFrom: ['', [Validators.required]],
    validTo: [''],
    isPrimary: [false]
  }, { validators: [dateOrderValidator] });

  /* lifecycle */
  ngOnInit() {
    const id = Number(this.route.snapshot.paramMap.get('id') ?? 0);
    if (!id) { this.toast.error('Invalid link id.', 6000); this.cancel(); return; }
    this.fetch(id);
  }

  /* helpers date */
private toLocalDatetime(v?: string | Date | null): string {
  if (!v) return '';
  const d = v instanceof Date ? v : new Date(v);
  if (!isFinite(+d)) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

private toIsoUtc(v?: string | Date | null): string | null {
  if (!v) return null;
  const d = v instanceof Date ? v : new Date(v);
  return isFinite(+d) ? d.toISOString() : null;
}


  /* fetch */
  private fetch(id: number) {
    this.loading.set(true);
    this.api.getById(id).subscribe({
      next: vm => {
        this.loading.set(false);
        if (!vm) { this.toast.error(`Link #${id} not found.`, 6000); this.cancel(); return; }
        this._loaded.set(vm);

        this.form.reset({
          id: vm.id ?? 0,
          code: vm.code ?? '',
          classificationCode: vm.classificationCode ?? '',
          characteristicCode: vm.characteristicCode ?? '',
          validFrom: this.toLocalDatetime(vm.validFrom),
          validTo: this.toLocalDatetime(vm.validTo ?? null),
          isPrimary: !!vm.isPrimary
        });

        // keep immutable fields locked
        ['id','code','classificationCode','characteristicCode'].forEach(k => this.form.get(k)?.disable());
      },
      error: () => {
        this.loading.set(false);
        this.toast.error('Failed to load link.', 8000);
        this.cancel();
      }
    });
  }

  /* form helpers */
  hasErr(key: keyof typeof this.form.controls) {
    const c = this.form.get(key as string);
    return !!c && c.invalid && (this.submitted || c.dirty || c.touched);
  }

  get globalErrors(): string[] {
    if (!this.submitted || this.form.valid) return [];
    const f = this.form, msgs: string[] = [];
    if (f.errors?.['dateOrder']) msgs.push('ValidTo must be on or after ValidFrom (or empty).');
    const req = (k: string, msg: string) => f.get(k)?.errors?.['required'] && msgs.push(msg);
    req('validFrom', 'ValidFrom is required.');
    if (f.get('code')?.errors?.['maxlength']) msgs.push('Code must be ≤ 600 characters.');
    if (f.get('classificationCode')?.errors?.['maxlength']) msgs.push('ClassificationCode must be ≤ 200 characters.');
    if (f.get('characteristicCode')?.errors?.['maxlength']) msgs.push('CharacteristicCode must be ≤ 100 characters.');
    return msgs;
  }

  /* actions */
  save() {
    this.submitted = true;
    this.form.updateValueAndValidity();

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.toast.error(this.globalErrors.join('\n') || 'Please review the highlighted fields.', 10000);
      const el = document.querySelector('.field.is-invalid, .ng-invalid') as HTMLElement | null;
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    const vm = this._loaded(); if (!vm) return;
    const raw = this.form.getRawValue();

    const payload: UpdateClassificationCharacteristicPayload = {
      id: vm.id,
      code: vm.code, // must match existing (read-only)
      classificationCode: vm.classificationCode, // immutable
      characteristicCode: vm.characteristicCode, // immutable
      validFrom: this.toIsoUtc(raw.validFrom)!,     // required
      validTo: this.toIsoUtc(raw.validTo ?? null),  // optional
      isPrimary: !!raw.isPrimary
    };

    this.loading.set(true);
    this.api.update(payload).subscribe({
      next: (msg) => {
        this.loading.set(false);
        this.toast.success(msg || 'Link updated.', 6000);
        this.router.navigate(['/classification-characteristics']);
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

  cancel() { this.router.navigate(['/classification-characteristics']); }
}
