import { Component, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import {
  ReactiveFormsModule, FormBuilder, Validators,
  AbstractControl, ValidationErrors, AsyncValidatorFn, FormGroup
} from '@angular/forms';
import { of } from 'rxjs';
import { map, switchMap, catchError } from 'rxjs/operators';

import { ToastService } from '../../../core/ui/toast.service';
import { BomHeaderService } from '../../../core/service/bom-header.service';
import { RoutingService } from '../../../core/service/routing.service';
import {
  ProductionVersionService,
  UpdateProductionVersionPayload
} from '../../../core/service/production-version.service';

import {
  Usage, RoutingStatus, UnitOfMeasure, ProcurementType,
  UOM_OPTIONS, UOM_LABEL
} from '../../../core/enum';

/* ---------------- Validators ---------------- */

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

/** Form-level async validator
 *  - factors > 0
 *  - =1 si Unit == BOM/ROUTING ; ≠1 si Unit ≠ BOM/ROUTING
 *  - fenêtre des lots (convertie via factorToRouting) ⊆ fenêtre routing
 */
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

            // =1 when units equal
            if (bomInfo && bomInfo.unit != null && unit === bomInfo.unit && fBom !== 1) {
              errors['factorBomEqUnit'] = true;
            }
            if (r && unit === r.unit && fRout !== 1) {
              errors['factorRoutingEqUnit'] = true;
            }

            // ≠1 when units differ
            if (bomInfo && bomInfo.unit != null && unit !== bomInfo.unit && fBom === 1) {
              errors['factorBomNeq1WhenUnitsDiffer'] = true;
            }
            if (r && unit !== r.unit && fRout === 1) {
              errors['factorRoutingNeq1WhenUnitsDiffer'] = true;
            }

            // lot window inside routing window (after conversion)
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

/* ---------------- Labels & options ---------------- */

type Opt<T = string> = { value: T; label: string };

const USAGE_LABEL: Record<string, string> = {
  Production: 'Production', Engineering: 'Engineering', Design: 'Design'
};
const STATUS_LABEL: Record<string, string> = {
  CreationPhase: 'Creation Phase', ReleasedPhase: 'Released Phase', Released: 'Released',
  OnHold: 'On Hold', UnderReview: 'Under Review', Checked: 'Checked',
  AwaitingRelease: 'Awaiting Release', InChange: 'In Change', Blocked: 'Blocked',
  Obsolete: 'Obsolete', DeletionFlagged: 'Deletion Flagged', Archived: 'Archived'
};
const PROCUREMENT_LABEL: Record<string, string> = {
  External: 'External', InHouse: 'In House', None: 'None',
  Consignment: 'Consignment', Subcontracting: 'Subcontracting'
};

@Component({
  standalone: true,
  selector: 'app-production-version-update',
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  templateUrl: './production-version-update.component.html',
  styleUrls: ['./production-version-update.component.scss']
})
export class ProductionVersionUpdateComponent {
  private fb = inject(FormBuilder);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private toast = inject(ToastService);

  private boms = inject(BomHeaderService);
  private routings = inject(RoutingService);
  private pvApi = inject(ProductionVersionService);

  loading = signal(false);
  submitted = false;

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

  private _loaded = signal<any | null>(null);
  loaded = computed(() => this._loaded());

  title = computed(() =>
    this._loaded() ? `Update Production Version` : 'Update Production Version'
  );

  form = this.fb.group({
    id: [{ value: 0, disabled: true }, [Validators.required]],
    code: [{ value: '', disabled: true }],

    materialName: [{ value: '', disabled: true }, [Validators.required, Validators.maxLength(200)]],
    bomHeaderNumber: [{ value: '', disabled: true }, [Validators.required]],
    routingCode: [{ value: '', disabled: true }, [Validators.required]],
    plantCode: [{ value: '', disabled: true }, [Validators.required, Validators.maxLength(20)]],

    validFrom: ['', [Validators.required]],
    validTo: [''],

    fromLotSize: [0, [Validators.min(0.0001)]],
    toLotSize: [0, [Validators.min(0.0001)]],

    unit: [UnitOfMeasure.Pc as any, [Validators.required]],
    unitFactorToBom: [1, [Validators.min(0.000001)]],
    unitFactorToRouting: [1, [Validators.min(0.000001)]],

    status: [RoutingStatus.Released as any, [Validators.required]],
    usage: [Usage.Production as any, [Validators.required]],
    priority: [0],
    procurementType: [null as ProcurementType | null]
  }, {
    validators: [lotAndDateValidator],
    asyncValidators: [pvBusinessValidator(this.boms, this.routings)]
  });

  ngOnInit() {
    const id = Number(this.route.snapshot.paramMap.get('id') ?? 0);
    if (!id) {
      this.toast.error('Invalid Production Version id.', 6000);
      this.cancel();
      return;
    }
    this.fetch(id);
  }

  private fetch(id: number) {
    this.loading.set(true);
    this.pvApi.getById(id).subscribe({
      next: (pv: any) => {
        this.loading.set(false);
        if (!pv) {
          this.toast.error(`Production Version ${id} not found.`, 8000);
          this.cancel(); return;
        }
        this._loaded.set(pv);
        this.form.setValue({
          id: pv.id ?? 0,
          code: pv.code ?? '',
          materialName: pv.materialName ?? '',
          bomHeaderNumber: pv.bomHeaderNumber ?? '',
          routingCode: pv.routingCode ?? '',
          plantCode: pv.plantCode ?? '',

          validFrom: this.toLocalDatetime(pv.validFrom),
          validTo: this.toLocalDatetime(pv.validTo),

          fromLotSize: pv.fromLotSize ?? 0,
          toLotSize: pv.toLotSize ?? 0,

          unit: pv.unit ?? UnitOfMeasure.Pc,
          unitFactorToBom: pv.unitFactorToBom ?? 1,
          unitFactorToRouting: pv.unitFactorToRouting ?? 1,

          status: pv.status ?? RoutingStatus.Released,
          usage: pv.usage ?? Usage.Production,
          priority: pv.priority ?? 0,
          procurementType: pv.procurementType ?? null
        });

        // lock identity/foreign keys
        this.form.get('id')?.disable();
        this.form.get('code')?.disable();
        this.form.get('materialName')?.disable();
        this.form.get('bomHeaderNumber')?.disable();
        this.form.get('routingCode')?.disable();
        this.form.get('plantCode')?.disable();
      },
      error: () => {
        this.loading.set(false);
        this.toast.error('Failed to load Production Version.', 8000);
        this.cancel();
      }
    });
  }

  resetToLoaded() {
    const pv = this._loaded();
    if (!pv) return;
    this.form.reset({
      id: pv.id ?? 0,
      code: pv.code ?? '',
      materialName: pv.materialName ?? '',
      bomHeaderNumber: pv.bomHeaderNumber ?? '',
      routingCode: pv.routingCode ?? '',
      plantCode: pv.plantCode ?? '',

      validFrom: this.toLocalDatetime(pv.validFrom),
      validTo: this.toLocalDatetime(pv.validTo),

      fromLotSize: pv.fromLotSize ?? 0,
      toLotSize: pv.toLotSize ?? 0,

      unit: pv.unit ?? UnitOfMeasure.Pc,
      unitFactorToBom: pv.unitFactorToBom ?? 1,
      unitFactorToRouting: pv.unitFactorToRouting ?? 1,

      status: pv.status ?? RoutingStatus.Released,
      usage: pv.usage ?? Usage.Production,
      priority: pv.priority ?? 0,
      procurementType: pv.procurementType ?? null
    });
    this.form.markAsPristine();
    this.form.updateValueAndValidity();

    // keep locked
    this.form.get('id')?.disable();
    this.form.get('code')?.disable();
    this.form.get('materialName')?.disable();
    this.form.get('bomHeaderNumber')?.disable();
    this.form.get('routingCode')?.disable();
    this.form.get('plantCode')?.disable();
  }

  hasErr(key: keyof typeof this.form.controls) {
    const c = this.form.get(key as string);
    return !!c && c.invalid && (this.submitted || c.dirty || c.touched);
  }

  get globalErrors(): string[] {
    if (!this.submitted || this.form.valid) return [];
    const f = this.form; const msgs: string[] = [];

    if (f.errors?.['lotSize']) msgs.push('FromLotSize must be > 0 and ToLotSize ≥ FromLotSize.');
    if (f.errors?.['dateOrder']) msgs.push('ValidFrom must be strictly earlier than ValidTo.');
    if (f.errors?.['lotWindowOutOfRouting']) msgs.push('Converted lot window must fit within the Routing window.');

    if (f.errors?.['factorBom']) msgs.push('Factor to BOM must be > 0.');
    if (f.errors?.['factorRouting']) msgs.push('Factor to Routing must be > 0.');
    if (f.errors?.['factorBomEqUnit']) msgs.push('Unit equals BOM.Unit, so Factor to BOM must be 1.');
    if (f.errors?.['factorBomNeq1WhenUnitsDiffer']) msgs.push('Unit differs from BOM.Unit, so Factor to BOM must not be 1.');
    if (f.errors?.['factorRoutingEqUnit']) msgs.push('Unit equals Routing.Unit, so Factor to Routing must be 1.');
    if (f.errors?.['factorRoutingNeq1WhenUnitsDiffer']) msgs.push('Unit differs from Routing.Unit, so Factor to Routing must not be 1.');

    const req = (k: string, msg: string) => f.get(k)?.errors?.['required'] && msgs.push(msg);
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

  private toLocalDatetime(iso?: string | null): string {
    if (!iso) return '';
    const d = new Date(iso);
    if (!isFinite(+d)) return '';
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  private scrollToFirstError() {
    const el = document.querySelector('.field.is-invalid, .ng-invalid') as HTMLElement | null;
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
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
      this.scrollToFirstError();
      return;
    }

    const raw = this.form.getRawValue();
    const pv = this._loaded();
    if (!pv) return;

    const payload: UpdateProductionVersionPayload = {
      id: pv.id,
      code: pv.code ?? null,

      // immutables renvoyés tels quels (le backend protège)
      materialName: pv.materialName,
      bomHeaderNumber: pv.bomHeaderNumber,
      routingCode: pv.routingCode,
      plantCode: pv.plantCode,

      validFrom: this.toIsoUtc(raw.validFrom) ?? new Date().toISOString(),
      validTo: this.toIsoUtc(raw.validTo),

      fromLotSize: Number(raw.fromLotSize ?? 0),
      toLotSize: Number(raw.toLotSize ?? 0),

      unit: raw.unit as UnitOfMeasure,
      unitFactorToBom: Number(raw.unitFactorToBom ?? 0),
      unitFactorToRouting: Number(raw.unitFactorToRouting ?? 0),

      status: raw.status as RoutingStatus,
      priority: raw.priority ?? null,
      usage: raw.usage as Usage,

      procurementType: (raw.procurementType as ProcurementType | null) ?? null
    };

    this.loading.set(true);
    this.pvApi.update(payload).subscribe({
      next: (msg) => {
        this.loading.set(false);
        this.toast.success(msg || 'Production Version updated.', 6000);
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

  cancel() { this.router.navigate(['/production-versions']); }
}
