import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule, ActivatedRoute } from '@angular/router';
import {
  ReactiveFormsModule, FormBuilder, Validators,
  AbstractControl, ValidationErrors
} from '@angular/forms';
import { ToastService } from '../../../core/ui/toast.service';
import {
  CharacteristicService,
  UpdateCharacteristicPayload
} from '../../../core/service/characteristic.service';

/* ------------ Enums + labels ------------ */
import {
  CharacteristicDataType,
  CHARACTERISTIC_DATA_TYPE_OPTIONS,
  CHARACTERISTIC_DATA_TYPE_LABEL
} from '../../../core/enum/characteristic-data-type.enum';

import {
  UnitOfMeasure,
  UOM_OPTIONS,
  UOM_LABEL
} from '../../../core/enum/unit-of-measure.enum';

type Opt<T = string> = { value: T; label: string };

/* ===== Group validators ===== */
function validityWindowValidator(group: AbstractControl): ValidationErrors | null {
  const start = group.get('activeFrom')?.value as string;
  const end   = group.get('activeTo')?.value as string | null;
  if (!start || !end) return null;
  const s = new Date(start);
  const e = new Date(end);
  if (isFinite(+s) && isFinite(+e) && e < s) return { dateOrder: true };
  return null;
}

function numericRangeValidator(group: AbstractControl): ValidationErrors | null {
  const min = group.get('numericMin')?.value as number | null;
  const max = group.get('numericMax')?.value as number | null;
  if (min != null && max != null && max < min) {
    return { numericRange: 'Max value must be greater than or equal to Min value.' };
  }
  return null;
}

function dateRangeValidator(group: AbstractControl): ValidationErrors | null {
  const min = group.get('dateMin')?.value as string | null;
  const max = group.get('dateMax')?.value as string | null;
  if (min && max) {
    const dMin = new Date(min);
    const dMax = new Date(max);
    if (isFinite(+dMin) && isFinite(+dMax) && dMax < dMin) {
      return { dateRange: 'To Date must be greater than or equal to From Date.' };
    }
  }
  return null;
}

function defaultValueValidator(group: AbstractControl): ValidationErrors | null {
  const dataType = group.get('characteristicDataType')?.value as CharacteristicDataType | null;
  const defaultValue = group.get('defaultValue')?.value as string | null;
  if (!defaultValue || !dataType) return null;

  switch (dataType) {
    case CharacteristicDataType.Numeric: {
      const numericValue = defaultValue.replace(/\s+/g, '').replace(',', '.');
      if (isNaN(Number(numericValue))) {
        return { defaultValueInvalid: 'Default value must be a valid number.' };
      }
      break;
    }
    case CharacteristicDataType.Boolean: {
      const b = defaultValue.toLowerCase().trim();
      if (!['true', 'false', '1', '0'].includes(b)) {
        return { defaultValueInvalid: 'Default value must be "true" or "false".' };
      }
      break;
    }
    case CharacteristicDataType.Date: {
      const date = new Date(defaultValue);
      if (isNaN(date.getTime())) {
        return { defaultValueInvalid: 'Default value must be a valid date.' };
      }
      break;
    }
    case CharacteristicDataType.Text:
      // always valid
      break;
  }
  return null;
}

@Component({
  standalone: true,
  selector: 'app-characteristic-update',
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  templateUrl: './characteristic-update.component.html',
  // Réutilise le même SCSS que le Create pour garder le style identique
  styleUrls: ['../characteristic-create/characteristic-create.component.scss']
})
export class CharacteristicUpdateComponent implements OnInit {
  private fb = inject(FormBuilder);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private toast = inject(ToastService);
  private api = inject(CharacteristicService);

  loading = signal(false);
  submitted = false;
  title = computed(() => 'Update Characteristic');

  // snapshot pour reset()
  private initialRaw: any | null = null;

  /* ---------- Select options ---------- */
  dataTypeOptions: Opt<CharacteristicDataType>[] = CHARACTERISTIC_DATA_TYPE_OPTIONS.map(v => ({
    value: v,
    label: CHARACTERISTIC_DATA_TYPE_LABEL[v] ?? String(v)
  }));

  unitOptions: Opt<UnitOfMeasure>[] = UOM_OPTIONS.map(v => ({
    value: v,
    label: UOM_LABEL[v] ?? String(v)
  }));

