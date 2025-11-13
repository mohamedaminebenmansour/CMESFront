import { Component, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import {
  ReactiveFormsModule, FormBuilder, Validators,
  AbstractControl, ValidationErrors, AsyncValidatorFn
} from '@angular/forms';
import { of, timer } from 'rxjs';
import { map, switchMap, catchError } from 'rxjs/operators';

import { ToastService } from '../../../core/ui/toast.service';
import {
  AuthorizationService,
  AddRoleRequest
} from '../../../core/service/authorization.service';

/* ---------- Helpers ---------- */
const CODE_RE = /^[A-Z0-9_.-]{2,64}$/;
const HEX_RE  = /^#(?:[0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$/;

function makeRoleCode(name: string): string {
  const s = (name ?? '').trim()
    .replace(/\s+/g, '_')        // spaces -> _
    .replace(/[^A-Za-z0-9_.-]/g, '') // drop others
    .toUpperCase();
  return s.slice(0, 64);
}

/** Async validator: uniqueness of RoleName (uses getRoles) */
function roleNameUniqueValidator(api: AuthorizationService): AsyncValidatorFn {
  return (ctrl: AbstractControl) => {
    const raw = String(ctrl.value ?? '').trim();
    if (!raw) return of(null);
    return timer(250).pipe(
      switchMap(() => api.getRoles()),
      map(roles => roles.some(r => (r.name || '').trim().toLowerCase() === raw.toLowerCase())
        ? ({ roleTaken: true }) : null),
      catchError(() => of(null))
    );
  };
}

@Component({
  standalone: true,
  selector: 'app-role-create',
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  templateUrl: './role-create.component.html',
  styleUrls: ['./role-create.component.scss'] // ← réutilise ton thème “dark glass”
})
export class RoleCreateComponent {
  private fb = inject(FormBuilder);
  private router = inject(Router);
  private toast = inject(ToastService);
  private api = inject(AuthorizationService);

  loading = signal(false);
  submitted = false;
  title = computed(() => 'Create Role');

  form = this.fb.group({
    roleName: ['', {
      validators: [Validators.required, Validators.maxLength(100)],
      asyncValidators: [roleNameUniqueValidator(this.api)],
      updateOn: 'blur'
    }],
    code: ['', [Validators.required, Validators.maxLength(64), Validators.pattern(CODE_RE)]],
    displayName: ['', [Validators.maxLength(128)]],
    description: ['', [Validators.required, Validators.maxLength(250)]],
    colorHex: ['', [Validators.pattern(HEX_RE)]],
    isSystem: [false],
    isActive: [true],
    notes: ['', [Validators.maxLength(512)]],
  });

  constructor() {
    // Auto-fill Code from RoleName (only if user hasn't touched Code)
    this.form.get('roleName')!.valueChanges.subscribe(v => {
      const codeCtrl = this.form.get('code')!;
      if (!codeCtrl.dirty) {
        codeCtrl.setValue(makeRoleCode(String(v || '')), { emitEvent: false });
      }
      const dispCtrl = this.form.get('displayName')!;
      if (!dispCtrl.dirty) {
        dispCtrl.setValue(String(v || ''), { emitEvent: false });
      }
    });
  }

  touched(key: keyof typeof this.form.controls) {
    const c = this.form.get(key as string);
    return !!c && (c.dirty || c.touched);
  }
  hasErr(key: keyof typeof this.form.controls) {
    const c = this.form.get(key as string);
    return !!c && c.invalid && (this.submitted || c.dirty || c.touched);
  }

  get globalErrors(): string[] {
    if (!this.submitted || this.form.valid) return [];
    const f = this.form;
    const msgs: string[] = [];
    const req = (k: string, msg: string) => f.get(k)?.errors?.['required'] && msgs.push(msg);

    req('roleName', 'Role name is required.');
    if (f.get('roleName')?.errors?.['maxlength']) msgs.push('Role name must be ≤ 100.');
    if (f.get('roleName')?.errors?.['roleTaken']) msgs.push('Role name already exists.');

    req('code', 'Code is required.');
    if (f.get('code')?.errors?.['maxlength']) msgs.push('Code must be ≤ 64.');
    if (f.get('code')?.errors?.['pattern']) msgs.push('Code must match A–Z, 0–9, dot, underscore or hyphen (2–64).');

    if (f.get('displayName')?.errors?.['maxlength']) msgs.push('Display name ≤ 128.');
    req('description', 'Description is required.');
    if (f.get('description')?.errors?.['maxlength']) msgs.push('Description ≤ 250.');
    if (f.get('colorHex')?.errors?.['pattern']) msgs.push('Color must be HEX like #2563EB or #FFF.');
    if (f.get('notes')?.errors?.['maxlength']) msgs.push('Notes ≤ 512.');

    return msgs;
  }

  private buildPayload(): AddRoleRequest {
    const raw = this.form.getRawValue();
    return {
      roleName: (raw.roleName ?? '').trim(),
      description: (raw.description ?? '').trim(),
      code: (raw.code ?? '').trim(),
      displayName: (raw.displayName ?? '').trim() || null,
      colorHex: (raw.colorHex ?? '').trim() || null,
      isSystem: !!raw.isSystem,
      isActive: !!raw.isActive,
      notes: (raw.notes ?? '').trim() || null
    };
  }

  save() {
    this.submitted = true;
    this.form.updateValueAndValidity();

    if (this.form.pending) {
      this.toast.error('Validating form… please wait a second.', 4000);
      return;
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      const el = document.querySelector('.field.is-invalid, .ng-invalid') as HTMLElement | null;
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      this.toast.error(this.globalErrors.join('\n') || 'Please review the highlighted fields.', 10000);
      return;
    }

    this.loading.set(true);
    const payload = this.buildPayload();

    this.api.createRole(payload).subscribe({
      next: (msg) => {
        this.loading.set(false);
        this.toast.success(msg || 'Role created.', 6000);
        this.router.navigate(['/roles']);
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
      roleName: '',
      code: '',
      displayName: '',
      description: '',
      colorHex: '',
      isSystem: false,
      isActive: true,
      notes: ''
    });
  }

  cancel() {
    this.router.navigate(['/roles']);
  }
}
