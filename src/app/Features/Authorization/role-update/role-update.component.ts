import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import {
  FormBuilder, ReactiveFormsModule, Validators,
  AbstractControl, ValidationErrors, FormGroup, FormControl, NonNullableFormBuilder
} from '@angular/forms';
import { ToastService } from '../../../core/ui/toast.service';
import { AuthorizationService, EditRoleRequest } from '../../../core/service/authorization.service';
import { RoleVM } from '../../../core/model/classes/role.model';

const HEX_REGEX = /^#(?:[0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$/;
function hexColorValidator(ctrl: AbstractControl): ValidationErrors | null {
  const v = String(ctrl.value ?? '').trim();
  return !v ? null : (HEX_REGEX.test(v) ? null : { hex: true });
}
function notEmptyMax(len: number) { return [Validators.required, Validators.maxLength(len)]; }

type RoleFormShape = {
  id:          FormControl<number>;
  roleName:    FormControl<string>;
  code:        FormControl<string>;
  displayName: FormControl<string>;
  description: FormControl<string>;
  colorHex:    FormControl<string>;
  isActive:    FormControl<boolean>;
  isSystem:    FormControl<boolean>;
  notes:       FormControl<string>;
};

function extractServerErrors(err: any): string[] {
  const out: string[] = [];
  const body = err?.error ?? err;
  const model = body?.errors || body?.Errors;
  if (model && typeof model === 'object') {
    for (const k of Object.keys(model)) {
      const v = model[k];
      Array.isArray(v) ? v.forEach((m:any)=>m&&out.push(String(m))) : v && out.push(String(v));
    }
  }
  const msg = body?.message || body?.Message || body?.title || body?.Title || body?.error_description || body?.error;
  if (msg) out.push(String(msg));
  return Array.from(new Set(out.filter(Boolean).map((s)=>s.trim()))).length ? out : ['Request failed.'];
}

@Component({
  standalone: true,
  selector: 'app-role-update',
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  templateUrl: './role-update.component.html',
  styleUrls: ['./role-update.component.scss']
})
export class RoleUpdateComponent {
  private fb = inject(FormBuilder) as NonNullableFormBuilder;
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private toast = inject(ToastService);
  private api = inject(AuthorizationService);

  loading = signal(false);
  submitted = false;
  private _vm = signal<RoleVM | null>(null);

  vm = computed(() => this._vm());
  title = computed(() => 'Update Role');

