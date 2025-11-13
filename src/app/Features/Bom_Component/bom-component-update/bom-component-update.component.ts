import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators, AbstractControl, ValidationErrors } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';

import { BomComponentService, UpdateBomComponentPayload } from '../../../core/service/bom-component.service';
import { ToastService } from '../../../core/ui/toast.service';
import { UnitOfMeasure, Status } from '../../../core/enum';
import { MaterialService } from '../../../core/service/material.service'; // ⬅️ NEW

type Option<T = any> = { label: string; value: T };

// helpers
const enumToOptions = (e: object): Option<string>[] =>
  Object.keys(e).filter(k => isNaN(Number(k))).map(k => ({ label: k.replace(/_/g,' '), value: k }));

/** Au moins 'materialName' OU 'subComponentNumber' requis */
function eitherOrValidator(a: string, b: string) {
  return (ctrl: AbstractControl): ValidationErrors | null => {
    const va = ctrl.get(a)?.value?.toString().trim();
    const vb = ctrl.get(b)?.value?.toString().trim();
    return (va || vb) ? null : { eitherOr: true };
  };
}

@Component({
  selector: 'app-bom-component-update',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  templateUrl: './bom-component-update.component.html',
  styleUrls: ['./bom-component-update.component.scss']
})
export class BomComponentUpdateComponent {
  // DI
  private fb     = inject(FormBuilder);
  private route  = inject(ActivatedRoute);
  private router = inject(Router);
  private api    = inject(BomComponentService);
  private mats   = inject(MaterialService);               // ⬅️ NEW
  private toast  = inject(ToastService);

  // state
  id       = signal<number>(0);
  loading  = signal(false);
  title    = computed(() => `Update BOM Component #${this.id()}`);

  // options
  uomOptions: Option<string>[] = enumToOptions(UnitOfMeasure);

  // options dynamiques
  private _materialOptions = signal<Option<string>[]>([]);
  private _subCompOptions  = signal<Option<string>[]>([]);
  materialOptions = () => this._materialOptions();
  subCompOptions  = () => this._subCompOptions();

  // form
  form = this.fb.group({
    // immuables
    bomHeaderNumber: [{ value: '', disabled: true }],
    componentNumber: [{ value: '', disabled: true }],

    sequence:          [1, [Validators.required, Validators.min(1)]],
    description:       ['', [Validators.maxLength(500)]],

    quantity:          [1, [Validators.required, Validators.min(0.0001)]],
    unitOfMeasurement: [null as string | null, Validators.required],

    materialName:       [null as string | null, Validators.required], // requis
    subComponentNumber: [null as string | null],

    scrapPercentage:    [0, [Validators.min(0), Validators.max(100)]]
  }, { validators: [ eitherOrValidator('materialName', 'subComponentNumber') ] });

  // Marque un champ comme "placeholder" si sa valeur est vide/null
  isPlaceholder(name: keyof typeof this.form.controls): boolean {
    const c = this.form.get(name as string);
    const v = c?.value;
    return v === null || v === undefined || v === '' || Number.isNaN(v as any);
  }

