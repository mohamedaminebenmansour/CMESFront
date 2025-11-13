import { Component, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators, AbstractControl, ValidationErrors } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';

import { BomHeaderService, UpdateBomHeaderPayload } from '../../../core/service/bom-header.service';
import { ToastService } from '../../../core/ui/toast.service';
import { Status, UnitOfMeasure, BomVariant } from '../../../core/enum';

type Option<T = any> = { label: string; value: T };

// ---------- helpers ----------
function humanLabel(key: string) { return key.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/_/g, ' '); }
function enumNames(e: object) { return Object.keys(e).filter(k => isNaN(Number(k))); }
function enumToStringOptions(e: object): Option<string>[] {
  return enumNames(e).map(k => ({ label: humanLabel(k), value: k })); // value = "Active", "Principal", etc.
}
function dateRangeValidator(fromKey: string, toKey: string) {
  return (group: AbstractControl): ValidationErrors | null => {
    const from = group.get(fromKey)?.value;
    const to   = group.get(toKey)?.value;
    if (!from || !to) return null;
    const a = new Date(from), b = new Date(to);
    return a.getTime() < b.getTime() ? null : { dateRange: 'ValidFrom must be earlier than ValidTo' };
  };
}
function toDateInput(v: string | Date | null | undefined): string | null {
  if (!v) return null;
  const d = v instanceof Date ? v : new Date(v);
  if (isNaN(d.getTime())) return null;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

@Component({
  selector: 'app-bom-header-update',
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  templateUrl: './bom-header-update.component.html',
  styleUrls: ['./bom-header-update.component.scss']
})
export class BomHeaderUpdateComponent {
  private fb     = inject(FormBuilder);
  private route  = inject(ActivatedRoute);
  private router = inject(Router);
  private api    = inject(BomHeaderService);
  private toast  = inject(ToastService);

  id      = signal<number>(0);
  loading = signal(false);
  title   = computed(() => `Update BOM Header #${this.id()}`);

  // ⚠️ options = chaînes (compatibles avec le HTML)
  statusOptions  = enumToStringOptions(Status);
  uomOptions     = enumToStringOptions(UnitOfMeasure);
  variantOptions = enumToStringOptions(BomVariant);

  form = this.fb.group({
    bomNumber:    [{value: '', disabled: true}],    // immutable (affiché/assuré)
    materialName: [{value: '', disabled: true}],    // immutable
    description:  ['',[Validators.maxLength(500)]],
    baseQuantity: [1,[Validators.required, Validators.min(0.0001)]],
    unit:         [null as string | null, Validators.required],        // string enum
    bomStatus:    [null as string | null, Validators.required],        // string enum
    variant:      [{value: null as string | null, disabled: true}, Validators.required], // string enum immuable
    validFrom:    [null as string | null, Validators.required],
    validTo:      [null as string | null, Validators.required],
  }, { validators: dateRangeValidator('validFrom','validTo') });

  // bornes dynamiques pour les <input type="date">
  get maxForFrom(): string | null {
    return this.form.get('validTo')?.value || null;
  }
  get minForTo(): string | null {
    return this.form.get('validFrom')?.value || null;
  }

  openPicker(input: HTMLInputElement) {
    // @ts-ignore — showPicker est supporté par la plupart des navigateurs Chromium
    if (input?.showPicker) input.showPicker(); else input?.focus();
  }
  setToday(ctrl: 'validFrom' | 'validTo') {
    const today = toDateInput(new Date())!;
    this.form.get(ctrl)?.setValue(today);
    this.form.get(ctrl)?.markAsDirty();
    this.form.updateValueAndValidity();
  }

  // -------- toast helpers --------
  private onlyMessage(e: any): string {
    const body = e?.error ?? e;
    let msg: string =
      body?.Data ?? body?.data ?? body?.Message ?? body?.message ?? body?.title ??
      body?.error_description ?? body?.error ?? (typeof body === 'string' ? body : '');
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
    return msg || 'Request failed.';
  }
  private successMessage(res: any, fallback: string): string {
    if (typeof res === 'string' && res.trim()) return res.trim();
    const candidate = res?.Data ?? res?.data ?? res?.Message ?? res?.message;
    return (typeof candidate === 'string' && candidate.trim()) ? candidate.trim() : fallback;
  }

  // -------- lifecycle --------
  ngOnInit() {
    const raw = this.route.snapshot.paramMap.get('id');
    const id = raw ? Number(raw) : 0;
    this.id.set(id);

    this.api.getById(id).subscribe({
      next: vm => {
        // vm.unit / vm.status / vm.variant arrivent en chaînes (backend enum->string)
        this.form.patchValue({
          bomNumber:    vm.bomNumber,
          materialName: vm.materialName,
          description:  vm.description,
          baseQuantity: vm.baseQty,
          unit:         vm.unit as any,       // ex. "KG"
          bomStatus:    vm.status as any,     // ex. "Active"
          variant:      vm.variant as any,    // ex. "Principal"
          validFrom:    toDateInput((vm as any).validFrom) ?? toDateInput(vm['validFrom']) ?? toDateInput(vm['createdAt']),
          validTo:      toDateInput((vm as any).validTo)   ?? toDateInput(vm['validTo']),
        });
      },
      error: e => this.toast.error(this.onlyMessage(e))
    });
  }

  // -------- actions --------
  save() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.toast.warning('Please fix the form.');
      return;
    }

    this.loading.set(true);
    const raw = this.form.getRawValue(); // inclut les contrôles disabled

    const payload: UpdateBomHeaderPayload = {
      id: this.id(),
      bomNumber:    raw.bomNumber!,       // assertions immuables
      materialName: raw.materialName!,
      description:  raw.description || null,
      bomStatus:    Status[raw.bomStatus as keyof typeof Status],       // "Active" | "Inactive"...
      unit:         UnitOfMeasure[raw.unit as keyof typeof UnitOfMeasure], // convert string to enum
      baseQuantity: Number(raw.baseQuantity),
      variant:      BomVariant[raw.variant as keyof typeof BomVariant], // convert string to enum
      validFrom:    raw.validFrom!,       // "yyyy-MM-dd" OK pour .NET
      validTo:      raw.validTo!
    };

    this.api.update(payload).subscribe({
      next: (res: string) => {
        this.loading.set(false);
        this.toast.success(this.successMessage(res, 'BOM header updated successfully.'), 8000);
        this.router.navigate(['/bom-headers', this.id()]);
      },
      error: (e: unknown) => {
        this.loading.set(false);
        this.toast.error(this.onlyMessage(e), 15000);
      }
    });
  }

  cancel() { this.router.navigate(['/bom-headers', this.id()]); }
  hasErr(c: keyof typeof this.form.controls) {
    const ctrl = this.form.get(c as string);
    return !!ctrl && ctrl.touched && (ctrl.invalid || (this.form.errors?.['dateRange'] && (c==='validFrom' || c==='validTo')));
  }
}
