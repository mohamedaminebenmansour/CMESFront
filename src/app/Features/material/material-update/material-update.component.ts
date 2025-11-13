import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators, AbstractControl } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';

import { MaterialService, UpdateMaterialPayload } from '../../../core/service/material.service';
import { ProcessService } from '../../../core/service/process.service';
import { IndustrySector, ProcurementType, UnitOfMeasure, Status, MaterialType } from '../../../core/enum';
import { ToastService } from '../../../core/ui/toast.service';

type Option<T> = { label: string; value: T };
function humanLabel(key: string) { return key.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/_/g, ' '); }
function enumToOptions<T extends object, V = any>(e: T): Option<V>[] {
  return Object.keys(e).filter(k => isNaN(Number(k))).map(k => ({ label: humanLabel(k), value: (e as any)[k] as V }));
}

@Component({
  standalone: true,
  selector: 'app-material-update',
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  templateUrl: './material-update.component.html',
  styleUrls: ['./material-update.component.scss']
})
export class MaterialUpdateComponent {
  private fb     = inject(FormBuilder);
  private route  = inject(ActivatedRoute);
  private router = inject(Router);
  private api    = inject(MaterialService);
  private toast  = inject(ToastService);
  private proc   = inject(ProcessService);

  id = signal<number>(0);
  loading = signal(false);

  // Process options
  loadingProcesses = false;
  processOptions: Option<string>[] = [];
  processLoadError = '';

  // Select options
  industrySectorOptions   = enumToOptions(IndustrySector);
  procurementTypeOptions  = enumToOptions(ProcurementType);
  uomOptions              = enumToOptions(UnitOfMeasure);
  statusOptions           = enumToOptions(Status);
  materialTypeOptions     = enumToOptions(MaterialType);

  form = this.fb.group({
    // ✅ ID affiché dans le form (désactivé) — pas envoyé au backend
    idDisplay: [{ value: '', disabled: true }],

    materialName: ['', [Validators.required, Validators.maxLength(200)]],
    description:  ['',[Validators.maxLength(500)]],

    // Process optionnel
    processCode:  [null as string | null],

    industrySector:        [null as IndustrySector  | null, Validators.required],
    procurementType:       [null as ProcurementType | null, Validators.required],
    baseUnitOfMeasurement: [null as UnitOfMeasure   | null, Validators.required],
    materialStatus:        [null as Status          | null, Validators.required],

    // ⚠️ Type désactivé (on ne peut pas le changer)
    materialType:          [{ value: null as MaterialType | null, disabled: true }, Validators.required],

    manufacturer:          ['',[Validators.maxLength(100)]]
  });

  ngOnInit(){
    // route id
    const raw = this.route.snapshot.paramMap.get('id');
    const id = raw ? Number(raw) : 0;
    this.id.set(id);

    // charger processes
    this.loadProcesses();

    // charger matériel
    this.api.getById(id).subscribe({
      next: (vm) => {
        this.form.patchValue({
          idDisplay:        `${vm.id}`,
          materialName:     vm.name,
          description:      vm.description,
          processCode:      vm.processCode ?? null,
          industrySector:   vm.sector,
          procurementType:  vm.procurement,
          baseUnitOfMeasurement: vm.uom,
          materialStatus:   vm.status,
          materialType:     vm.type,   // valeur visible, champ désactivé
          manufacturer:     vm.manufacturer
        });
      },
      error: (e) => this.toast.error(this.onlyMessage(e), 12000)
    });
  }

  private loadProcesses() {
    this.loadingProcesses = true;
    this.processLoadError = '';
    this.proc.getAll().subscribe({
      next: list => {
        this.processOptions = (list ?? [])
          .sort((a, b) => (a.name || '').localeCompare(b.name || '') || (a.code || '').localeCompare(b.code || ''))
          .map(p => ({ label: p.name ? `${p.name} (${p.code})` : p.code, value: p.code }));
        this.loadingProcesses = false;
      },
      error: err => {
        this.processLoadError = err?.message ?? 'Failed to load processes.';
        this.processOptions = [];
        this.loadingProcesses = false;
      }
    });
  }

