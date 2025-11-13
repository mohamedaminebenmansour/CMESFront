// src/app/Features/Plant/plant-update/plant-update.component.ts
import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';

import { ToastService } from '../../../core/ui/toast.service';
import {
  Currency, CURRENCY_OPTIONS, CURRENCY_LABEL,
  TimeZoneId, TIME_ZONE_ID_OPTIONS, TIME_ZONE_ID_LABEL
} from '../../../core/enum';

import { PlantService, UpdatePlantPayload } from '../../../core/service/plant.service';
import { PlantVM } from '../../../core/model/classes/plant.model';

type Opt<T> = { label: string; value: T };

@Component({
  standalone: true,
  selector: 'app-plant-update',
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  templateUrl: './plant-update.component.html',
  styleUrls: ['./plant-update.component.scss'],
})
export class PlantUpdateComponent {
  private fb     = inject(FormBuilder);
  private route  = inject(ActivatedRoute);
  private router = inject(Router);
  private api    = inject(PlantService);
  private toast  = inject(ToastService);

  loading   = signal(false);
  submitted = false;
  id        = signal<number | null>(null);

  /** Snapshot VM chargé (pour reset). Gardé privé: non utilisé dans le template */
  private loaded: PlantVM | null = null;

  title = computed(() => `Update Plant #${this.id() ?? '—'}`);

  /* ---------- Options ---------- */
  currencyOptions: Opt<Currency>[] =
    CURRENCY_OPTIONS.map(v => ({ value: v, label: CURRENCY_LABEL[v] ?? String(v) }));

  timeZoneOptions: Opt<TimeZoneId>[] =
    TIME_ZONE_ID_OPTIONS.map(v => ({ value: v, label: TIME_ZONE_ID_LABEL[v] ?? String(v) }));

  /* ---------- Form ---------- */
  form = this.fb.group({
    // ✅ Disabled dès l'init; toujours ré-désactivé après fetch/reset
    code: [{ value: '', disabled: true }, [Validators.required, Validators.maxLength(20)]],
    name: ['', [Validators.required, Validators.maxLength(120)]],
    address: ['', [Validators.maxLength(250)]],
    city: ['', [Validators.maxLength(120)]],
    country: ['', [Validators.maxLength(120)]],
    currency: [Currency.TND as Currency, [Validators.required]],
    timeZoneId: [TimeZoneId.UTC as TimeZoneId, [Validators.required]],
  });

  /* ---------- Lifecycle ---------- */
  ngOnInit() {
    const raw = this.route.snapshot.paramMap.get('id');
    const id = raw ? Number(raw) : NaN;
    if (!Number.isFinite(id) || id <= 0) {
      this.toast.error('A valid Plant Id is required.');
      this.cancel();
      return;
    }
    this.id.set(id);
    this.fetch(id);
  }

  private fetch(id: number) {
    this.loading.set(true);
    this.api.getById(id).subscribe({
      next: (vm) => {
        this.loaded = vm;
        this.form.reset({
          code: vm.code ?? '',
          name: vm.name ?? '',
          address: vm.address ?? '',
          city: vm.city ?? '',
          country: vm.country ?? '',
          currency: vm.currency ?? Currency.TND,
          timeZoneId: vm.timeZoneId ?? TimeZoneId.UTC,
        }, { emitEvent: false });

        // ✅ s’assurer que "code" reste disabled après reset
        this.form.get('code')?.disable({ emitEvent: false });

        this.loading.set(false);
      },
      error: (e) => {
        this.loading.set(false);
        this.toast.error(this.onlyMessage(e));
        this.cancel();
      }
    });
  }

  /* ---------- Helpers UI ---------- */
  hasErr(key: keyof typeof this.form.controls) {
    const c = this.form.get(key as string);
    return !!c && c.invalid && (this.submitted || c.dirty || c.touched);
  }

  get codeVal(): string {
    // même disabled, getRawValue() l’enverra. Ici juste pour afficher/erreur
    const v = this.form.get('code')?.value;
    return (v ?? '').toString().trim();
  }

  /** Bandeau d’erreurs globales avec les mêmes textes que le backend */
  get globalErrors(): string[] {
    if (!this.submitted || this.form.valid) return [];
    const f = this.form;
    const msgs: string[] = [];

    if (f.get('code')?.errors?.['required'])     msgs.push('Code is required.');
    if (f.get('code')?.errors?.['maxlength'])    msgs.push('Code must be ≤ 20 characters.');

    if (f.get('name')?.errors?.['required'])     msgs.push('Name is required.');
    if (f.get('name')?.errors?.['maxlength'])    msgs.push('Name must be ≤ 120 characters.');

    if (f.get('address')?.errors?.['maxlength']) msgs.push('Address must be ≤ 250 characters.');
    if (f.get('city')?.errors?.['maxlength'])    msgs.push('City must be ≤ 120 characters.');
    if (f.get('country')?.errors?.['maxlength']) msgs.push('Country must be ≤ 120 characters.');

    if (f.get('currency')?.errors?.['required'])   msgs.push('Currency is invalid.');
    if (f.get('timeZoneId')?.errors?.['required']) msgs.push('TimeZoneId is invalid.');

    return msgs;
  }

  /* ---------- Actions ---------- */
  save() {
    this.submitted = true;

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.toast.warning('Please review the highlighted fields.');
      return;
    }

    const id = this.id(); if (!id) return;

    this.loading.set(true);
    const raw = this.form.getRawValue(); // ✅ inclut "code" (disabled)

    const payload: UpdatePlantPayload = {
      id,
      code: (raw.code ?? '').trim(),
      name: (raw.name ?? '').trim(),
      address: raw.address?.trim() || null,
      city: raw.city?.trim() || null,
      country: raw.country?.trim() || null,
      currency: raw.currency!,
      timeZoneId: raw.timeZoneId!,
    };

    this.api.update(payload).subscribe({
      next: (res) => {
        this.loading.set(false);
        const msg = (typeof res === 'string' && res.trim())
          ? res
          : `Plant “${payload.code}” updated successfully.`;
        this.toast.success(msg, 6000);
        this.router.navigate(['/plants', id]); // retour aux détails
      },
      error: (e) => {
        this.loading.set(false);
        this.toast.error(this.onlyMessage(e), 15000);
      }
    });
  }

  resetToLoaded() {
    if (!this.loaded) return;

    this.form.reset({
      code: this.loaded.code ?? '',
      name: this.loaded.name ?? '',
      address: this.loaded.address ?? '',
      city: this.loaded.city ?? '',
      country: this.loaded.country ?? '',
      currency: this.loaded.currency ?? Currency.TND,
      timeZoneId: this.loaded.timeZoneId ?? TimeZoneId.UTC,
    }, { emitEvent: false });

    // ✅ rester disabled après reset
    this.form.get('code')?.disable({ emitEvent: false });

    this.form.markAsPristine();
    this.submitted = false;
  }

  cancel() {
    const id = this.id();
    if (id) this.router.navigate(['/plants', id]);
    else this.router.navigate(['/plants']);
  }

  /* ---------- Messages d’erreur backend ---------- */
  private onlyMessage(e: any): string {
    const body = e?.error ?? e;
    let msg: string =
      (typeof body?.Message === 'string' && body.Message) ||
      (typeof body?.message === 'string' && body.message) ||
      (typeof body?.title === 'string' && body.title) ||
      (typeof body?.error_description === 'string' && body.error_description) ||
      (typeof body?.error === 'string' && body.error) ||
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
    return msg || 'Request failed.';
  }
}
