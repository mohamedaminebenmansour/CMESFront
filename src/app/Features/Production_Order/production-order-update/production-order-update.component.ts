import { Component, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import {
  ReactiveFormsModule, FormBuilder, Validators,
  AbstractControl, ValidationErrors
} from '@angular/forms';

import { ToastService } from '../../../core/ui/toast.service';
import { PlantService } from '../../../core/service/plant.service';
import {
  ProductionOrderService,
  UpdateProductionOrderPayload
} from '../../../core/service/production-order.service';

import {
  UnitOfMeasure,
  ProductionOrderStatus,
  UOM_OPTIONS,
  UOM_LABEL
} from '../../../core/enum';

/* ---------- Types & helpers ---------- */

type Opt<T = string> = { value: T; label: string };

const STATUS_LABEL: Record<string, string> = {
  Created: 'Created',
  InProgress: 'In progress',
  Completed: 'Completed',
  Cancelled: 'Cancelled'
};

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
  if (planned <= 0) errs['plannedQtyPos'] = true;
  if (produced < 0) errs['producedNonNeg'] = true;
  if (produced > planned) errs['producedGtPlanned'] = true;
  if (!(factor > 0)) errs['factorPos'] = true;

  if (ps && pe) { const d1 = new Date(ps), d2 = new Date(pe); if (!(d1 < d2)) errs['plannedOrder'] = true; }
  if (as && ae) { const d1 = new Date(as), d2 = new Date(ae); if (!(d1 < d2)) errs['actualOrder'] = true; }

  if (status === 'InProgress' && !as) errs['inProgressNeedsStart'] = true;
  if (status === 'Completed') {
    if (!(as && ae)) errs['completedNeedsDates'] = true;
    if (produced !== planned) errs['completedNeedsEqual'] = true;
  }
  return Object.keys(errs).length ? errs : null;
}

@Component({
  standalone: true,
  selector: 'app-production-order-update',
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  templateUrl: './production-order-update.component.html',
  styleUrls: ['./production-order-update.component.scss']
})
export class ProductionOrderUpdateComponent {
  /* services */
  private fb = inject(FormBuilder);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private toast = inject(ToastService);
  private plants = inject(PlantService);
  private poApi = inject(ProductionOrderService);

  /* state */
  loading = signal(false);
  submitted = false;

  /* options */
  unitOptions = UOM_OPTIONS as UnitOfMeasure[];
  unitLabel = (u: UnitOfMeasure) => UOM_LABEL[u];
  statusOptions: Opt<string>[] = Object.values(ProductionOrderStatus)
    .filter(v => typeof v === 'string')
    .map(v => ({ value: String(v), label: STATUS_LABEL[String(v)] ?? String(v) }));
  plantOptions: Opt<string>[] = [];

  private _loaded = signal<any | null>(null);
  loaded = computed(() => this._loaded());

  title = computed(() => this._loaded() ? 'Update Production Order' : 'Update Production Order');

  /* form */
  form = this.fb.group({
    id: [{ value: 0, disabled: true }, [Validators.required]],

    // 🔒 immuables
    orderNumber: [{ value: '', disabled: true }, [Validators.maxLength(50)]],
    materialName: [{ value: '', disabled: true }, [Validators.required, Validators.maxLength(200)]],
    productionVersionCode: [{ value: '', disabled: true }, [Validators.required, Validators.maxLength(400)]],
    processCode: [{ value: '', disabled: true }, [Validators.required, Validators.maxLength(128)]],

    // modifiables
    plantCode: ['', [Validators.required, Validators.maxLength(20)]],
    status: [ProductionOrderStatus.Created as any, [Validators.required]],

    plannedQuantity: [1, [Validators.min(0.0001)]],
    unit: [UnitOfMeasure.Pc as UnitOfMeasure, [Validators.required]],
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
  }, { validators: [poSyncValidator] });

  /* lifecycle */
  ngOnInit() {
    // plants
    this.plants.getCodes().subscribe({
      next: codes => this.plantOptions = (codes || []).map(c => ({ value: c, label: c })),
      error: () => this.plantOptions = []
    });

    // fetch PO
    const id = Number(this.route.snapshot.paramMap.get('id') ?? 0);
    if (!id) {
      this.toast.error('Invalid Production Order id.', 6000);
      this.cancel(); return;
    }
    this.fetch(id);

    // Scrap 0..100
    this.form.get('scrapAllowancePercent')?.addValidators(c => {
      const v = c.value;
      if (v == null || v === '') return null;
      const n = Number(v);
      return n >= 0 && n <= 100 ? null : { range: true };
    });
  }

