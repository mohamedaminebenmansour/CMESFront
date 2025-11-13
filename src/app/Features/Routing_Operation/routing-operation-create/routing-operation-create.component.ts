import { Component, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  ReactiveFormsModule,
  FormBuilder,
  Validators,
  AbstractControl,
  AsyncValidatorFn,
  FormGroup,
  FormControl
} from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { catchError, map, of, switchMap, timer } from 'rxjs';

import { ToastService } from '../../../core/ui/toast.service';

import { TimeUnit, UnitOfMeasure } from '../../../core/enum';
import {
  RoutingOperationService,
  AddRoutingOperationPayload
} from '../../../core/service/routing-operation.service';
import { RoutingService } from '../../../core/service/routing.service';
import { WorkCenterService } from '../../../core/service/work-center.service';
import { PlantService } from '../../../core/service/plant.service';

/* ---------------- Helpers ---------------- */

type Opt<T = string> = { value: T; label: string };

/** Parse case-insensitive vers un enum (clé OU valeur) */
function parseEnumValue<T>(enm: any, v: string | null | undefined): T | undefined {
  if (!v) return undefined;
  if (Object.prototype.hasOwnProperty.call(enm, v)) return enm[v] as T;
  const values = Object.values(enm) as any[];
  if (values.includes(v)) return v as unknown as T;
  const k = Object.keys(enm).find(k0 => k0.toLowerCase() === v.toLowerCase());
  return k ? (enm[k] as T) : undefined;
}

/* ================= Async validators ================= */

function routingExistsValidator(api: RoutingService): AsyncValidatorFn {
  return (ctrl: AbstractControl) => {
    const code = String(ctrl.value ?? '').trim();
    if (!code) return of(null);
    return timer(300).pipe(
      switchMap(() => api.existsByCode(code)),
      map(exists => (exists ? null : { routingNotFound: true })),
      catchError(() => of(null))
    );
  };
}

function workCenterExistsValidator(api: WorkCenterService): AsyncValidatorFn {
  return (ctrl: AbstractControl) => {
    const name = String(ctrl.value ?? '').trim();
    if (!name) return of(null);
    return timer(300).pipe(
      switchMap(() => api.existsByName(name)),
      map(exists => (exists ? null : { workCenterNotFound: true })),
      catchError(() => of(null))
    );
  };
}

function plantExistsValidator(api: PlantService): AsyncValidatorFn {
  return (ctrl: AbstractControl) => {
    const code = String(ctrl.value ?? '').trim();
    if (!code) return of(null);
    return timer(300).pipe(
      switchMap(() => api.existsByCode(code)),
      map(exists => (exists ? null : { plantNotFound: true })),
      catchError(() => of(null))
    );
  };
}

/** Unicité OperationNumber dans un Routing donné */
function opNumberUniqueInRoutingValidator(
  opApi: RoutingOperationService,
  routingCtrl: () => AbstractControl
): AsyncValidatorFn {
  return (ctrl: AbstractControl) => {
    const opNumber = String(ctrl.value ?? '').trim();
    const routingCode = String(routingCtrl()?.value ?? '').trim();
    if (!opNumber || !routingCode) return of(null);

    return timer(350).pipe(
      switchMap(() => opApi.search({ routingCode, query: opNumber, take: 1 })),
      map(list => {
        const found = (list ?? []).some(x =>
          (x.routingCode || '').trim() === routingCode &&
          (x.operationNumber || '').trim() === opNumber
        );
        return found ? { opNumberAlreadyExists: true } : null;
      }),
      catchError(() => of(null))
    );
  };
}

/* ================= Typed form model ================= */

type FormModel = {
  routingCode: FormControl<string>;
  workCenterName: FormControl<string>;
  operationNumber: FormControl<string>;
  description: FormControl<string>;

  plantCode: FormControl<string>;

  sequence: FormControl<number>;
  setupTime: FormControl<number>;
  machineTime: FormControl<number>;
  laborTime: FormControl<number>;

  timeUnit: FormControl<TimeUnit>;
  baseQuantity: FormControl<number>;
  unitOfMeasure: FormControl<UnitOfMeasure>;
};

@Component({
  selector: 'app-routing-operation-create',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  templateUrl: './routing-operation-create.component.html',
  styleUrls: ['./routing-operation-create.component.scss'],
})
export class RoutingOperationCreateComponent {
  /* Services */
  private fb      = inject(FormBuilder);
  private route   = inject(ActivatedRoute);
  private router  = inject(Router);
  private toast   = inject(ToastService);

  private api     = inject(RoutingOperationService);
  private routing = inject(RoutingService);
  private wcApi   = inject(WorkCenterService);
  private plant   = inject(PlantService);

  /* UI state */
  loading   = signal(false);
  submitted = false;
  title     = computed(() => 'Create Routing Operation');

