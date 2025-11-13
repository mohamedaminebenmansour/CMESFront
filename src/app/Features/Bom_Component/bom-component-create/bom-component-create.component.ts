import { Component, inject, signal, computed, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { Router, RouterModule, ActivatedRoute } from '@angular/router';
import { Subject, takeUntil } from 'rxjs';

import { UnitOfMeasure, Status } from '../../../core/enum';
import { BomComponentService } from '../../../core/service/bom-component.service';
import { BomHeaderService } from '../../../core/service/bom-header.service';
import { MaterialService } from '../../../core/service/material.service';
import { ToastService } from '../../../core/ui/toast.service';

type Option<T = any> = { label: string; value: T };

function enumToOptions<T extends object, V = any>(e: T): Option<V>[] {
  return Object.keys(e)
    .filter(k => isNaN(Number(k)))
    .map(k => ({ label: k, value: (e as any)[k] as V }));
}

@Component({
  standalone: true,
  selector: 'app-bom-component-create',
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  templateUrl: './bom-component-create.component.html',
  styleUrls: ['./bom-component-create.component.scss'],
})
export class BomComponentCreateComponent implements OnInit, OnDestroy {
  // DI
  private fb      = inject(FormBuilder);
  private router  = inject(Router);
  private route   = inject(ActivatedRoute);
  private api     = inject(BomComponentService);
  private headers = inject(BomHeaderService);
  private mats    = inject(MaterialService);
  private toast   = inject(ToastService);

  private destroy$ = new Subject<void>();

  loading = signal(false);

  // Indique si le header est pré-rempli via la route
  presetFromRoute = signal(false);

  // Options
  uomOptions: Option<UnitOfMeasure>[] = enumToOptions(UnitOfMeasure);
  bomHeaderOptions = signal<Option<string>[]>([]);
  materialOptions  = signal<Option<string>[]>([]);
  subCompOptions   = signal<Option<string>[]>([]);

  // Form group (❌ plus de validator XOR)
  form = this.fb.group({
    bomHeaderNumber: [null as string | null, Validators.required],
    sequence: [10, [Validators.required, Validators.min(1)]],
    description: ['', [Validators.maxLength(500)]],
    quantity: [1, [Validators.required, Validators.min(0.0001)]],
    unitOfMeasurement: [null as UnitOfMeasure | null, Validators.required],
    materialName: [null as string | null],        // optionnel
    subComponentNumber: [null as string | null],  // optionnel
    scrapPercentage: [0, [Validators.required, Validators.min(0), Validators.max(100)]],
  });

  title = computed(() => 'Create BOM Component');

  ngOnInit(): void {
    // Pré-remplir depuis ?bomHeaderNumber=...
    const qpNumber = this.route.snapshot.queryParamMap.get('bomHeaderNumber');
    if (qpNumber && qpNumber.trim()) {
      const num = qpNumber.trim();
      this.form.patchValue({ bomHeaderNumber: num }, { emitEvent: false });
      this.form.get('bomHeaderNumber')!.disable({ emitEvent: false });
      this.presetFromRoute.set(true);
      this.loadSubComponents(num);
    }

    this.loadHeaders();
    this.loadMaterials();

    // Sur changement de header → recharger sous-composants
    this.form.get('bomHeaderNumber')!
      .valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe(v => {
        this.form.patchValue({ subComponentNumber: null }, { emitEvent: false });
        const num = (typeof v === 'string') ? v.trim() : '';
        if (num) this.loadSubComponents(num);
        else this.subCompOptions.set([]);
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  enableBomHeaderSelect() {
    this.form.get('bomHeaderNumber')!.enable({ emitEvent: false });
    this.presetFromRoute.set(false);
  }

  /* ---------------- Data loaders ---------------- */

  private loadHeaders() {
    this.headers.getAll()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: vms => {
          const uniqSorted = Array.from(new Set(
            vms.filter(h => h.status === Status.Active) // garde Active si besoin
               .map(h => h.bomNumber)
               .filter(Boolean)
          )).sort();
          this.bomHeaderOptions.set(uniqSorted.map(n => ({ label: n, value: n })));
        },
        error: e => this.toast.error(this.onlyMessage(e), 12000),
      });
  }

  private loadMaterials() {
    this.mats.getAll()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: vms => {
          // Tous les materials ACTIFS, sans filtre par type
          const names = Array.from(new Set(
            vms.filter(m => m.status === Status.Active)
               .map(m => m.name)
               .filter(Boolean)
          )).sort();
          this.materialOptions.set(names.map(n => ({ label: n, value: n })));
        },
        error: e => this.toast.error(this.onlyMessage(e), 12000),
      });
  }

  private loadSubComponents(bomHeaderNumber: string) {
    this.api.getByBomNumber(bomHeaderNumber)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: list => {
          const nums = Array.from(new Set(list.map(c => c.componentNumber).filter(Boolean))).sort();
          this.subCompOptions.set(nums.map(n => ({ label: n, value: n })));
        },
        error: e => this.toast.error(this.onlyMessage(e), 12000),
      });
  }

  /* ---------------- UX helpers ---------------- */

  hasErr(key: keyof typeof this.form.controls): boolean {
    const c = this.form.get(key as string);
    return !!c && c.touched === true && c.invalid === true;
  }

  isPlaceholder(ctrlName: keyof typeof this.form.controls): boolean {
    return !this.form.get(ctrlName)?.value;
  }

  /* ---------------- Messages helpers ---------------- */

  private onlyMessage(e: any): string {
    const body = e?.error ?? e;
    let msg: string =
      body?.message || body?.Message || body?.title || body?.error_description || body?.error ||
      (typeof body === 'string' ? body : '');
    return (msg || 'Request failed.').replace(/\r\n/g, ' ').replace(/\s+/g, ' ').trim();
  }

  private successMessage(res: any, fallback: string) {
    if (typeof res === 'string' && res.trim()) return res;
    const c = res?.Message ?? res?.message ?? res?.Data ?? res?.data;
    return (typeof c === 'string' && c.trim()) ? c : fallback;
  }

  /* ---------------- Actions ---------------- */

  save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.toast.warning('Please fix the form.');
      return;
    }

    this.loading.set(true);

    const raw = this.form.getRawValue();
    const payload = {
      bomHeaderNumber: (raw.bomHeaderNumber as string).trim(),
      sequence: Number(raw.sequence),
      description: (raw.description || '').trim() || null,
      quantity: Number(raw.quantity),
      unitOfMeasurement: raw.unitOfMeasurement!,      // enum
      materialName: (raw.materialName || '')?.trim() || null,
      subComponentNumber: (raw.subComponentNumber || '')?.trim() || null,
      scrapPercentage: Number(raw.scrapPercentage),
    };

    this.api.create(payload).pipe(takeUntil(this.destroy$)).subscribe({
      next: res => {
        this.loading.set(false);
        this.toast.success(this.successMessage(res, 'Component created successfully.'), 6000);
        this.router.navigate(['/bom-components']);
      },
      error: e => {
        this.loading.set(false);
        this.toast.error(this.onlyMessage(e), 15000);
      },
    });
  }

  reset(): void {
    this.form.reset({
      bomHeaderNumber: null,
      sequence: 10,
      description: '',
      quantity: 1,
      unitOfMeasurement: null,
      materialName: null,
      subComponentNumber: null,
      scrapPercentage: 0,
    });
    this.subCompOptions.set([]);
    this.presetFromRoute.set(false);
    this.form.get('bomHeaderNumber')!.enable({ emitEvent: false });
  }

  cancel(): void {
    this.router.navigate(['/bom-components']);
  }
}
