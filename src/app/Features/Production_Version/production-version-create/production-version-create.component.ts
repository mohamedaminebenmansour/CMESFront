// import ...
import { Component, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import {
  ReactiveFormsModule, FormBuilder, Validators,
  AbstractControl, ValidationErrors, AsyncValidatorFn, FormGroup
} from '@angular/forms';
import { of, timer } from 'rxjs';
import { map, switchMap, catchError } from 'rxjs/operators';

import { ToastService } from '../../../core/ui/toast.service';
import { MaterialService } from '../../../core/service/material.service';
import { PlantService } from '../../../core/service/plant.service';
import { BomHeaderService } from '../../../core/service/bom-header.service';
import { RoutingService } from '../../../core/service/routing.service';
import { ProductionVersionService, AddProductionVersionPayload } from '../../../core/service/production-version.service';

import {
  Usage, RoutingStatus, UnitOfMeasure, ProcurementType,
  UOM_OPTIONS, UOM_LABEL, Status, MaterialType
} from '../../../core/enum';

/* ----------------- helpers ----------------- */
type Opt<T = string> = { value: T; label: string };

const USAGE_LABEL: Record<string, string> = { Production:'Production', Engineering:'Engineering', Design:'Design' };
const STATUS_LABEL: Record<string, string> = {
  CreationPhase:'Creation Phase', ReleasedPhase:'Released Phase', Released:'Released',
  OnHold:'On Hold', UnderReview:'Under Review', Checked:'Checked',
  AwaitingRelease:'Awaiting Release', InChange:'In Change', Blocked:'Blocked',
  Obsolete:'Obsolete', DeletionFlagged:'Deletion Flagged', Archived:'Archived'
};
const PROCUREMENT_LABEL: Record<string, string> = {
  External:'External', InHouse:'In House', None:'None', Consignment:'Consignment', Subcontracting:'Subcontracting'
};

/* ---------- async validators ---------- */
function materialAllowedValidator(materialApi: MaterialService): AsyncValidatorFn {
  let cache: string[] | null = null;

  const loadNames = () =>
    materialApi.getAll().pipe(
      map((vms: any[]) =>
        Array.from(new Set(
          (vms || [])
            .filter(m =>
              (m?.status === Status.Active || m?.status === 'Active') && (
                m?.type === MaterialType.FinishedProduct || m?.type === 'FinishedProduct' ||
                m?.type === MaterialType.SemiFinished  || m?.type === 'SemiFinished'  ||
                m?.type === MaterialType.Scrap         || m?.type === 'Scrap'
              )
            )
            .map(m => m?.name)
            .filter(Boolean)
        ))
      ),
      catchError(() => materialApi.getActiveSfgFertScrapNames())
    );

  return (ctrl: AbstractControl) => {
    const name = String(ctrl.value ?? '').trim();
    if (!name) return of(null);
    const fetch$ = cache ? of(cache) : loadNames().pipe(map(list => (cache = list ?? [])));
    return timer(200).pipe(
      switchMap(() => fetch$),
      map(list => (list.includes(name) ? null : { materialNotAllowed: true })),
      catchError(() => of(null))
    );
  };
}

function plantCodeExistsValidator(plantApi: PlantService): AsyncValidatorFn {
  return (ctrl: AbstractControl) => {
    const code = String(ctrl.value ?? '').trim();
    if (!code) return of(null);
    return timer(200).pipe(
      switchMap(() => plantApi.existsByCode(code)),
      map(ok => (ok ? null : { plantNotFound: true })),
      catchError(() => of(null))
    );
  };
}

/* ---------- group-level sync ---------- */
function lotAndDateValidator(g: AbstractControl): ValidationErrors | null {
  const from = Number(g.get('fromLotSize')?.value ?? 0);
  const to   = Number(g.get('toLotSize')?.value ?? 0);
  const vf   = g.get('validFrom')?.value as string;
  const vt   = g.get('validTo')?.value as string;

  const errs: ValidationErrors = {};
  if (!(from > 0) || !(to > 0) || to < from) errs['lotSize'] = true;

  if (vf && vt) {
    const d1 = new Date(vf), d2 = new Date(vt);
    if (isFinite(+d1) && isFinite(+d2) && !(d1 < d2)) errs['dateOrder'] = true;
  }
  return Object.keys(errs).length ? errs : null;
}

/* ---------- group-level async : BOM/Routing + facteurs + fenêtre ---------- */
/* AJOUT : impose aussi “≠1 quand unités ≠” */
function pvBusinessValidator(bomApi: BomHeaderService, routingApi: RoutingService): AsyncValidatorFn {
  let lastBom = { num: '', unit: null as UnitOfMeasure | null };
  let lastRouting:
    | {
        code: string; materialName: string; plantCode: string; status: RoutingStatus;
        validFrom: Date; validTo: Date | null; unit: UnitOfMeasure;
        fromLotSize: number; toLotSize: number;
      }
    | null = null;

  return (group: AbstractControl) => {
    const fg = group as FormGroup;

    const material = String(fg.get('materialName')?.value ?? '').trim();
    const bomNum   = String(fg.get('bomHeaderNumber')?.value ?? '').trim();
    const routingC = String(fg.get('routingCode')?.value ?? '').trim();
    const plant    = String(fg.get('plantCode')?.value ?? '').trim();

    const unit  = fg.get('unit')?.value as UnitOfMeasure | null;
    const fBom  = Number(fg.get('unitFactorToBom')?.value ?? 0);
    const fRout = Number(fg.get('unitFactorToRouting')?.value ?? 0);
    const from  = Number(fg.get('fromLotSize')?.value ?? 0);
    const to    = Number(fg.get('toLotSize')?.value ?? 0);

    if (!material || !bomNum || !routingC || !plant || !unit || !(from > 0) || !(to > 0) || to < from) {
      return of(null);
    }

    const bom$ = lastBom.num === bomNum
      ? of(lastBom)
      : bomApi.getByNumber(bomNum).pipe(
          map(b => (lastBom = { num: bomNum, unit: b?.unit ?? null })),
          catchError(() => of({ num: bomNum, unit: null }))
        );

    const routing$ = lastRouting && lastRouting.code === routingC
      ? of(lastRouting)
      : routingApi.getByCode(routingC, false).pipe(
          map(vm => {
            lastRouting = {
              code: routingC,
              materialName: vm.materialName,
              plantCode: vm.plantCode,
              status: vm.status,
              validFrom: vm.validFrom ? new Date(vm.validFrom) : new Date(),
              validTo: vm.validTo ? new Date(vm.validTo) : null,
              unit: vm.unit,
              fromLotSize: vm.fromLotSize,
              toLotSize: vm.toLotSize
            };
            return lastRouting;
          }),
          catchError(() => of(null))
        );

    return bom$.pipe(
      switchMap(bomInfo =>
        routing$.pipe(
          map(r => {
            const errors: any = {};

            // BOM ok + fournit unit
            if (!bomInfo || bomInfo.unit == null) errors['bomNotValidForMaterial'] = true;

            // routing usable + match + valid now
            const now = new Date();
            const inWindow = !!r && now >= r.validFrom && (!r.validTo || now <= r.validTo);
            if (!r || r.status !== RoutingStatus.Released || !inWindow ||
                r.materialName !== material || r.plantCode !== plant) {
              errors['routingNotOk'] = true;
            }

            // factors strictly positive
            if (!(fBom > 0)) errors['factorBom'] = true;
            if (!(fRout > 0)) errors['factorRouting'] = true;

            // = 1 quand unités égales
            if (bomInfo && bomInfo.unit != null && unit === bomInfo.unit && fBom !== 1) {
              errors['factorBomEqUnit'] = true;
            }
            if (r && unit === r.unit && fRout !== 1) {
              errors['factorRoutingEqUnit'] = true;
            }

            // ≠ 1 quand unités différentes (NOUVEAU)
            if (bomInfo && bomInfo.unit != null && unit !== bomInfo.unit && fBom === 1) {
              errors['factorBomNeq1WhenUnitsDiffer'] = true;
            }
            if (r && unit !== r.unit && fRout === 1) {
              errors['factorRoutingNeq1WhenUnitsDiffer'] = true;
            }

            // Lot window converti dans fenêtre routing
            if (r) {
              const minInR = from * fRout;
              const maxInR = to * fRout;
              if (!(minInR >= r.fromLotSize && maxInR <= r.toLotSize)) {
                errors['lotWindowOutOfRouting'] = true;
              }
            }

            return Object.keys(errors).length ? errors : null;
          })
        )
      )
    );
  };
}

@Component({
  standalone: true,
  selector: 'app-production-version-create',
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  templateUrl: './production-version-create.component.html',
  styleUrls: ['./production-version-create.component.scss']
})
export class ProductionVersionCreateComponent {
  private fb = inject(FormBuilder);
  private router = inject(Router);
  private toast = inject(ToastService);

  private materials = inject(MaterialService);
  private plants = inject(PlantService);
  private boms = inject(BomHeaderService);
  private routings = inject(RoutingService);
  private pvApi = inject(ProductionVersionService);

  loading = signal(false);
  submitted = false;
  title = computed(() => 'Create Production Version');

  /* options */
  materialOptions: Opt<string>[] = [];
  plantOptions: Opt<string>[] = [];
  bomNumbers: string[] = [];
  routingCodes: string[] = [];

  usageOptions: Opt<string>[] = Object.values(Usage)
    .filter(v => typeof v === 'string')
    .map(v => ({ value: String(v), label: USAGE_LABEL[String(v)] ?? String(v) }));

  statusOptions: Opt<string>[] = Object.values(RoutingStatus)
    .filter(v => typeof v === 'string')
    .map(v => ({ value: String(v), label: STATUS_LABEL[String(v)] ?? String(v) }));

  procurementOptions: Opt<string>[] = Object.values(ProcurementType)
    .filter(v => typeof v === 'string')
    .map(v => ({ value: String(v), label: PROCUREMENT_LABEL[String(v)] ?? String(v) }));

  unitOptions = UOM_OPTIONS as UnitOfMeasure[];
  unitLabel = (u: UnitOfMeasure) => UOM_LABEL[u] ?? String(u);

  form = this.fb.group({
    materialName: ['', {
      validators: [Validators.required, Validators.maxLength(200)],
      asyncValidators: [materialAllowedValidator(this.materials)],
      updateOn: 'blur'
    }],
    bomHeaderNumber: ['', [Validators.required]],
    routingCode: ['', [Validators.required]],
    plantCode: ['', {
      validators: [Validators.required, Validators.maxLength(20)],
      asyncValidators: [plantCodeExistsValidator(this.plants)],
      updateOn: 'blur'
    }],

    status: [RoutingStatus.Released as any, [Validators.required]],
    usage:  [Usage.Production as any, [Validators.required]],
    priority: [0],
    procurementTypeOverride: [null as ProcurementType | null],

    unit: [UnitOfMeasure.Pc as any, [Validators.required]],
    unitFactorToBom: [1, [Validators.min(0.000001)]],
    unitFactorToRouting: [1, [Validators.min(0.000001)]],

    fromLotSize: [1, [Validators.min(0.0001)]],
    toLotSize:   [1, [Validators.min(0.0001)]],

    validFrom: ['', [Validators.required]],
    validTo:   ['']
  }, {
    validators: [lotAndDateValidator],
    asyncValidators: [pvBusinessValidator(this.boms, this.routings)]
  });

  ngOnInit() {
    /* MATERIALS */
    this.materials.getAll().subscribe({
      next: (vms: any[]) => {
        const names = Array.from(new Set(
          (vms || [])
            .filter(m =>
              (m?.status === Status.Active || m?.status === 'Active') && (
                m?.type === MaterialType.FinishedProduct || m?.type === 'FinishedProduct' ||
                m?.type === MaterialType.SemiFinished  || m?.type === 'SemiFinished'  ||
                m?.type === MaterialType.Scrap         || m?.type === 'Scrap'
              )
            )
            .map(m => m?.name)
            .filter(Boolean)
        ));
        this.materialOptions = names.map(n => ({ value: n, label: n }));
      },
      error: () => {
        // fallback si /List échoue
        this.materials.getActiveSfgFertScrapNames().subscribe({
          next: (names) => this.materialOptions = (names || []).map((n: string) => ({ value: n, label: n })),
          error: () => this.materialOptions = []
        });
      }
    });

    /* PLANTS */
    this.plants.getCodes().subscribe({
      next: codes => this.plantOptions = (codes || []).map(c => ({ value: c, label: c })),
      error: () => this.plantOptions = []
    });

    /* BOMs & Routings */
    this.boms.getNumbers().subscribe({
      next: nums => this.bomNumbers = nums || [],
      error: () => this.bomNumbers = []
    });
    this.routings.getCodes().subscribe({
      next: codes => this.routingCodes = codes || [],
      error: () => this.routingCodes = []
    });
  }

  hasErr(key: keyof typeof this.form.controls) {
    const c = this.form.get(key as string);
    return !!c && c.invalid && (this.submitted || c.dirty || c.touched);
  }

  get globalErrors(): string[] {
    if (!this.submitted || this.form.valid) return [];
    const f = this.form, msgs: string[] = [];

    // group-level
    if (f.errors?.['lotSize']) msgs.push('FromLotSize must be > 0 and ToLotSize ≥ FromLotSize.');
    if (f.errors?.['dateOrder']) msgs.push('ValidFrom must be strictly earlier than ValidTo.');
    if (f.errors?.['lotWindowOutOfRouting']) msgs.push('Converted lot window must fit within the Routing window.');

    // BOM & Routing checks
    if (f.errors?.['bomNotValidForMaterial']) msgs.push('BOM must be Active and for the selected Material.');
    if (f.errors?.['routingNotOk']) msgs.push('Routing must be Released, valid now, and match Material & Plant.');

    // factors
    if (f.get('unitFactorToBom')?.invalid || f.errors?.['factorBom']) msgs.push('Factor to BOM must be > 0.');
    if (f.errors?.['factorBomEqUnit']) msgs.push('Unit equals BOM.Unit, so Factor to BOM must be 1.');
    if (f.errors?.['factorBomNeq1WhenUnitsDiffer']) msgs.push('Unit differs from BOM.Unit, so Factor to BOM must not be 1.');

    if (f.get('unitFactorToRouting')?.invalid || f.errors?.['factorRouting']) msgs.push('Factor to Routing must be > 0.');
    if (f.errors?.['factorRoutingEqUnit']) msgs.push('Unit equals Routing.Unit, so Factor to Routing must be 1.');
    if (f.errors?.['factorRoutingNeq1WhenUnitsDiffer']) msgs.push('Unit differs from Routing.Unit, so Factor to Routing must not be 1.');

    // required & autres
    const req = (k: string, msg: string) => f.get(k)?.errors?.['required'] && msgs.push(msg);

    req('materialName', 'MaterialName is required.');
    if (f.get('materialName')?.errors?.['maxlength']) msgs.push('MaterialName must be ≤ 200 characters.');
    if (f.get('materialName')?.errors?.['materialNotAllowed']) msgs.push('Material must be Active and of type FinishedProduct, SemiFinished, or Scrap.');

    req('bomHeaderNumber', 'BOM number is required.');
    req('routingCode', 'RoutingCode is required.');

    req('plantCode', 'PlantCode is required.');
    if (f.get('plantCode')?.errors?.['maxlength']) msgs.push('PlantCode must be ≤ 20 characters.');
    if (f.get('plantCode')?.errors?.['plantNotFound']) msgs.push('Plant does not exist.');

    req('status', 'Status must be selected.');
    req('usage', 'Usage must be selected.');
    req('unit', 'Unit is required.');
    req('validFrom', 'ValidFrom is required.');

    return msgs;
  }

  private toIsoUtc(local?: string | null): string | null {
    if (!local) return null;
    const d = new Date(local);
    return isFinite(+d) ? d.toISOString() : null;
  }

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
    const payload: AddProductionVersionPayload = {
      materialName: (raw.materialName ?? '').trim(),
      bomHeaderNumber: (raw.bomHeaderNumber ?? '').trim(),
      routingCode: (raw.routingCode ?? '').trim(),
      plantCode: (raw.plantCode ?? '').trim(),

      validFrom: this.toIsoUtc(raw.validFrom) ?? new Date().toISOString(),
      validTo: this.toIsoUtc(raw.validTo),

      fromLotSize: Number(raw.fromLotSize ?? 0),
      toLotSize: Number(raw.toLotSize ?? 0),

      status: raw.status as unknown as RoutingStatus,
      priority: raw.priority ?? null,
      usage: raw.usage as unknown as Usage,
      procurementTypeOverride: raw.procurementTypeOverride as (ProcurementType | null),

      unit: raw.unit as unknown as UnitOfMeasure,
      unitFactorToBom: Number(raw.unitFactorToBom ?? 0),
      unitFactorToRouting: Number(raw.unitFactorToRouting ?? 0)
    };

    this.pvApi.create(payload).subscribe({
      next: (msg) => {
        this.loading.set(false);
        this.toast.success(msg || 'Production Version created.', 6000);
        this.router.navigate(['/production-versions']);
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
      bomHeaderNumber: '',
      routingCode: '',
      plantCode: '',
      status: RoutingStatus.Released as any,
      usage: Usage.Production as any,
      priority: 0,
      procurementTypeOverride: null,
      unit: UnitOfMeasure.Pc as any,
      unitFactorToBom: 1,
      unitFactorToRouting: 1,
      fromLotSize: 1,
      toLotSize: 1,
      validFrom: '',
      validTo: ''
    });
  }

  cancel() { this.router.navigate(['/production-versions']); }
}
