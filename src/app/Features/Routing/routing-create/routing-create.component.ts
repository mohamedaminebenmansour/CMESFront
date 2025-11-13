import { Component, inject, signal, computed } from '@angular/core';
import {
  ReactiveFormsModule, FormBuilder, Validators, AbstractControl,
  AsyncValidatorFn, ValidationErrors, FormGroup
} from '@angular/forms';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { catchError, map, of, switchMap, timer } from 'rxjs';

import { ToastService } from '../../../core/ui/toast.service';
import { MaterialService } from '../../../core/service/material.service';
import { PlantService } from '../../../core/service/plant.service';
import { RoutingService, AddRoutingPayload } from '../../../core/service/routing.service';

import {
  Status, MaterialType,
  Usage, RoutingStatus,
  UnitOfMeasure, UOM_OPTIONS, UOM_LABEL
} from '../../../core/enum';

/* ================= Types ================= */
type Opt<T = string> = { value: T; label: string };

/* ================= Async Validators ================= */

/**
 * Matériau autorisé = existe ET (Status=Active) ET (Type ∈ FP/SF/Scrap).
 * On s’appuie sur MaterialService.getActiveSfgFertScrapNamesSmart()
 * qui applique déjà ce filtre côté API/fallback.
 */
function materialAllowedValidator(materialApi: MaterialService): AsyncValidatorFn {
  let cache: Set<string> | null = null;

  return (ctrl: AbstractControl) => {
    const name = String(ctrl.value ?? '').trim();
    if (!name) return of(null);

    const src$ = cache
      ? of(cache)
      : materialApi.getActiveSfgFertScrapNamesSmart().pipe(
          map(list => new Set((list || []).map(s => String(s).trim()))),
          map(set => (cache = set)),
          catchError(() => of(new Set<string>()))
        );

    return timer(200).pipe(
      switchMap(() => src$),
      map(set => (set.has(name) ? null : { materialNotAllowed: true })),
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
      map(exists => (exists ? null : { plantNotFound: true })),
      catchError(() => of(null))
    );
  };
}

/** Un seul main routing par (Material, Plant). */
function mainRoutingUniqueValidator(routingApi: RoutingService) {
  return (group: AbstractControl) => {
    const fg = group as FormGroup;
    const isMain = !!fg.get('isMainRouting')?.value;
    const material = String(fg.get('materialName')?.value ?? '').trim();
    const plant    = String(fg.get('plantCode')?.value ?? '').trim();

    if (!isMain || !material || !plant) return of(null);

    return timer(200).pipe(
      switchMap(() => routingApi.getByMaterialInPlant(material, plant, false)),
      map(list => (Array.isArray(list) && list.some(r => r.isMainRouting)) ? { mainAlreadyExists: true } : null),
      catchError(() => of(null))
    );
  };
}

/** Lots + dates (sync) */
function lotAndDateValidator(g: AbstractControl): ValidationErrors | null {
  const from = Number(g.get('fromLotSize')?.value ?? 0);
  const to   = Number(g.get('toLotSize')?.value ?? 0);
  const vf   = String(g.get('validFrom')?.value ?? '');
  const vt   = String(g.get('validTo')?.value ?? '');

  const errs: ValidationErrors = {};
  if (!(from >= 0) || !(to >= from)) errs['lotSize'] = true;
  if (vf && vt) {
    const d1 = new Date(vf);
    const d2 = new Date(vt);
    if (isFinite(+d1) && isFinite(+d2) && !(d1 < d2)) errs['dateOrder'] = true;
  }
  return Object.keys(errs).length ? errs : null;
}

/* ================= Labels ================= */

const USAGE_LABEL: Record<string, string> = {
  Production: 'Production', Engineering: 'Engineering', Design: 'Design',
};
const STATUS_LABEL: Record<string, string> = {
  CreationPhase: 'Creation Phase', ReleasedPhase: 'Released Phase', Released: 'Released',
  OnHold: 'On Hold', UnderReview: 'Under Review', Checked: 'Checked',
  AwaitingRelease: 'Awaiting Release', InChange: 'In Change', Blocked: 'Blocked',
  Obsolete: 'Obsolete', DeletionFlagged: 'Deletion Flagged', Archived: 'Archived',
};

/* ================= Component ================= */

@Component({
  standalone: true,
  selector: 'app-routing-create',
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  templateUrl: './routing-create.component.html',
  styleUrls: ['./routing-create.component.scss']
})
export class RoutingCreateComponent {
  private fb       = inject(FormBuilder);
  private router   = inject(Router);
  private toast    = inject(ToastService);
  private material = inject(MaterialService);
  private plant    = inject(PlantService);
  private routing  = inject(RoutingService);

  /* state */
  loading   = signal(false);
  submitted = false;
  title     = computed(() => 'Create Routing');

  /* options */
  materialOptions: Opt<string>[] = [];
  plantOptions: Opt<string>[] = [];
  usageOptions: Opt<string>[] = Object.values(Usage)
    .filter(v => typeof v === 'string')
    .map(v => ({ value: String(v), label: USAGE_LABEL[String(v)] ?? String(v) }));
  statusOptions: Opt<string>[] = Object.values(RoutingStatus)
    .filter(v => typeof v === 'string')
    .map(v => ({ value: String(v), label: STATUS_LABEL[String(v)] ?? String(v) }));

  unitOptions = UOM_OPTIONS as UnitOfMeasure[];
  unitLabel = (u: UnitOfMeasure) => UOM_LABEL[u] ?? String(u);