  /* Dropdown data */
  routingCodes  = signal<string[]>([]);
  plantCodes    = signal<string[]>([]);
  workCenters   = signal<string[]>([]);

  /* Enums → options */
  timeUnitOptions: Opt<TimeUnit>[] = Object
    .keys(TimeUnit)
    .filter(k => isNaN(Number(k)))
    .map(k => ({ label: k, value: (TimeUnit as any)[k] as TimeUnit }));

  uomOptions: Opt<UnitOfMeasure>[] = Object
    .keys(UnitOfMeasure)
    .filter(k => isNaN(Number(k)))
    .map(k => ({ label: k, value: (UnitOfMeasure as any)[k] as UnitOfMeasure }));

  /* ----------- Form (déclaré d’abord, initialisé ensuite) ----------- */
  form!: FormGroup<FormModel>;

  /* ----------- Lifecycle ----------- */
  ngOnInit() {
    // 1) Init form
    this.form = this.fb.group<FormModel>({
      routingCode:    this.fb.control('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(200)], asyncValidators: [routingExistsValidator(this.routing)], updateOn: 'blur' }),
      workCenterName: this.fb.control('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(200)], asyncValidators: [workCenterExistsValidator(this.wcApi)], updateOn: 'blur' }),
      operationNumber:this.fb.control('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(50)], updateOn: 'blur' }),
      description:    this.fb.control('', { nonNullable: true, validators: [Validators.maxLength(500)] }),

      plantCode:      this.fb.control('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(20)], asyncValidators: [plantExistsValidator(this.plant)], updateOn: 'blur' }),

      sequence:       this.fb.control(1, { nonNullable: true, validators: [Validators.required, Validators.min(1)] }),
      setupTime:      this.fb.control(0, { nonNullable: true, validators: [Validators.required, Validators.min(0)] }),
      machineTime:    this.fb.control(0, { nonNullable: true, validators: [Validators.required, Validators.min(0)] }),
      laborTime:      this.fb.control(0, { nonNullable: true, validators: [Validators.required, Validators.min(0)] }),

      timeUnit:       this.fb.control(TimeUnit.Hours, { nonNullable: true, validators: [Validators.required] }),
      baseQuantity:   this.fb.control(0, { nonNullable: true, validators: [Validators.required, Validators.min(0)] }),
      unitOfMeasure:  this.fb.control(UnitOfMeasure.Pc, { nonNullable: true, validators: [Validators.required] }),
    });

    // 2) Async validator dépendant de routingCode
    this.form.controls.operationNumber.addAsyncValidators(
      opNumberUniqueInRoutingValidator(this.api, (): AbstractControl => this.form.controls.routingCode)
    );

    // 3) Charger les listes (selects)
    this.routing.getCodes().pipe(catchError(() => of([] as string[]))).subscribe(list => this.routingCodes.set(list || []));
    this.plant.getCodes().pipe(catchError(() => of([] as string[]))).subscribe(list => this.plantCodes.set(list || []));
    this.wcApi.getNames().pipe(catchError(() => of([] as string[]))).subscribe(list => this.workCenters.set(list || []));

    // 4) Préremplissage via query params
    const qp = this.route.snapshot.queryParamMap;
    const qpRouting  = (qp.get('routingCode')    ?? '').trim();
    const qpPlant    = (qp.get('plantCode')      ?? '').trim();
    const qpWc       = (qp.get('workCenterName') ?? '').trim();
    const qpTimeUnit = parseEnumValue<TimeUnit>(TimeUnit, qp.get('timeUnit') ?? undefined);
    const qpUom      = parseEnumValue<UnitOfMeasure>(UnitOfMeasure, qp.get('uom') ?? qp.get('unitOfMeasure') ?? undefined);

    this.form.patchValue({
      routingCode:    qpRouting || '',
      plantCode:      qpPlant   || '',
      workCenterName: qpWc      || '',
      timeUnit:       qpTimeUnit ?? this.form.controls.timeUnit.value,
      unitOfMeasure:  qpUom ?? this.form.controls.unitOfMeasure.value
    }, { emitEvent: false });

    // 5) Verrouiller routingCode & plantCode (désactivés)
    this.lockFixedFields();
  }

  /** Désactive les champs fixed (gardés au submit via getRawValue) */
  private lockFixedFields() {
    this.form.controls.routingCode.disable({ emitEvent: false });
    this.form.controls.plantCode.disable({ emitEvent: false });
  }

  /* ----------- Helpers UI ----------- */
  hasErr(name: keyof FormModel) {
    const c = this.form.controls[name];
    return !!c && c.invalid && (this.submitted || c.dirty || c.touched);
  }

  get globalErrors(): string[] {
    if (!this.submitted || this.form.valid) return [];
    const f = this.form.controls;
    const msgs: string[] = [];

    // routing
    if (f.routingCode.errors?.['required'])      msgs.push('RoutingCode is required.');
    if (f.routingCode.errors?.['maxlength'])     msgs.push('RoutingCode must be ≤ 200 characters.');
    if (f.routingCode.errors?.['routingNotFound']) msgs.push(`Routing “${f.routingCode.value}” does not exist.`);

    // work center
    if (f.workCenterName.errors?.['required'])   msgs.push('WorkCenterName is required.');
    if (f.workCenterName.errors?.['maxlength'])  msgs.push('WorkCenterName must be ≤ 200 characters.');
    if (f.workCenterName.errors?.['workCenterNotFound']) msgs.push(`WorkCenter “${f.workCenterName.value}” does not exist.`);

    // plant
    if (f.plantCode.errors?.['required'])        msgs.push('PlantCode is required.');
    if (f.plantCode.errors?.['maxlength'])       msgs.push('PlantCode must be ≤ 20 characters.');
    if (f.plantCode.errors?.['plantNotFound'])   msgs.push(`Plant “${f.plantCode.value}” does not exist.`);

    // operation number
    if (f.operationNumber.errors?.['required'])  msgs.push('OperationNumber is required.');
    if (f.operationNumber.errors?.['maxlength']) msgs.push('OperationNumber must be ≤ 50 characters.');
    if (f.operationNumber.errors?.['opNumberAlreadyExists']) {
      msgs.push(`OperationNumber “${f.operationNumber.value}” already exists for Routing “${f.routingCode.value}”.`);
    }

    // sequence & times
    if (f.sequence.errors?.['required'] || f.sequence.errors?.['min']) msgs.push('Sequence must be > 0.');
    if (f.setupTime.errors?.['required'] || f.setupTime.errors?.['min']) msgs.push('SetupTime must be ≥ 0.');
    if (f.machineTime.errors?.['required'] || f.machineTime.errors?.['min']) msgs.push('MachineTime must be ≥ 0.');
    if (f.laborTime.errors?.['required'] || f.laborTime.errors?.['min']) msgs.push('LaborTime must be ≥ 0.');

    // enums & others
    if (f.timeUnit.errors?.['required'])         msgs.push('TimeUnit is invalid.');
    if (f.baseQuantity.errors?.['required'] || f.baseQuantity.errors?.['min']) msgs.push('BaseQuantity must be ≥ 0.');
    if (f.unitOfMeasure.errors?.['required'])    msgs.push('UnitOfMeasure is invalid.');

    // description
    if (f.description.errors?.['maxlength'])     msgs.push('Description must be ≤ 500 characters.');

    return msgs;
  }

  /* ----------- Actions ----------- */

  save() {
    this.submitted = true;

    // retrigger async validators si pas “blur”
    this.form.controls.routingCode.updateValueAndValidity();
    this.form.controls.workCenterName.updateValueAndValidity();
    this.form.controls.plantCode.updateValueAndValidity();
    this.form.controls.operationNumber.updateValueAndValidity();

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.toast.warning('Please review the highlighted fields.');
      return;
    }

    this.loading.set(true);
    const raw = this.form.getRawValue(); // ✅ inclut les champs disabled

    const payload: AddRoutingOperationPayload = {
      routingCode:    raw.routingCode.trim(),
      workCenterName: raw.workCenterName.trim(),
      operationNumber:raw.operationNumber.trim(),
      description:     (raw.description || '').trim() || null,

      plantCode: raw.plantCode.trim(),

      sequence:     Number(raw.sequence ?? 0),
      setupTime:    Number(raw.setupTime ?? 0),
      machineTime:  Number(raw.machineTime ?? 0),
      laborTime:    Number(raw.laborTime ?? 0),

      timeUnit:      raw.timeUnit,
      baseQuantity:  Number(raw.baseQuantity ?? 0),
      unitOfMeasure: raw.unitOfMeasure,
    };

    this.api.create(payload).subscribe({
      next: (res) => {
        this.loading.set(false);
        const msg = (typeof res === 'string' && res.trim())
          ? res
          : `Routing operation “${payload.operationNumber}” created successfully.`;
        this.toast.success(msg, 8000);

        if (payload.routingCode) {
          this.router.navigate(['/routing-operations'], { queryParams: { routingCode: payload.routingCode } });
        } else {
          this.router.navigate(['/routing-operations']);
        }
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
      routingCode: '',
      workCenterName: '',
      operationNumber: '',
      description: '',
      plantCode: '',
      sequence: 1,
      setupTime: 0,
      machineTime: 0,
      laborTime: 0,
      timeUnit: TimeUnit.Hours,
      baseQuantity: 0,
      unitOfMeasure: UnitOfMeasure.Pc,
    });
    // garder routing/plant désactivés après reset
    this.lockFixedFields();
  }

  cancel() {
    this.router.navigate(['/routing-operations']);
  }
}
