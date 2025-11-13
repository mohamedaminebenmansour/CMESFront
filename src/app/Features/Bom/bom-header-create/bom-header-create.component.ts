// features/bom-headers/bom-header-create/bom-header-create.component.ts
import { Component, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators, AbstractControl, ValidationErrors } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';

import { BomHeaderService, AddBomHeaderPayload } from '../../../core/service/bom-header.service';
import { MaterialService } from '../../../core/service/material.service';
import { ToastService } from '../../../core/ui/toast.service';

import { Status, UnitOfMeasure, BomVariant, MaterialType } from '../../../core/enum';

// ---------------- Helpers ----------------
type Option<T = any> = { label: string; value: T };

function enumToOptions<T extends object, V = any>(e: T): Option<V>[] {
  return Object.keys(e)
    .filter(k => isNaN(Number(k)))
    .map(k => ({ label: k, value: (e as any)[k] as V }));
}

// form-level validator: validFrom < validTo
function dateRangeValidator(fromKey: string, toKey: string) {
  return (group: AbstractControl): ValidationErrors | null => {
    const from = group.get(fromKey)?.value;
    const to   = group.get(toKey)?.value;
    if (!from || !to) return null;
    const a = new Date(from), b = new Date(to);
    return a.getTime() < b.getTime() ? null : { dateRange: 'ValidFrom must be earlier than ValidTo' };
  };
}

@Component({
  standalone: true,
  selector: 'app-bom-header-create',
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  templateUrl: './bom-header-create.component.html',
  styleUrls: ['./bom-header-create.component.scss']
})
export class BomHeaderCreateComponent {
  private fb     = inject(FormBuilder);
  private router = inject(Router);
  private api    = inject(BomHeaderService);
  private mats   = inject(MaterialService);
  private toast  = inject(ToastService);

  loading = signal(false);

  // Select options
  statusOptions  = enumToOptions(Status);
  uomOptions     = enumToOptions(UnitOfMeasure);
  variantOptions = enumToOptions(BomVariant);

  // Materials (Active + SemiFinished/FinishedProduct)
  materialOptions = signal<Option<string>[]>([]);

  form = this.fb.group({
    materialName: [null as string | null, Validators.required],
    description: ['',[Validators.maxLength(500)]],
    baseQuantity: [1,[Validators.required, Validators.min(0.0001)]],
    unit: [null as UnitOfMeasure | null, Validators.required],
    bomStatus: [null as Status | null, Validators.required],
    variant: [null as BomVariant | null, Validators.required],
    validFrom: [null as string | null, Validators.required], // yyyy-MM-dd
    validTo: [null as string | null, Validators.required],
  }, { validators: dateRangeValidator('validFrom','validTo') });

  title = computed(() => 'Create BOM Header');

  ngOnInit() { this.loadMaterialNames(); }

  // ------------- Error text extractor (only the message) -------------
  /** Retourne seulement le message lisible (pas l'objet JSON complet). */
  private onlyMessage(e: any): string {
    const body = e?.error ?? e;

    // Candidats les plus courants
    let msg: string =
      (typeof body?.Message === 'string' && body.Message) ||
      (typeof body?.message === 'string' && body.message) ||
      (typeof body?.title === 'string' && body.title) ||
      (typeof body?.error_description === 'string' && body.error_description) ||
      (typeof body?.error === 'string' && body.error) ||
      (typeof body === 'string' ? body : '');

    // Nettoyage \r\n + espaces
    if (msg) msg = msg.replace(/\r\n/g, ' ').replace(/\s+/g, ' ').trim();

    // Si le message contient "Request validation failed: ...",
    // on ne garde que la partie après le dernier ":" (le vrai message métier).
    if (/request validation failed/i.test(msg)) {
      const i = msg.lastIndexOf(':');
      if (i !== -1 && i < msg.length - 1) msg = msg.slice(i + 1).trim();
    }

    // Si pas de message primaire, on tente d'extraire depuis Errors / errors
    if (!msg) {
      const errors = body?.Errors ?? body?.errors;
      if (Array.isArray(errors)) {
        msg = errors.filter((x: any) => typeof x === 'string').join('\n');
      } else if (errors && typeof errors === 'object') {
        const lines: string[] = [];
        for (const [k, v] of Object.entries(errors)) {
          if (Array.isArray(v)) v.forEach(s => typeof s === 'string' && lines.push(`${k}: ${s}`));
          else if (typeof v === 'string') lines.push(`${k}: ${v}`);
        }
        msg = lines.join('\n');
      }
    }

    return msg || 'Request failed.';
  }

  // ------------- Success text extractor -------------
  /** Récupère un texte succès si le backend renvoie une string ou une enveloppe avec Message/Data. */
  private successMessage(res: any, fallback: string): string {
    if (typeof res === 'string' && res.trim()) return res;
    const candidate = res?.Message ?? res?.message ?? res?.Data ?? res?.data;
    if (typeof candidate === 'string' && candidate.trim()) return candidate;
    return fallback;
  }

  // ------------- Data loading -------------
  private loadMaterialNames(){
    this.mats.getAll().subscribe({
      next: vms => {
        const names = Array.from(new Set(
          vms
            .filter(m =>
              m.status === Status.Active &&
              (m.type === MaterialType.SemiFinished || m.type === MaterialType.FinishedProduct || m.type === MaterialType.Scrap)
            )
            .map(m => m.name)
            .filter(Boolean)
        ));
        this.materialOptions.set(names.map(n => ({ label: n, value: n })));
      },
      error: e => this.toast.error(this.onlyMessage(e), 15000)
    });
  }

  // ------------- Actions -------------
  save(){
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.toast.warning('Please fix the form.');
      return;
    }
    this.loading.set(true);

    const raw = this.form.getRawValue();

    const payload: AddBomHeaderPayload = {
      description: raw.description || null,
      bomStatus: raw.bomStatus!,
      unit: raw.unit!,
      baseQuantity: Number(raw.baseQuantity),
      variant: raw.variant!,
      validFrom: new Date(raw.validFrom as string),
      validTo: new Date(raw.validTo as string),
      materialName: (raw.materialName as string).trim()
    };

    this.api.create(payload).subscribe({
      next: (backendRes) => {
        this.loading.set(false);
        const msg = this.successMessage(
          backendRes,
          `BOM for "${payload.materialName}" created successfully.`
        );
        this.toast.success(msg, 6000);
        this.router.navigate(['/bom-headers']);
      },
      error: (e) => {
        this.loading.set(false);
        this.toast.error(this.onlyMessage(e), 15000);
      }
    });
  }

  reset(){ this.form.reset(); }
  cancel(){ this.router.navigate(['/bom-headers']); }

  hasErr(key: keyof typeof this.form.controls){
    const c = this.form.get(key as string);
    return !!c && c.touched && (c.invalid || (this.form.errors?.['dateRange'] && (key==='validFrom' || key==='validTo')));
  }
}
