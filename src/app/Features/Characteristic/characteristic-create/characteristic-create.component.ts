import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import {
  ReactiveFormsModule, FormBuilder, Validators,
  AbstractControl, ValidationErrors, AsyncValidatorFn
} from '@angular/forms';
import { of, timer } from 'rxjs';
import { map, switchMap, catchError } from 'rxjs/operators';

import { ToastService } from '../../../core/ui/toast.service';
import { 
  CharacteristicService, 
  AddCharacteristicPayload 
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

/** Group validator: ActiveTo >= ActiveFrom (si ActiveTo fourni) */
function validityWindowValidator(group: AbstractControl): ValidationErrors | null {
  const start = group.get('activeFrom')?.value as string;
  const end = group.get('activeTo')?.value as string | null;
  if (!start || !end) return null;
  const s = new Date(start);
  const e = new Date(end);
  if (isFinite(+s) && isFinite(+e) && e < s) return { dateOrder: true };
  return null;
}

/** Numeric range validator */
function numericRangeValidator(group: AbstractControl): ValidationErrors | null {
  const min = group.get('numericMin')?.value as number | null;
  const max = group.get('numericMax')?.value as number | null;
  if (min != null && max != null && max < min) {
    return { numericRange: 'Max value must be greater than or equal to Min value.' };
  }
  return null;
}

/** Date range validator */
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

/** Default value validator based on data type */
function defaultValueValidator(group: AbstractControl): ValidationErrors | null {
  const dataType = group.get('characteristicDataType')?.value as CharacteristicDataType;
  const defaultValue = group.get('defaultValue')?.value as string | null;
  
  if (!defaultValue) return null;

  switch (dataType) {
    case CharacteristicDataType.Numeric:
      // Support virgule/point
      const numericValue = defaultValue.replace(/\s+/g, '').replace(',', '.');
      if (isNaN(Number(numericValue))) {
        return { defaultValueInvalid: 'Default value must be a valid number.' };
      }
      break;

    case CharacteristicDataType.Boolean:
      const boolValue = defaultValue.toLowerCase().trim();
      if (!['true', 'false', '1', '0'].includes(boolValue)) {
        return { defaultValueInvalid: 'Default value must be "true" or "false".' };
      }
      break;

    case CharacteristicDataType.Date:
      const dateValue = new Date(defaultValue);
      if (isNaN(dateValue.getTime())) {
        return { defaultValueInvalid: 'Default value must be a valid date.' };
      }
      break;

    case CharacteristicDataType.Text:
      // Text is always valid
      break;
  }

  return null;
}

/** Async validator: unicité du Code */
function codeUniqueValidator(api: CharacteristicService): AsyncValidatorFn {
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
  selector: 'app-characteristic-create',
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  templateUrl: './characteristic-create.component.html',
  styleUrls: ['./characteristic-create.component.scss']
})
export class CharacteristicCreateComponent implements OnInit {
  private fb = inject(FormBuilder);
  private router = inject(Router);
  private toast = inject(ToastService);
  private api = inject(CharacteristicService);

  loading = signal(false);
  submitted = false;
  title = computed(() => 'Create Characteristic');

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
    code: ['', {
      validators: [
        Validators.required, 
        Validators.maxLength(100),
        Validators.pattern(/^[A-Z0-9_\-]{2,100}$/)
      ],
      asyncValidators: [codeUniqueValidator(this.api)],
      updateOn: 'blur'
    }],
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
    // Set default active from to current date/time
    const now = new Date();
    now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
    this.form.patchValue({
      activeFrom: now.toISOString().slice(0, 16)
    });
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
    const dataType = this.form.get('characteristicDataType')?.value;
    switch (dataType) {
      case CharacteristicDataType.Numeric: return 'Numeric Constraints';
      case CharacteristicDataType.Text: return 'Text Constraints';
      case CharacteristicDataType.Date: return 'Date Constraints';
      default: return 'Constraints';
    }
  }

  getDefaultValuePlaceholder(): string {
    const dataType = this.form.get('characteristicDataType')?.value;
    switch (dataType) {
      case CharacteristicDataType.Numeric: return 'e.g., 1.5 or 2,75';
      case CharacteristicDataType.Text: return 'e.g., Standard Value';
      case CharacteristicDataType.Date: return 'e.g., 2024-12-31';
      case CharacteristicDataType.Boolean: return 'true or false';
      default: return 'Default value';
    }
  }

  onDataTypeChange() {
    // Reset constraints when data type changes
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

    if (f.errors?.['dateOrder']) msgs.push('Active To must be on or after Active From.');
    if (f.errors?.['numericRange']) msgs.push(f.errors['numericRange']);
    if (f.errors?.['dateRange']) msgs.push(f.errors['dateRange']);

    const req = (k: string, msg: string) => f.get(k)?.errors?.['required'] && msgs.push(msg);
    
    req('code', 'Code is required.');
    if (f.get('code')?.errors?.['maxlength']) msgs.push('Code must be ≤ 100 characters.');
    if (f.get('code')?.errors?.['pattern']) msgs.push('Code must contain only uppercase letters, digits, "_" or "-".');
    if (f.get('code')?.errors?.['codeTaken']) msgs.push('This code is already in use.');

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
    const payload: AddCharacteristicPayload = {
      code: (raw.code ?? '').trim(),
      description: (raw.description ?? '')?.trim() || null,
      characteristicDataType: raw.characteristicDataType as CharacteristicDataType,
      unitOfMeasure: raw.unitOfMeasure as UnitOfMeasure,
      multipleValuesAllowed: !!raw.multipleValuesAllowed,
      allowNegativeValues: !!raw.allowNegativeValues,
      defaultValue: (raw.defaultValue ?? '')?.trim() || null,

      // Numeric constraints
      numericMin: raw.numericMin,
      numericMax: raw.numericMax,
      decimalPlaces: raw.decimalPlaces,

      // Text constraints
      maxCharLength: raw.maxCharLength,
      caseSensitive: raw.caseSensitive,

      // Date constraints
      dateMin: this.toIsoUtc(raw.dateMin ?? null),
      dateMax: this.toIsoUtc(raw.dateMax ?? null),

      // Validity
      activeFrom: this.toIsoUtc(raw.activeFrom) ?? new Date().toISOString(),
      activeTo: this.toIsoUtc(raw.activeTo ?? null)
    };

    this.api.create(payload).subscribe({
      next: (msg) => {
        this.loading.set(false);
        this.toast.success(msg || 'Characteristic created successfully.', 6000);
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
    this.submitted = false;
    const now = new Date();
    now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
    
    this.form.reset({
      code: '',
      description: '',
      characteristicDataType: null,
      unitOfMeasure: UnitOfMeasure.None,
      multipleValuesAllowed: false,
      allowNegativeValues: false,
      defaultValue: '',
      numericMin: null,
      numericMax: null,
      decimalPlaces: null,
      maxCharLength: null,
      caseSensitive: null,
      dateMin: null,
      dateMax: null,
      activeFrom: now.toISOString().slice(0, 16),
      activeTo: ''
    });
  }

  cancel() {
    this.router.navigate(['/characteristics']);
  }
}