  /* form */
  form = this.fb.group({
    description: ['', [Validators.maxLength(500)]],

    materialName: ['', {
      validators: [Validators.required, Validators.maxLength(200)],
      asyncValidators: [materialAllowedValidator(this.material)],  // ← filtre Active + types autorisés
      updateOn: 'blur'
    }],

    plantCode: ['', {
      validators: [Validators.required, Validators.maxLength(20)],
      asyncValidators: [plantCodeExistsValidator(this.plant)],
      updateOn: 'blur'
    }],

    usage:  [Usage.Production as unknown as string, [Validators.required]],
    status: [RoutingStatus.Released as unknown as string, [Validators.required]],

    fromLotSize: [0, [Validators.min(0)]],
    toLotSize:   [0, [Validators.min(0)]],

    isMainRouting: [true, [Validators.required]],

    unit: [UnitOfMeasure.Pc as unknown as string, [Validators.required]],

    validFrom: ['', [Validators.required]],
    validTo:   ['']
  }, {
    asyncValidators: [mainRoutingUniqueValidator(this.routing)],
    validators: [lotAndDateValidator]
  });

  /* lifecycle */
  ngOnInit() {
    // ⚠️ On charge UNIQUEMENT des noms conformes (Active + FP/SF/Scrap)
    this.material.getActiveSfgFertScrapNamesSmart().subscribe({
      next: (names) => {
        const uniq = Array.from(new Set((names || []).map(n => String(n).trim()).filter(Boolean)))
                          .sort((a, b) => a.localeCompare(b));
        this.materialOptions = uniq.map(n => ({ value: n, label: n }));
      },
      error: () => { this.materialOptions = []; }
    });

    // Plants
    this.plant.getCodes().subscribe({
      next: (codes) => this.plantOptions = (codes || []).map(c => ({ value: c, label: c })),
      error: () => this.plantOptions = []
    });
  }

  /* helpers */
  hasErr(key: keyof typeof this.form.controls) {
    const c = this.form.get(key as string);
    return !!c && c.invalid && (this.submitted || c.dirty || c.touched);
  }

  get globalErrors(): string[] {
    if (!this.submitted || this.form.valid) return [];
    const f = this.form, msgs: string[] = [];

    if (f.errors?.['mainAlreadyExists']) msgs.push('A main routing already exists for this Material in this Plant.');
    if (f.errors?.['lotSize'])           msgs.push('FromLotSize must be ≥ 0 and ToLotSize ≥ FromLotSize.');
    if (f.errors?.['dateOrder'])         msgs.push('ValidFrom must be strictly earlier than ValidTo.');

    if (f.get('materialName')?.errors?.['required'])           msgs.push('MaterialName is required.');
    if (f.get('materialName')?.errors?.['maxlength'])          msgs.push('MaterialName must be ≤ 200 characters.');
    if (f.get('materialName')?.errors?.['materialNotAllowed']) msgs.push('Material must be Active and of type FinishedProduct, SemiFinished, or Scrap.');

    if (f.get('plantCode')?.errors?.['required'])      msgs.push('PlantCode is required.');
    if (f.get('plantCode')?.errors?.['maxlength'])     msgs.push('PlantCode must be ≤ 20 characters.');
    if (f.get('plantCode')?.errors?.['plantNotFound']) msgs.push('Plant does not exist.');

    if (f.get('description')?.errors?.['maxlength'])  msgs.push('Description must be ≤ 500 characters.');
    if (f.get('usage')?.errors?.['required'])         msgs.push('Usage must be selected.');
    if (f.get('status')?.errors?.['required'])        msgs.push('Status must be selected.');
    if (f.get('unit')?.errors?.['required'])          msgs.push('Unit is required.');
    if (f.get('validFrom')?.errors?.['required'])     msgs.push('ValidFrom is required.');

    return msgs;
  }

  private toIsoUtc(local: string | null | undefined): string | null {
    if (!local) return null;
    const d = new Date(local);
    return isFinite(+d) ? d.toISOString() : null;
    }

  /* actions */
  save() {
    this.submitted = true;
    this.form.updateValueAndValidity();

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.toast.warning('Please review the highlighted fields.');
      return;
    }

    this.loading.set(true);
    const raw = this.form.getRawValue();

    const payload: AddRoutingPayload = {
      description: raw.description?.trim() || null,
      materialName: (raw.materialName ?? '').trim(),
      plantCode: (raw.plantCode ?? '').trim(),

      usage:  raw.usage  as any as Usage,
      status: raw.status as any as RoutingStatus,

      fromLotSize: Number(raw.fromLotSize) || 0,
      toLotSize:   Number(raw.toLotSize)   || 0,
      isMainRouting: !!raw.isMainRouting,

      unit: raw.unit as any as UnitOfMeasure,

      validFromUtc: this.toIsoUtc(raw.validFrom) ?? new Date().toISOString(),
      validToUtc:   this.toIsoUtc(raw.validTo)
    };

    this.routing.create(payload).subscribe({
      next: (res) => {
        this.loading.set(false);
        const msg = (typeof res === 'string' && res.trim()) ? res : 'Routing created successfully.';
        this.toast.success(msg, 6000);
        this.router.navigate(['/routings']);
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
      description: '',
      materialName: '',
      plantCode: '',
      usage:  Usage.Production as unknown as string,
      status: RoutingStatus.Released as unknown as string,
      fromLotSize: 0,
      toLotSize: 0,
      isMainRouting: true,
      unit: UnitOfMeasure.Pc as unknown as string,
      validFrom: '',
      validTo: ''
    });
  }

  cancel() { this.router.navigate(['/routings']); }
}