  /* ---------- Form ---------- */
  form = this.fb.group({
    id: [{ value: 0, disabled: true }],
    code: [{ value: '', disabled: true }, [
      Validators.required,
      Validators.maxLength(100),
      Validators.pattern(/^[A-Z0-9_\-]{2,100}$/)
    ]],
    description: ['', [Validators.maxLength(500)]],

    characteristicDataType: [null as unknown as CharacteristicDataType, [Validators.required]],
    unitOfMeasure: [UnitOfMeasure.None, [Validators.required]],

    multipleValuesAllowed: [false],
    allowNegativeValues: [false],
    defaultValue: [''],

    // Numeric constraints
    numericMin: [null as number | null],
    numericMax: [null as number | null],
    decimalPlaces: [null as number | null],

    // Text constraints
    maxCharLength: [null as number | null],
    caseSensitive: [null as boolean | null],

    // Date constraints
    dateMin: [null as string | null],
    dateMax: [null as string | null],

    // Validity
    activeFrom: ['', [Validators.required]],
    activeTo: ['']
  }, {
    validators: [
      validityWindowValidator,
      numericRangeValidator,
      dateRangeValidator,
      defaultValueValidator
    ]
  });

  ngOnInit() {
    const idParam = this.route.snapshot.paramMap.get('id');
    const id = idParam ? Number(idParam) : NaN;
    if (!id || isNaN(id)) {
      this.toast.error('Invalid characteristic id.', 5000);
      this.router.navigate(['/characteristics']);
      return;
    }

    this.loading.set(true);
    this.api.getById(id).subscribe({
      next: (vm) => {
        this.loading.set(false);
        this.patchFromVm(vm);

        // 🔒 Verrouille côté TS aussi (sécurité + cohérence formulaire)
        this.form.get('characteristicDataType')?.disable({ emitEvent: false });

        // snapshot pour reset()
        this.initialRaw = this.form.getRawValue();
      },
      error: (e) => {
        this.loading.set(false);
        const body = e?.error ?? e;
        const msg =
          body?.message || body?.Message || body?.title || body?.error_description || body?.error ||
          (typeof body === 'string' ? body : '') || 'Failed to load characteristic.';
        this.toast.error(String(msg), 12000);
        this.router.navigate(['/characteristics']);
      }
    });
  }

