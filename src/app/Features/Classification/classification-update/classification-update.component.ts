import { Component, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import {
  ReactiveFormsModule, FormBuilder, Validators,
  AbstractControl, ValidationErrors
} from '@angular/forms';

import { ToastService } from '../../../core/ui/toast.service';
import {
  ClassificationService,
  UpdateClassificationPayload
} from '../../../core/service/classification.service';

import {
  ClassType, CLASS_TYPE_OPTIONS, CLASS_TYPE_LABEL,
  ProcurementType, PROCUREMENT_OPTIONS, PROCUREMENT_LABEL,
  ClassificationCategory, CLASSIFICATION_CATEGORY_OPTIONS, CLASSIFICATION_CATEGORY_LABEL,
  PriorityLevel, PRIORITY_LEVEL_OPTIONS, PRIORITY_LEVEL_LABEL
} from '../../../core/enum';

type Opt<T = string> = { value: T; label: string };

function validityWindowValidator(g: AbstractControl): ValidationErrors | null {
  const start = g.get('validityStartDate')?.value as string | null;
  const end = g.get('validityEndDate')?.value as string | null;
  if (!start || !end) return null;
  const s = new Date(start);
  const e = new Date(end);
  return (isFinite(+s) && isFinite(+e) && e < s) ? { dateOrder: true } : null;
}

@Component({
  standalone: true,
  selector: 'app-classification-update',
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  templateUrl: './classification-update.component.html',
  styleUrls: ['./classification-update.component.scss']
})
export class ClassificationUpdateComponent {
  /* services */
  private fb = inject(FormBuilder);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private toast = inject(ToastService);
  private api = inject(ClassificationService);

  /* state */
  loading = signal(false);
  submitted = false;
  private _loaded = signal<any | null>(null);
  loaded = computed(() => this._loaded());
  title = computed(() => 'Update Classification');

  /* editability of ClassType */
  canEditClassType = signal(false);

  /* options */
  classTypeOptions: Opt<ClassType>[] = CLASS_TYPE_OPTIONS.map(v => ({ value: v, label: CLASS_TYPE_LABEL[v] }));
  procurementTypeOptions: Opt<ProcurementType>[] = PROCUREMENT_OPTIONS.map(v => ({ value: v, label: PROCUREMENT_LABEL[v] }));
  categoryOptions: Opt<ClassificationCategory>[] = CLASSIFICATION_CATEGORY_OPTIONS.map(v => ({ value: v, label: CLASSIFICATION_CATEGORY_LABEL[v] }));
  priorityOptions: Opt<PriorityLevel>[] = PRIORITY_LEVEL_OPTIONS.map(v => ({ value: v, label: PRIORITY_LEVEL_LABEL[v] }));

  /* form */
  form = this.fb.group({
    id: [{ value: 0, disabled: true }, [Validators.required]],
    code: [{ value: '', disabled: true }, [Validators.required, Validators.maxLength(200)]],
    // IMPORTANT: classType is NOT disabled here. We'll enable/disable after fetch based on links.
    classType: ['' as unknown as ClassType, [Validators.required]],

    description: ['', [Validators.maxLength(500)]],
    procurementType: [null as unknown as ProcurementType, [Validators.required]],
    category: [null as unknown as ClassificationCategory, [Validators.required]],
    priority: [null as unknown as PriorityLevel, [Validators.required]],
    validityStartDate: ['', [Validators.required]],
    validityEndDate: ['']
  }, { validators: [validityWindowValidator] });

  /* lifecycle */
  ngOnInit() {
    const id = Number(this.route.snapshot.paramMap.get('id') ?? 0);
    if (!id) { this.toast.error('Invalid classification id.', 6000); this.cancel(); return; }
    this.fetch(id);
  }

  /* helpers date */
  private toIsoString(v: string | Date | null | undefined): string | null {
    if (v == null) return null;
    return v instanceof Date ? v.toISOString() : v;
  }
  private toLocalDatetime(iso?: string | null): string {
    if (!iso) return '';
    const d = new Date(iso); if (!isFinite(+d)) return '';
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }
  private toIsoUtc(local?: string | null): string | null {
    if (!local) return null;
    const d = new Date(local);
    return isFinite(+d) ? d.toISOString() : null;
  }

  /* fetch */
  private fetch(id: number) {
    this.loading.set(true);
    this.api.getById(id).subscribe({
      next: vm => {
        this.loading.set(false);
        if (!vm) { this.toast.error(`Classification ${id} not found.`, 6000); this.cancel(); return; }
        this._loaded.set(vm);

        // patch form values
        this.form.reset({
          id: vm.id ?? 0,
          code: vm.code ?? '',
          classType: vm.classType ?? '',

          description: vm.description ?? '',
          procurementType: vm.procurementType ?? null,
          category: vm.category ?? null,
          priority: vm.priority ?? null,
          validityStartDate: this.toLocalDatetime(this.toIsoString(vm.validityStartDate)),
          validityEndDate: this.toLocalDatetime(this.toIsoString(vm.validityEndDate))
        });

        // always keep these locked
        ['id','code'].forEach(k => this.form.get(k)?.disable());

        // decide if ClassType can be edited (no links at all)
        const noLinks =
          (Number(vm.materialCount ?? 0) + Number(vm.characteristicCount ?? 0)) === 0;

        this.canEditClassType.set(noLinks);
        const ct = this.form.get('classType');
        noLinks ? ct?.enable() : ct?.disable();
      },
      error: () => {
        this.loading.set(false);
        this.toast.error('Failed to load classification.', 8000);
        this.cancel();
      }
    });
  }

  /* form helpers */
  hasErr(key: keyof typeof this.form.controls) {
    const c = this.form.get(key as string);
    return !!c && c.invalid && (this.submitted || c.dirty || c.touched);
  }

  get globalErrors(): string[] {
    if (!this.submitted || this.form.valid) return [];
    const f = this.form, msgs: string[] = [];
    if (f.errors?.['dateOrder']) msgs.push('ValidityEndDate must be on or after ValidityStartDate.');
    const req = (k: string, msg: string) => f.get(k)?.errors?.['required'] && msgs.push(msg);
    req('code', 'Code is required.');
    req('classType', 'ClassType must be selected.');
    req('procurementType', 'ProcurementType is required.');
    req('category', 'Category is required.');
    req('priority', 'Priority is required.');
    req('validityStartDate', 'ValidityStartDate is required.');
    if (f.get('code')?.errors?.['maxlength']) msgs.push('Code must be ≤ 200 characters.');
    if (f.get('description')?.errors?.['maxlength']) msgs.push('Description must be ≤ 500 characters.');
    return msgs;
  }

  /* actions */
  save() {
    this.submitted = true;
    this.form.updateValueAndValidity();

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.toast.error(this.globalErrors.join('\n') || 'Please review the highlighted fields.', 10000);
      const el = document.querySelector('.field.is-invalid, .ng-invalid') as HTMLElement | null;
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    const vm = this._loaded(); if (!vm) return;
    const raw = this.form.getRawValue();

    const payload: UpdateClassificationPayload = {
      id: vm.id,
      code: vm.code, // immutable
      // If editable, take the chosen value; otherwise keep original vm.classType
      classType: this.canEditClassType() ? (raw.classType as ClassType) : vm.classType,
      description: (raw.description ?? '').trim() || null,
      procurementType: raw.procurementType as ProcurementType,
      category: raw.category as ClassificationCategory,
      priority: raw.priority as PriorityLevel,
      validityStartDate: this.toIsoUtc(raw.validityStartDate) ?? new Date().toISOString(),
      validityEndDate: this.toIsoUtc(raw.validityEndDate ?? null)
    };

    this.loading.set(true);
    this.api.update(payload).subscribe({
      next: (msg) => {
        this.loading.set(false);
        this.toast.success(msg || 'Classification updated.', 6000);
        this.router.navigate(['/classifications']);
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

  cancel() { this.router.navigate(['/classifications']); }
}
