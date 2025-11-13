import { Component, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';

import { MaterialService, AddMaterialPayload } from '../../../core/service/material.service';
import { ProcessService } from '../../../core/service/process.service';
import { ToastService } from '../../../core/ui/toast.service';
import { IndustrySector, ProcurementType, UnitOfMeasure, Status, MaterialType } from '../../../core/enum';

type Option<T = any> = { label: string; value: T };
function enumToOptions<T extends object, V = any>(e: T): Option<V>[] {
  return Object.keys(e).filter(k => isNaN(Number(k))).map(k => ({ label: k, value: (e as any)[k] as V }));
}

@Component({
  standalone: true,
  selector: 'app-material-create',
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  templateUrl: './material-create.component.html',
  styleUrls: ['./material-create.component.scss']
})
export class MaterialCreateComponent {
  private fb      = inject(FormBuilder);
  private router  = inject(Router);
  private api     = inject(MaterialService);
  private toast   = inject(ToastService);
  private process = inject(ProcessService);

  loading = signal(false);

  // Process dropdown
  loadingProcesses = false;
  processOptions: Option<string>[] = [];
  processLoadError = '';

  // Select options
  industrySectorOptions   = enumToOptions(IndustrySector);
  procurementTypeOptions  = enumToOptions(ProcurementType);
  uomOptions              = enumToOptions(UnitOfMeasure);
  statusOptions           = enumToOptions(Status);
  materialTypeOptions     = enumToOptions(MaterialType);

  title = computed(() => 'Create Material');

  form = this.fb.group({
    materialName: ['', [Validators.required, Validators.maxLength(200)]],
    description:  ['', [Validators.maxLength(500)]],

    // Process optionnel (max 128 si présent)
    processCode:  [null as string | null, [Validators.maxLength(128)]],

    industrySector:        [null as IndustrySector  | null, Validators.required],
    procurementType:       [null as ProcurementType | null, Validators.required],
    baseUnitOfMeasurement: [null as UnitOfMeasure   | null, Validators.required],
    materialStatus:        [null as Status          | null, Validators.required],
    materialType:          [null as MaterialType    | null, Validators.required],
    manufacturer:          ['', [Validators.maxLength(100)]]
  });

  ngOnInit() { this.loadProcesses(); }

  /** Charge tous les process (label: Name (Code), value: Code) */
  private loadProcesses() {
    this.loadingProcesses = true;
    this.processLoadError = '';
    this.process.getAll().subscribe({
      next: vms => {
        const sorted = (vms ?? []).sort((a, b) =>
          (a.name || '').localeCompare(b.name || '') ||
          (a.code || '').localeCompare(b.code || '')
        );
        this.processOptions = sorted.map(p => ({
          label: p.name ? `${p.name} (${p.code})` : p.code,
          value: p.code
        }));
        this.loadingProcesses = false;
      },
      error: err => {
        this.loadingProcesses = false;
        this.processLoadError = err?.message ?? 'Failed to load processes.';
        this.processOptions = [];
      }
    });
  }

  // -------- helpers toast/erreurs --------
  private ctrlErr(name: keyof typeof this.form.controls) {
    const c = this.form.get(name as string);
    return c?.touched && c.invalid ? c.errors : null;
  }
  hasErr(name: keyof typeof this.form.controls) {
    const c = this.form.get(name as string);
    return !!(c && c.touched && c.invalid);
  }

  /** Construit un toast rouge avec les erreurs utilisateur côté UI */
  private showFormErrorsToast() {
    const f = this.form.controls;
    const lines: string[] = [];

    if (f.materialName.errors) {
      if (f.materialName.errors['required']) lines.push('• Name is required.');
      if (f.materialName.errors['maxlength']) lines.push('• Name must not exceed 200 characters.');
    }
    if (f.description.errors) {
      if (f.description.errors['maxlength']) lines.push('• Description must not exceed 500 characters.');
    }
    if (f.processCode.errors) {
      if (f.processCode.errors['maxlength']) lines.push('• Process Code must not exceed 128 characters.');
    }
    if (f.industrySector.errors?.['required'])        lines.push('• Industry Sector is required.');
    if (f.procurementType.errors?.['required'])       lines.push('• Procurement is required.');
    if (f.baseUnitOfMeasurement.errors?.['required']) lines.push('• Base UoM is required.');
    if (f.materialStatus.errors?.['required'])        lines.push('• Status is required.');
    if (f.materialType.errors?.['required'])          lines.push('• Type is required.');
    if (f.manufacturer.errors?.['maxlength'])         lines.push('• Manufacturer must not exceed 100 characters.');

    const msg = lines.length ? lines.join('\n') : 'Please fix the highlighted fields.';
    this.toast.error(msg, 12000); // rouge
  }

  private onlyMessage(e: any): string {
    const body = e?.error ?? e;
    let msg: string =
      body?.Data ?? body?.data ??
      body?.Message ?? body?.message ?? body?.title ??
      body?.error_description ?? body?.error ??
      (typeof body === 'string' ? body : '');
    if (msg) msg = msg.replace(/\r\n/g, ' ').replace(/\s+/g, ' ').trim();
    if (/request validation failed/i.test(msg)) {
      const i = msg.lastIndexOf(':'); if (i !== -1 && i < msg.length - 1) msg = msg.slice(i + 1).trim();
    }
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
    return msg || 'Create failed.';
  }

  // -------- actions --------
  save() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.showFormErrorsToast();   // ⬅️ toast rouge avec toutes les erreurs
      return;
    }

    this.loading.set(true);
    const payload = this.form.getRawValue() as AddMaterialPayload;

    this.api.create(payload).subscribe({
      next: (msg: string) => {
        this.loading.set(false);
        this.toast.success(msg, 15000);
        this.router.navigate(['/materials']);
      },
      error: (e) => {
        this.loading.set(false);
        this.toast.error(this.onlyMessage(e), 15000);
      }
    });
  }

  cancel(){ this.router.navigate(['/materials']); }
  reset(){ this.form.reset(); }
}