  /* ---------- Helpers dates ---------- */
  private toLocalInput(iso?: string | null): string | null {
    if (!iso) return null;
    const d = new Date(iso);
    if (!isFinite(+d)) return null;
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 16);
  }

  private toIsoUtc(local?: string | null): string | null {
    if (!local) return null;
    const d = new Date(local);
    return isFinite(+d) ? d.toISOString() : null;
  }

  /* ---------- Patch depuis VM ---------- */
  private patchFromVm(vm: any) {
    this.form.reset({
      id: vm.id ?? 0,
      code: vm.code ?? '',
      description: vm.description ?? '',

      characteristicDataType: vm.characteristicDataType as CharacteristicDataType,
      unitOfMeasure: vm.unitOfMeasure as UnitOfMeasure,

      multipleValuesAllowed: !!vm.multipleValuesAllowed,
      allowNegativeValues: !!vm.allowNegativeValues,
      defaultValue: vm.defaultValue ?? '',

      numericMin: vm.numericMin ?? null,
      numericMax: vm.numericMax ?? null,
      decimalPlaces: vm.decimalPlaces ?? null,

      maxCharLength: vm.maxCharLength ?? null,
      caseSensitive: vm.caseSensitive ?? null,

      dateMin: this.toLocalInput(vm.dateMin),
      dateMax: this.toLocalInput(vm.dateMax),

      activeFrom: this.toLocalInput(vm.activeFrom) ?? '',
      activeTo: this.toLocalInput(vm.activeTo)
    }, { emitEvent: true });
  }

  /* ---------- Type guards ---------- */
  isNumericType(): boolean {
    return this.form.get('characteristicDataType')?.value === CharacteristicDataType.Numeric;
  }
  isTextType(): boolean {
    return this.form.get('characteristicDataType')?.value === CharacteristicDataType.Text;
  }
  isDateType(): boolean {
    return this.form.get('characteristicDataType')?.value === CharacteristicDataType.Date;
  }
  isBooleanType(): boolean {
    return this.form.get('characteristicDataType')?.value === CharacteristicDataType.Boolean;
  }
  showConstraints(): boolean {
    return this.isNumericType() || this.isTextType() || this.isDateType();
  }
  getConstraintsTitle(): string {
    const t = this.form.get('characteristicDataType')?.value;
    switch (t) {
      case CharacteristicDataType.Numeric: return 'Numeric Constraints';
      case CharacteristicDataType.Text:    return 'Text Constraints';
      case CharacteristicDataType.Date:    return 'Date Constraints';
      default:                             return 'Constraints';
    }
  }
  getDefaultValuePlaceholder(): string {
    const t = this.form.get('characteristicDataType')?.value;
    switch (t) {
      case CharacteristicDataType.Numeric:  return 'e.g., 1.5 or 2,75';
      case CharacteristicDataType.Text:     return 'e.g., Standard Value';
      case CharacteristicDataType.Date:     return 'e.g., 2024-12-31';
      case CharacteristicDataType.Boolean:  return 'true or false';
      default:                              return 'Default value';
    }
  }

  onDataTypeChange() {
    // reset des contraintes quand on change de type (l'UI est lockée, mais on garde la logique)
    this.form.patchValue({
      numericMin: null,
      numericMax: null,
      decimalPlaces: null,
      maxCharLength: null,
      caseSensitive: null,
      dateMin: null,
      dateMax: null,
      allowNegativeValues: false
    });
  }

  /* ---------- Utils UI ---------- */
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

    if (f.errors?.['dateOrder'])   msgs.push('Active To must be on or after Active From.');
    if (f.errors?.['numericRange']) msgs.push(f.errors['numericRange']);
    if (f.errors?.['dateRange'])    msgs.push(f.errors['dateRange']);

    const req = (k: string, msg: string) => f.get(k)?.errors?.['required'] && msgs.push(msg);

    req('code', 'Code is required.');
    if (f.get('code')?.errors?.['maxlength']) msgs.push('Code must be ≤ 100 characters.');
    if (f.get('code')?.errors?.['pattern'])   msgs.push('Code must contain only uppercase letters, digits, "_" or "-".');

    if (f.get('description')?.errors?.['maxlength']) msgs.push('Description must be ≤ 500 characters.');
    req('characteristicDataType', 'Data Type must be selected.');
    req('unitOfMeasure', 'Unit of Measure must be selected.');
    req('activeFrom', 'Active From is required.');

    if (f.get('decimalPlaces')?.errors?.['min'] || f.get('decimalPlaces')?.errors?.['max']) {
      msgs.push('Decimal places must be between 0 and 9.');
    }
    if (f.get('maxCharLength')?.errors?.['min']) {
      msgs.push('Max length must be greater than 0.');
    }

    return msgs;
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
    const raw = this.form.getRawValue(); // inclut les contrôles disabled

    const payload: UpdateCharacteristicPayload = {
      id: Number(raw.id ?? 0),
      code: String(raw.code ?? '').trim(),
      description: (raw.description ?? '')?.trim() || null,

      characteristicDataType: raw.characteristicDataType as CharacteristicDataType,
      unitOfMeasure: raw.unitOfMeasure as UnitOfMeasure,

      multipleValuesAllowed: !!raw.multipleValuesAllowed,
      allowNegativeValues: !!raw.allowNegativeValues,
      defaultValue: (raw.defaultValue ?? '')?.trim() || null,

      numericMin: raw.numericMin,
      numericMax: raw.numericMax,
      decimalPlaces: raw.decimalPlaces,

      maxCharLength: raw.maxCharLength,
      caseSensitive: raw.caseSensitive,

      dateMin: this.toIsoUtc(raw.dateMin ?? null),
      dateMax: this.toIsoUtc(raw.dateMax ?? null),

      activeFrom: this.toIsoUtc(raw.activeFrom) ?? new Date().toISOString(),
      activeTo: this.toIsoUtc(raw.activeTo ?? null)
    };

    this.api.update(payload).subscribe({
      next: (msg) => {
        this.loading.set(false);
        this.toast.success(msg || 'Characteristic updated successfully.', 6000);
        this.router.navigate(['/characteristics']);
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
    // remet les valeurs chargées initialement
    if (this.initialRaw) {
      this.submitted = false;
      this.form.reset(this.initialRaw);
      // re-lock après reset pour éviter une réactivation accidentelle
      this.form.get('characteristicDataType')?.disable({ emitEvent: false });
    }
  }

  cancel() {
    this.router.navigate(['/characteristics']);
  }
}