  // -------- helpers toasts & errors --------
  private onlyMessage(e: any): string {
    const body = e?.error ?? e;
    let msg: string =
      body?.Data ?? body?.data ??
      body?.Message ?? body?.message ?? body?.title ??
      body?.error_description ?? body?.error ??
      (typeof body === 'string' ? body : '');
    if (msg) msg = msg.replace(/\r\n/g, ' ').replace(/\s+/g, ' ').trim();
    if (/request validation failed/i.test(msg)) {
      const i = msg.lastIndexOf(':');
      if (i !== -1 && i < msg.length - 1) msg = msg.slice(i + 1).trim();
    }
    if (!msg) {
      const errors = body?.Errors ?? body?.errors;
      if (Array.isArray(errors)) {
        msg = errors.filter((x: any) => typeof x === 'string').join('\n');
      } else if (errors && typeof errors === 'object') {
        const lines: string[] = [];
        for (const [k, v] of Object.entries(errors)) {
          if (Array.isArray(v)) (v as any[]).forEach(s => typeof s === 'string' && lines.push(`${k}: ${s}`));
          else if (typeof v === 'string') lines.push(`${k}: ${v}`);
        }
        msg = lines.join('\n');
      }
    }
    return msg || 'Update failed.';
  }

  /** Construit les messages d’erreurs du formulaire (pour le toast rouge). */
  private collectFormErrors(): string[] {
    const msgs: string[] = [];
    const push = (label: string, c: AbstractControl | null, extra?: string) => {
      if (!c) return;
      const e = c.errors;
      if (!e) return;
      if (e['required']) msgs.push(`${label}: required.`);
      if (e['maxlength']) msgs.push(`${label}: must not exceed ${e['maxlength'].requiredLength} characters.`);
      if (extra) msgs.push(`${label}: ${extra}`);
    };

    push('Material Id', this.form.get('idDisplay'));
    push('Material Name', this.form.get('materialName'));
    push('Description', this.form.get('description'));
    // processCode est optionnel → pas de required
    push('Industry Sector', this.form.get('industrySector'));
    push('Procurement', this.form.get('procurementType'));
    push('Base UoM', this.form.get('baseUnitOfMeasurement'));
    push('Status', this.form.get('materialStatus'));
    // materialType est disabled (immutabilité) → pas de validation
    push('Manufacturer', this.form.get('manufacturer'));

    return msgs;
  }

  private successMessage(res: any, fallback: string): string {
    if (typeof res === 'string' && res.trim()) return res.trim();
    const candidate = res?.Data ?? res?.data ?? res?.Message ?? res?.message;
    if (typeof candidate === 'string' && candidate.trim()) return candidate.trim();
    return fallback;
  }

  // -------- actions --------
  save(){
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      const errs = this.collectFormErrors();
      // ✅ toast rouge avec toutes les erreurs
      this.toast.error(errs.length ? errs.join('\n') : 'Please fix the form.', 12000);
      return;
    }

    this.loading.set(true);
    // NB: idDisplay est disabled → non inclu ; on prend l’id depuis la route/signal
    const payload: UpdateMaterialPayload = {
      id: this.id(),
      ...(this.form.getRawValue() as any)   // ne contient pas idDisplay ni materialType (disabled)
    };

    this.api.update(payload).subscribe({
      next: (res) => {
        this.loading.set(false);
        const msg = this.successMessage(res, 'Material updated successfully.');
        this.toast.success(msg, 8000);
        this.router.navigate(['/materials', this.id()]);
      },
      error: (e) => {
        this.loading.set(false);
        this.toast.error(this.onlyMessage(e), 15000);
      }
    });
  }

  cancel(){ this.router.navigate(['/materials', this.id()]); }
  hasErr(c: keyof typeof this.form.controls){ const ctrl=this.form.get(c as string); return !!ctrl && ctrl.touched && ctrl.invalid; }
}