  form: FormGroup<RoleFormShape> = this.fb.group<RoleFormShape>({
    id:           this.fb.control({ value: 0, disabled: true }),
    roleName:     this.fb.control('', { validators: notEmptyMax(100) }),
    code:         this.fb.control({ value: '', disabled: true }, { validators: [Validators.required, Validators.maxLength(64)] }),
    displayName:  this.fb.control('', { validators: [Validators.maxLength(128)] }),
    description:  this.fb.control('', { validators: notEmptyMax(250) }),
    colorHex:     this.fb.control('', { validators: [hexColorValidator] }),
    isActive:     this.fb.control(true),
    isSystem:     this.fb.control({ value: false, disabled: true }),
    notes:        this.fb.control('', { validators: [Validators.maxLength(512)] }),
  });

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id') ?? 0);
    if (!id) { this.toast.error('Invalid role id.', 6000); this.cancel(); return; }
    this.fetch(id);
  }

  private fetch(id: number): void {
    this.loading.set(true);
    this.api.getRoleById(id).subscribe({
      next: (vm) => {
        this.loading.set(false);
        if (!vm) { this.toast.error(`Role ${id} not found.`, 6000); this.cancel(); return; }
        this._vm.set(vm);
        this.patch(vm);
        this.wireCodeAutoSync(!vm.isSystem);
      },
      error: () => { this.loading.set(false); this.toast.error('Failed to load role.', 8000); this.cancel(); }
    });
  }

  private patch(vm: RoleVM): void {
    this.form.controls.id.disable();
    this.form.controls.isSystem.disable();
    if (vm.isSystem) { this.form.controls.code.disable(); this.form.controls.roleName.disable(); }
    else { this.form.controls.code.enable(); this.form.controls.roleName.enable(); }

    this.form.reset({
      id: vm.id,
      roleName: vm.name ?? '',
      code: vm.code ?? '',
      displayName: vm.displayName ?? '',
      description: vm.description ?? '',
      colorHex: vm.colorHex ?? '',
      isActive: vm.isActive ?? true,
      isSystem: vm.isSystem ?? false,
      notes: vm.notes ?? ''
    });
  }

  private wireCodeAutoSync(allow: boolean): void {
    if (!allow) return;
    const nameCtrl = this.form.get('roleName')!;
    const codeCtrl = this.form.get('code')!;
    nameCtrl.valueChanges.subscribe(val => {
      const current = String(codeCtrl.value ?? '').trim();
      if (!current) codeCtrl.setValue(this.makeCodeFromName(val ?? ''), { emitEvent: false });
    });
  }

  hasErr<K extends keyof RoleFormShape>(key: K): boolean {
    const c = this.form.get(String(key)) as AbstractControl | null;
    return !!c && c.invalid && (this.submitted || c.dirty || c.touched);
  }

  get globalErrors(): string[] {
    if (!this.submitted || this.form.valid) return [];
    const f = this.form; const msgs: string[] = [];
    const req = (k: keyof RoleFormShape, m: string) => { const c = f.get(String(k)); if (c?.errors?.['required']) msgs.push(m); };
    req('roleName','Role name is required.');
    req('code','Code is required.');
    req('description','Description is required.');
    if (f.get('roleName')?.errors?.['maxlength']) msgs.push('Role name must be ≤ 100 characters.');
    if (f.get('code')?.errors?.['maxlength']) msgs.push('Code must be ≤ 64 characters.');
    if (f.get('displayName')?.errors?.['maxlength']) msgs.push('Display name must be ≤ 128 characters.');
    if (f.get('description')?.errors?.['maxlength']) msgs.push('Description must be ≤ 250 characters.');
    if (f.get('notes')?.errors?.['maxlength']) msgs.push('Notes must be ≤ 512 characters.');
    if (f.get('colorHex')?.errors?.['hex']) msgs.push('Color must be a valid HEX like #2563EB or #FFF.');
    return msgs;
  }

  private makeCodeFromName(name: string): string {
    let s = String(name ?? '').trim();
    s = s.replace(/\s+/g,'_').replace(/[^A-Za-z0-9_.-]/g,'');
    return s.toUpperCase().slice(0,64);
  }

  private val<T = string>(key: keyof RoleFormShape): T | null {
    const c = this.form.get(String(key));
    return (c ? (c.value as T) : null);
  }

  save(): void {
    if (this.loading()) return;
    this.submitted = true;
    this.form.updateValueAndValidity();

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      const list = this.globalErrors;
      this.toast.error(list.length ? list.join('\n') : 'Please review the highlighted fields.', 10000);
      const el = document.querySelector('.field.is-invalid, .ng-invalid') as HTMLElement | null;
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    const vm = this._vm(); if (!vm) return;

    const roleName = (this.val<string>('roleName') ?? vm.name ?? '').trim();
    const code     = (this.val<string>('code') ?? vm.code ?? this.makeCodeFromName(roleName)).trim();

    const payload: EditRoleRequest = {
      id: vm.id,
      roleName,
      code,
      displayName: (this.val<string>('displayName') ?? '').trim() || null,
      description: (this.val<string>('description') ?? '').trim(),
      colorHex: (this.val<string>('colorHex') ?? '').trim() || null,
      isActive: !!this.val<boolean>('isActive'),
      isSystem: !!this.val<boolean>('isSystem'),
      notes: (this.val<string>('notes') ?? '').trim() || null
    };

    this.loading.set(true);
    this.api.editRole(payload).subscribe({
      next: (msg) => { this.loading.set(false); this.toast.success(msg || 'Role updated.', 6000); this.router.navigate(['/roles']); },
      error: (e) => { this.loading.set(false); const msgs = extractServerErrors(e); this.toast.error(msgs.join('\n'), 15000); }
    });
  }

  cancel(): void { if (!this.loading()) this.router.navigate(['/roles']); }
}
