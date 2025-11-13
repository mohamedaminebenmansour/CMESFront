import { Component, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import {
  ReactiveFormsModule, FormBuilder, Validators,
  AbstractControl, ValidationErrors, AsyncValidatorFn, FormGroup
} from '@angular/forms';
import { of, timer, combineLatest } from 'rxjs';
import { map, switchMap, catchError } from 'rxjs/operators';

import { ToastService } from '../../../core/ui/toast.service';

import { MaterialService } from '../../../core/service/material.service';
import { PlantService } from '../../../core/service/plant.service';
import { ProcessService } from '../../../core/service/process.service';
import { ProductionVersionService } from '../../../core/service/production-version.service';
import { ProductionOrderService, AddProductionOrderPayload } from '../../../core/service/production-order.service';

import {
  UnitOfMeasure, ProductionOrderStatus, Status
} from '../../../core/enum';

/* ======= toggle: front async rules or backend-only ======= */
const USE_ASYNC_FRONT_VALIDATORS = true;

/* ---------- helpers ---------- */
type Opt<T = string> = { value: T; label: string };

const STATUS_LABEL: Record<string, string> = {
  Created: 'Created', InProgress: 'In progress', Completed: 'Completed', Cancelled: 'Cancelled'
};

const UOM_LABEL: Record<string, string> = {
  None: '—', Pc: 'Pc', Kg: 'Kg', g: 'g', L: 'L', m: 'm', Km: 'Km', h: 'h'
};

// force ISO string (corrige Date -> string)
const iso = (v: any): string | null =>
  v == null ? null : (typeof v === 'string' ? v : new Date(v).toISOString());

/* ---------- async: existence / business checks (optionnel) ---------- */
function plantExistsValidator(plantApi: PlantService): AsyncValidatorFn {
  return (ctrl: AbstractControl) => {
    const code = String(ctrl.value ?? '').trim();
    if (!code || !USE_ASYNC_FRONT_VALIDATORS) return of(null);
    return timer(200).pipe(
      switchMap(() => plantApi.existsByCode(code)),
      map(ok => (ok ? null : { plantNotFound: true })),
      catchError(() => of(null))
    );
  };
}

function materialAllowedValidator(materialApi: MaterialService): AsyncValidatorFn {
  let cache: string[] | null = null;
  const load = () => materialApi.getActiveSfgFertScrapNamesSmart();
  return (ctrl: AbstractControl) => {
    const name = String(ctrl.value ?? '').trim();
    if (!name || !USE_ASYNC_FRONT_VALIDATORS) return of(null);
    const src$ = cache ? of(cache) : load().pipe(map(list => (cache = list ?? [])));
    return timer(200).pipe(
      switchMap(() => src$),
      map(list => (list.includes(name) ? null : { materialNotAllowed: true })),
      catchError(() => of(null))
    );
  };
}

/** Group-level business: Process active (+ match material.process), PV Released+match material/plant+valid now,
 *  Lot window: plannedQty * factor ∈ [pv.from..pv.to].  */
function poBusinessValidator(
  processApi: ProcessService,
  materialApi: MaterialService,
  pvApi: ProductionVersionService
): AsyncValidatorFn {
  type PvInfo = {
    code: string; status: string; materialName: string; plantCode: string;
    validFrom: string; validTo?: string | null; fromLotSize: number; toLotSize: number;
  } | null;

  let cachePv: Record<string, PvInfo> = {};
  let cacheMatProc: Record<string, string | null> = {}; // materialName -> material.processCode|null
  let cacheProcStatus: Record<string, boolean> = {};    // processCode -> isActive

  return (group: AbstractControl) => {
    if (!USE_ASYNC_FRONT_VALIDATORS) return of(null);

    const fg = group as FormGroup;
    const material = String(fg.get('materialName')?.value ?? '').trim();
    const pvCode   = String(fg.get('productionVersionCode')?.value ?? '').trim();
    const plant    = String(fg.get('plantCode')?.value ?? '').trim();
    const process  = String(fg.get('processCode')?.value ?? '').trim();
    const planned  = Number(fg.get('plannedQuantity')?.value ?? 0);
    const factor   = Number(fg.get('unitFactorToPv')?.value ?? 0);
    const plannedStart = fg.get('plannedStartDate')?.value as string | null;

    if (!material || !pvCode || !plant || !process || !(planned > 0) || !(factor > 0)) return of(null);

    const pv$ = cachePv[pvCode]
      ? of(cachePv[pvCode])
      : pvApi.getByCode(pvCode).pipe(
          map(vm => {
            const info: PvInfo = vm ? {
              code: pvCode,
              status: String(vm.status),
              materialName: vm.materialName,
              plantCode: vm.plantCode,
              validFrom: iso(vm.validFrom)!,  // string
              validTo: iso(vm.validTo),       // string|null
              fromLotSize: vm.fromLotSize,
              toLotSize: vm.toLotSize
            } : null;
            cachePv[pvCode] = info;
            return info;
          }),
          catchError(() => of(null))
        );

    const mat$ = cacheMatProc[material] !== undefined
      ? of(cacheMatProc[material])
      : materialApi.getAll().pipe(
          map(vms => {
            // MaterialVM expose 'name', pas 'materialName'
            const m = (vms || []).find(x => x.name === material);
            cacheMatProc[material] = m?.processCode ?? null;
            return cacheMatProc[material];
          }),
          catchError(() => of(null))
        );

    const proc$ = cacheProcStatus[process] !== undefined
      ? of(cacheProcStatus[process])
      : processApi.getByCode(process, false).pipe(
          map(vm => (cacheProcStatus[process] = String(vm.status) === String(Status.Active))),
          catchError(() => of(false))
        );

    return timer(200).pipe(
      switchMap(() => combineLatest([pv$, mat$, proc$])),
      map(([pv, matProc, procActive]) => {
        const errors: any = {};

        if (!procActive) errors['processNotActive'] = true;
        if (matProc && matProc.length > 0 && matProc !== process) errors['materialProcessMismatch'] = true;

        if (!pv || String(pv.status) !== 'Released' || pv.materialName !== material || pv.plantCode !== plant) {
          errors['pvNotOk'] = true;
        } else {
          const at = plannedStart ? new Date(plannedStart) : new Date();
          const from = new Date(pv.validFrom);
          const to = pv.validTo ? new Date(pv.validTo) : null;
          const inWindow = at >= from && (!to || at <= to);
          if (!inWindow) errors['pvNotOk'] = true;

          // lot window
          const qtyInPv = planned * factor;
          if (!(qtyInPv >= pv.fromLotSize && qtyInPv <= pv.toLotSize)) {
            errors['qtyOutOfPvLot'] = true;
          }
        }

        return Object.keys(errors).length ? errors : null;
      }),
      catchError(() => of(null))
    );
  };
}

/* ---------- sync group validator ---------- */
function poSyncValidator(g: AbstractControl): ValidationErrors | null {
  const planned = Number(g.get('plannedQuantity')?.value ?? 0);
  const produced = Number(g.get('producedQuantity')?.value ?? 0);
  const factor = Number(g.get('unitFactorToPv')?.value ?? 0);
  const status = String(g.get('status')?.value ?? '');

  const ps = g.get('plannedStartDate')?.value as string | null;
  const pe = g.get('plannedEndDate')?.value as string | null;
  const as = g.get('actualStartDate')?.value as string | null;
  const ae = g.get('actualEndDate')?.value as string | null;

  const errs: any = {};

  if (produced > planned) errs['producedGtPlanned'] = true;

  if (ps && pe) {
    const d1 = new Date(ps), d2 = new Date(pe);
    if (isFinite(+d1) && isFinite(+d2) && !(d1 < d2)) errs['plannedOrder'] = true;
  }
  if (as && ae) {
    const d1 = new Date(as), d2 = new Date(ae);
    if (isFinite(+d1) && isFinite(+d2) && !(d1 < d2)) errs['actualOrder'] = true;
  }

  if (status === 'InProgress' && !as) errs['inProgressNeedsStart'] = true;
  if (status === 'Completed') {
    if (!(as && ae)) errs['completedNeedsDates'] = true;
    if (produced !== planned) errs['completedNeedsEqual'] = true;
  }

  if (!(factor > 0)) errs['factorPos'] = true;
  return Object.keys(errs).length ? errs : null;
}

@Component({
  standalone: true,
  selector: 'app-production-order-create',
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  templateUrl: './production-order-create.component.html',
  styleUrls: ['./production-order-create.component.scss']
})
export class ProductionOrderCreateComponent {
  /* services */
  private fb = inject(FormBuilder);
  private router = inject(Router);
  private toast = inject(ToastService);
  private materials = inject(MaterialService);
  private plants = inject(PlantService);
  private processes = inject(ProcessService);
  private pvs = inject(ProductionVersionService);
  private poApi = inject(ProductionOrderService);

  loading = signal(false);
  submitted = false;
  title = computed(() => 'Create Production Order');

  /* options */
  materialOptions: Opt<string>[] = [];
  plantOptions: Opt<string>[] = [];
  pvCodes: string[] = [];
  processCodes: string[] = [];

  unitOptions = Object.values(UnitOfMeasure).filter(v => typeof v === 'string') as string[];
  unitLabel = (u: string) => UOM_LABEL[u] ?? String(u);

  statusOptions: Opt<string>[] = Object.values(ProductionOrderStatus)
    .filter(v => typeof v === 'string')
    .map(v => ({ value: String(v), label: STATUS_LABEL[String(v)] ?? String(v) }));

  form = this.fb.group({
    materialName: ['', {
      validators: [Validators.required, Validators.maxLength(200)],
      asyncValidators: [materialAllowedValidator(this.materials)],
      updateOn: 'blur'
    }],
    productionVersionCode: ['', [Validators.required]],
    processCode: ['', [Validators.required]],
    plantCode: ['', {
      validators: [Validators.required, Validators.maxLength(20)],
      asyncValidators: [plantExistsValidator(this.plants)],
      updateOn: 'blur'
    }],

    status: [ProductionOrderStatus.Created as any, [Validators.required]],
    plannedQuantity: [1, [Validators.min(0.0001)]],
    unit: [UnitOfMeasure.Pc as any, [Validators.required]],
    unitFactorToPv: [1, [Validators.min(0.0000001)]],
    producedQuantity: [0, [Validators.min(0)]],
    priority: [1, [Validators.min(1)]],
    remarks: [''],

    plannedStartDate: [''],
    plannedEndDate: [''],
    actualStartDate: [''],
    actualEndDate: [''],

    reference: [''],
    scrapAllowancePercent: [null as number | null]
  }, {
    validators: [poSyncValidator],
    asyncValidators: [poBusinessValidator(this.processes, this.materials, this.pvs)]
  });

  ngOnInit() {
    /* MATERIALS */
    this.materials.getActiveSfgFertScrapNamesSmart().subscribe({
      next: names => this.materialOptions = (names || []).map(n => ({ value: n, label: n })),
      error: () => this.materialOptions = []
    });

    /* PLANTS */
    this.plants.getCodes().subscribe({
      next: codes => this.plantOptions = (codes || []).map(c => ({ value: c, label: c })),
      error: () => this.plantOptions = []
    });

    /* PVs */
    this.pvs.getCodes().subscribe({
      next: codes => this.pvCodes = codes || [],
      error: () => this.pvCodes = []
    });

    /* PROCESSES */
    this.processes.getCodes().subscribe({
      next: codes => this.processCodes = codes || [],
      error: () => this.processCodes = []
    });

    /* scrap % range validator */
    const scrapCtrl = this.form.get('scrapAllowancePercent');
    scrapCtrl?.addValidators((c) => {
      const v = c.value;
      if (v == null || v === '') return null;
      const n = Number(v);
      return n >= 0 && n <= 100 ? null : { range: true };
    });
  }

  hasErr(key: keyof typeof this.form.controls) {
    const c = this.form.get(key as string);
    return !!c && c.invalid && (this.submitted || c.dirty || c.touched);
  }

  get globalErrors(): string[] {
    if (!this.submitted || this.form.valid) return [];
    const f = this.form, msgs: string[] = [];

    if (f.errors?.['producedGtPlanned']) msgs.push('ProducedQuantity cannot exceed PlannedQuantity.');
    if (f.errors?.['plannedOrder']) msgs.push('PlannedEndDate must be strictly after PlannedStartDate.');
    if (f.errors?.['actualOrder']) msgs.push('ActualEndDate must be strictly after ActualStartDate.');
    if (f.errors?.['inProgressNeedsStart']) msgs.push('When status is InProgress, ActualStartDate is required.');
    if (f.errors?.['completedNeedsDates']) msgs.push('When status is Completed, ActualStartDate and ActualEndDate are required.');
    if (f.errors?.['completedNeedsEqual']) msgs.push('When status is Completed, ProducedQuantity must equal PlannedQuantity.');
    if (f.errors?.['qtyOutOfPvLot']) msgs.push('PlannedQuantity × UnitFactorToPv must fit the PV lot window.');
    if (f.errors?.['pvNotOk']) msgs.push('PV must be Released, match Material & Plant, and be valid at order date.');
    if (f.errors?.['processNotActive']) msgs.push('Process must exist and be Active.');
    if (f.errors?.['materialProcessMismatch']) msgs.push('Material.ProcessCode (if any) must match Process.');

    const req = (k: string, msg: string) => f.get(k)?.errors?.['required'] && msgs.push(msg);
    req('materialName', 'MaterialName is required.');
    req('productionVersionCode', 'ProductionVersionCode is required.');
    req('processCode', 'ProcessCode is required.');
    req('plantCode', 'PlantCode is required.');
    req('status', 'Status must be selected.');
    req('unit', 'Unit is required.');

    if (f.get('materialName')?.errors?.['maxlength']) msgs.push('MaterialName must be ≤ 200 characters.');
    if (f.get('materialName')?.errors?.['materialNotAllowed']) msgs.push('Material must be Active and of type FinishedProduct, SemiFinished, or Scrap.');
    if (f.get('plantCode')?.errors?.['maxlength']) msgs.push('PlantCode must be ≤ 20 chars.');
    if (f.get('plantCode')?.errors?.['plantNotFound']) msgs.push('Plant does not exist.');
    if (f.get('plannedQuantity')?.invalid) msgs.push('PlannedQuantity must be > 0.');
    if (f.get('unitFactorToPv')?.invalid) msgs.push('UnitFactorToPv must be > 0.');
    if (f.get('producedQuantity')?.invalid) msgs.push('ProducedQuantity cannot be negative.');

    const scrap = f.get('scrapAllowancePercent');
    if (scrap?.errors?.['range']) msgs.push('Scrap allowance must be between 0 and 100.');

    return msgs;
  }

  private toIso(local?: string | null): string | null {
    if (!local) return null;
    const d = new Date(local);
    return isFinite(+d) ? d.toISOString() : null;
  }

  save() {
    this.submitted = true;
    this.form.updateValueAndValidity({ onlySelf: false, emitEvent: true });

    /* ✅ On ne bloque plus sur form.pending et on n’affiche plus le toast d’attente */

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
    const payload: AddProductionOrderPayload = {
      status: raw.status as unknown as ProductionOrderStatus,

      plannedQuantity: Number(raw.plannedQuantity ?? 0),
      unit: raw.unit as unknown as UnitOfMeasure,
      unitFactorToPv: Number(raw.unitFactorToPv ?? 0),
      producedQuantity: Number(raw.producedQuantity ?? 0),

      plannedStartDate: this.toIso(raw.plannedStartDate),
      plannedEndDate: this.toIso(raw.plannedEndDate),
      actualStartDate: this.toIso(raw.actualStartDate),
      actualEndDate: this.toIso(raw.actualEndDate),

      priority: Number(raw.priority ?? 1),
      plantCode: (raw.plantCode ?? '').trim(),
      remarks: (raw.remarks ?? '').trim() || null,

      materialName: (raw.materialName ?? '').trim(),
      productionVersionCode: (raw.productionVersionCode ?? '').trim(),
      processCode: (raw.processCode ?? '').trim(),

      reference: (raw.reference ?? '').trim() || null,
      scrapAllowancePercent: raw.scrapAllowancePercent ?? null
    };

    this.poApi.create(payload).subscribe({
      next: (msg) => {
        this.loading.set(false);
        this.toast.success(msg || 'Production Order created.', 6000);
        this.router.navigate(['/production-orders']);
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
      materialName: '',
      productionVersionCode: '',
      processCode: '',
      plantCode: '',
      status: ProductionOrderStatus.Created as any,
      plannedQuantity: 1,
      unit: UnitOfMeasure.Pc as any,
      unitFactorToPv: 1,
      producedQuantity: 0,
      priority: 1,
      remarks: '',
      plannedStartDate: '',
      plannedEndDate: '',
      actualStartDate: '',
      actualEndDate: '',
      reference: '',
      scrapAllowancePercent: null
    });
  }

  cancel() { this.router.navigate(['/production-orders']); }
}