  private fetch(id: number) {
    this.loading.set(true);
    this.poApi.getById(id).subscribe({
      next: (po: any) => {
        this.loading.set(false);
        if (!po) { this.toast.error(`Production Order ${id} not found.`, 6000); this.cancel(); return; }
        this._loaded.set(po);

        this.form.reset({
          id: po.id ?? 0,

          orderNumber: po.orderNumber ?? '',
          materialName: po.materialName ?? '',
          productionVersionCode: po.productionVersionCode ?? '',
          processCode: po.processCode ?? '',

          plantCode: po.plantCode ?? '',
          status: po.status ?? ProductionOrderStatus.Created,

          plannedQuantity: po.plannedQuantity ?? 1,
          unit: po.unit ?? UnitOfMeasure.Pc,
          unitFactorToPv: po.unitFactorToPv ?? 1,
          producedQuantity: po.producedQuantity ?? 0,
          priority: po.priority ?? 1,
          remarks: po.remarks ?? '',

          plannedStartDate: this.toLocalDatetime(po.plannedStartDate),
          plannedEndDate: this.toLocalDatetime(po.plannedEndDate),
          actualStartDate: this.toLocalDatetime(po.actualStartDate),
          actualEndDate: this.toLocalDatetime(po.actualEndDate),

          reference: po.reference ?? '',
          scrapAllowancePercent: po.scrapAllowancePercent ?? null
        });

        // maintenir verrouillés
        ['id','orderNumber','materialName','productionVersionCode','processCode']
          .forEach(k => this.form.get(k)?.disable());
      },
      error: () => {
        this.loading.set(false);
        this.toast.error('Failed to load Production Order.', 8000);
        this.cancel();
      }
    });
  }

  hasErr(key: keyof typeof this.form.controls) {
    const c = this.form.get(key as string);
    return !!c && c.invalid && (this.submitted || c.dirty || c.touched);
  }

  get globalErrors(): string[] {
    if (!this.submitted || this.form.valid) return [];
    const f = this.form, msgs: string[] = [];
    if (f.errors?.['plannedQtyPos']) msgs.push('PlannedQuantity must be > 0.');
    if (f.errors?.['producedNonNeg']) msgs.push('ProducedQuantity cannot be negative.');
    if (f.errors?.['producedGtPlanned']) msgs.push('ProducedQuantity cannot exceed PlannedQuantity.');
    if (f.errors?.['factorPos']) msgs.push('UnitFactorToPv must be > 0.');
    if (f.errors?.['plannedOrder']) msgs.push('PlannedEndDate must be strictly after PlannedStartDate.');
    if (f.errors?.['actualOrder']) msgs.push('ActualEndDate must be strictly after ActualStartDate.');
    if (f.errors?.['inProgressNeedsStart']) msgs.push('When status is InProgress, ActualStartDate is required.');
    if (f.errors?.['completedNeedsDates']) msgs.push('When status is Completed, ActualStartDate and ActualEndDate are required.');
    if (f.errors?.['completedNeedsEqual']) msgs.push('When status is Completed, ProducedQuantity must equal PlannedQuantity.');
    const req = (k: string, msg: string) => f.get(k)?.errors?.['required'] && msgs.push(msg);
    req('plantCode', 'PlantCode is required.');
    req('status', 'Status must be selected.');
    req('unit', 'Unit is required.');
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

  /** Affiche un hint si PO.Unit == PV.Unit && factor != 1 (epsilon) */
  sameUomButFactorNot1() {
    const u = this.form.get('unit')?.value;
    const pvCode = this.form.get('productionVersionCode')?.value; // pour info (non utilisé ici)
    const factor = Number(this.form.get('unitFactorToPv')?.value ?? 0);
    const eps = 1e-9;
    const pv = this.loaded()?.productionVersionUnit; // nécessite que le VM expose l’UoM de la PV
    return !!pv && u === pv && Math.abs(factor - 1) > eps;
  }

  save() {
    this.submitted = true;
    this.form.updateValueAndValidity();

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      const msgs = this.globalErrors;
      this.toast.error(msgs.length ? msgs.join('\n') : 'Please review the highlighted fields.', 10000);
      this.scrollToFirstError();
      return;
    }

    const po = this._loaded();
    if (!po) return;
    const raw = this.form.getRawValue();

    const payload: UpdateProductionOrderPayload = {
      id: po.id,

      // 🔒 immuables côté backend
      orderNumber: po.orderNumber,
      materialName: po.materialName,
      productionVersionCode: po.productionVersionCode,
      processCode: po.processCode,

      // modifiables
      status: raw.status as ProductionOrderStatus,
      plannedQuantity: Number(raw.plannedQuantity ?? 0),
      unit: raw.unit as UnitOfMeasure,
      unitFactorToPv: Number(raw.unitFactorToPv ?? 0),
      producedQuantity: Number(raw.producedQuantity ?? 0),

      plannedStartDate: this.toIsoUtc(raw.plannedStartDate),
      plannedEndDate: this.toIsoUtc(raw.plannedEndDate),
      actualStartDate: this.toIsoUtc(raw.actualStartDate),
      actualEndDate: this.toIsoUtc(raw.actualEndDate),

      priority: Number(raw.priority ?? 1),
      plantCode: String(raw.plantCode ?? '').trim(),
      remarks: (raw.remarks ?? '').trim() || null,

      reference: (raw.reference ?? '').trim() || null,
      scrapAllowancePercent: raw.scrapAllowancePercent ?? null
    };

    this.loading.set(true);
    this.poApi.update(payload).subscribe({
      next: (msg) => {
        this.loading.set(false);
        this.toast.success(msg || 'Production Order updated.', 6000);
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

  cancel() { this.router.navigate(['/production-orders']); }
}