  // load
  ngOnInit() {
    const raw = this.route.snapshot.paramMap.get('id');
    const id  = raw ? Number(raw) : 0;
    this.id.set(id);

    this.loading.set(true);
    this.api.getById(id).subscribe({
      next: dto => {
        // Patch form
        this.form.patchValue({
          bomHeaderNumber:   dto.bomHeaderNumber,
          componentNumber:   dto.componentNumber,
          sequence:          dto.sequence,
          description:       dto.description ?? null,
          quantity:          dto.quantity,
          unitOfMeasurement: UnitOfMeasure[dto.unitOfMeasurement] ?? (dto as any).unitOfMeasurement ?? null,
          materialName:      dto.materialName ?? null,
          subComponentNumber:dto.subComponentNumber ?? null,
          scrapPercentage:   dto.scrapPercentage ?? 0
        });

        // 1) Charger TOUS les materials actifs (pas seulement ceux du BOM)
        this.mats.getAll().subscribe({
          next: vms => {
            const names = Array.from(new Set(
              (vms || [])
                .filter(m => m.status === Status.Active) // garde actifs
                .map(m => (m.name ?? '').trim())
                .filter(Boolean)
            )).sort();

            // S'assurer d'inclure le material courant, même s'il est inactif
            const current = (dto.materialName ?? '').trim();
            if (current && !names.includes(current)) names.unshift(current);

            this._materialOptions.set(names.map(n => ({ label: n, value: n })));
          },
          error: e => this.toast.error(this.onlyMessage(e), 12000)
        });

        // 2) Charger les sous-composants du même BOM (sauf le courant)
        this.api.getByBomHeaderNumber(dto.bomHeaderNumber).subscribe({
          next: list => {
            const subs = (list || [])
              .filter(c => c.componentNumber !== dto.componentNumber)
              .map(c => ({ label: `${c.componentNumber} — ${c.description ?? '—'}`, value: c.componentNumber }));
            this._subCompOptions.set(subs);
          },
          error: e => this.toast.error(this.onlyMessage(e), 12000)
        });

        this.loading.set(false);
      },
      error: e => {
        this.loading.set(false);
        this.toast.error(this.onlyMessage(e));
      }
    });
  }

  // actions
  save() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.toast.warning('Please fix the form.');
      return;
    }
    this.loading.set(true);

    const raw = this.form.getRawValue();
    const payload: UpdateBomComponentPayload = {
      id: this.id(),
      componentNumber: raw.componentNumber!,          // immutable
      bomHeaderNumber: raw.bomHeaderNumber!,         // immutable
      sequence: Number(raw.sequence),
      description: (raw.description ?? '') || null,
      quantity: Number(raw.quantity),
      unitOfMeasurement: UnitOfMeasure[raw.unitOfMeasurement as keyof typeof UnitOfMeasure],
      materialName: (raw.materialName ?? '')?.trim() || null,
      subComponentNumber: (raw.subComponentNumber ?? '')?.trim() || null,
      scrapPercentage: Number(raw.scrapPercentage ?? 0)
    };

    this.api.update(payload).subscribe({
      next: (msg: string) => {
        this.loading.set(false);
        this.toast.success(msg || 'Component updated successfully.');
        this.router.navigate(['/bom-components', this.id()]);
      },
      error: e => {
        this.loading.set(false);
        this.toast.error(this.onlyMessage(e), 15000);
      }
    });
  }

  cancel() { this.router.navigate(['/bom-components', this.id()]); }

  // ui helpers
  hasErr<K extends keyof typeof this.form.controls>(name: K) {
    const c = this.form.get(name as string);
    // si validator de groupe (eitherOr) déclenche, on indique l'erreur sur material & subComp
    const groupErr = this.form.errors?.['eitherOr'] && (name === 'materialName' || name === 'subComponentNumber');
    return !!c && c.touched && (c.invalid || groupErr);
  }

  // messages
  private onlyMessage(e: any): string {
    const body = e?.error ?? e;
    let msg: string =
      body?.Data ?? body?.data ?? body?.Message ?? body?.message ?? body?.title ??
      body?.error_description ?? body?.error ?? (typeof body === 'string' ? body : '');
    if (msg) msg = msg.replace(/\r\n/g,' ').replace(/\s+/g,' ').trim();
    if (!msg) {
      const errors = body?.Errors ?? body?.errors;
      if (Array.isArray(errors)) msg = errors.filter((x: any) => typeof x === 'string').join('\n');
      else if (errors && typeof errors === 'object') {
        const lines: string[] = [];
        for (const [k, v] of Object.entries(errors)) {
          if (Array.isArray(v)) (v as any[]).forEach(s => typeof s === 'string' && lines.push(`${k}: ${s}`));
          else if (typeof v === 'string') lines.push(`${k}: ${v}`);
        }
        msg = lines.join('\n');
      }
    }
    return msg || 'Request failed.';
  }
}
