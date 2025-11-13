import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';

import { CharacteristicService } from '../../../core/service/characteristic.service';
import { CharacteristicVM } from '../../../core/model/classes/characteristic.model';
import { CharacteristicDataType } from '../../../core/enum/characteristic-data-type.enum';
import { UOM_LABEL } from '../../../core/enum/unit-of-measure.enum';
import { ToastService } from '../../../core/ui/toast.service';

@Component({
  standalone: true,
  selector: 'app-characteristic-details',
  imports: [CommonModule, RouterModule],
  templateUrl: './characteristic-details.component.html',
  styleUrls: ['./characteristic-details.component.scss'],
})
export class CharacteristicDetailsComponent {
  // DI
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private api = inject(CharacteristicService);
  private toast = inject(ToastService);

  // state
  loading = signal(true);
  error = signal<string | null>(null);
  item = signal<CharacteristicVM | null>(null);
  id = signal<number | null>(null);

  // delete modal
  confirmOpen = signal(false);
  deleting = signal(false);
  deleteError = signal<string | null>(null);

  // ===== lifecycle =====
  ngOnInit() {
    const raw = this.route.snapshot.paramMap.get('id');
    const id = raw ? Number(raw) : NaN;
    if (!Number.isFinite(id)) {
      this.error.set('Invalid characteristic id.');
      this.loading.set(false);
      return;
    }
    this.id.set(id);
    this.load(id);
  }

  load(id: number) {
    this.loading.set(true);
    this.error.set(null);
    this.api.getById(id).subscribe({
      next: vm => { 
        this.item.set(vm); 
        this.loading.set(false); 
      },
      error: e => {
        const msg = e?.error?.message || e?.message || 'Failed to load characteristic.';
        this.error.set(msg); 
        this.loading.set(false);
        this.toast.error(msg);
      }
    });
  }

  back() { 
    this.router.navigate(['/characteristics']); 
  }

  // ===== Delete flow =====
  askDelete() { 
    this.deleteError.set(null); 
    this.confirmOpen.set(true); 
  }

  cancelDelete() { 
    if (!this.deleting()) this.confirmOpen.set(false); 
  }

  confirmDelete() {
    const id = this.id(); 
    if (!id) return;
    
    this.deleting.set(true); 
    this.deleteError.set(null);
    
    this.api.delete(id).subscribe({
      next: (backendMsg) => {
        this.deleting.set(false); 
        this.confirmOpen.set(false);
        const label = this.item()?.code ?? `#${id}`;
        const msg = (typeof backendMsg === 'string' && backendMsg.trim())
          ? backendMsg : `Characteristic ${label} deleted successfully.`;
        this.toast.success(msg, 6000);
        this.router.navigate(['/characteristics']);
      },
      error: (e) => {
        const err = e?.error?.message || e?.message || 'Delete failed.';
        this.deleteError.set(err); 
        this.deleting.set(false); 
        this.toast.error(err);
      }
    });
  }

  // ===== type guards (UI) =====
  isNumeric = computed(() => this.item()?.characteristicDataType === CharacteristicDataType.Numeric);
  isText = computed(() => this.item()?.characteristicDataType === CharacteristicDataType.Text);
  isDate = computed(() => this.item()?.characteristicDataType === CharacteristicDataType.Date);
  isBoolean = computed(() => this.item()?.characteristicDataType === CharacteristicDataType.Boolean);

  // ===== formatting helpers =====
  private pad(n: number) { return n < 10 ? '0' + n : '' + n; }

  fmtDate(v?: string | Date | null): string {
    if (!v) return '—';
    const d = new Date(v);
    if (!Number.isFinite(+d)) return '—';
    return `${d.getFullYear()}-${this.pad(d.getMonth()+1)}-${this.pad(d.getDate())} ${this.pad(d.getHours())}:${this.pad(d.getMinutes())}`;
  }

  fmtShort(v?: string | Date | null): string {
    if (!v) return '—';
    const d = new Date(v);
    if (!Number.isFinite(+d)) return '—';
    return `${this.pad(d.getDate())}/${this.pad(d.getMonth()+1)}/${d.getFullYear()}`;
  }

  fmtNumber(n: number | null | undefined, decimals?: number | null): string {
    if (n == null) return '—';
    const d = typeof decimals === 'number' && decimals >= 0 ? decimals : undefined;
    return d == null ? String(n) : n.toFixed(d);
  }

  unitLabel(vm: CharacteristicVM | null): string {
    return vm ? vm.unitLabel : '—';
  }

  defaultValuePretty(vm: CharacteristicVM | null): string {
    if (!vm) return '—';
    const raw = vm.defaultValue;
    if (raw == null || raw === '') return '—';

    switch (vm.characteristicDataType) {
      case CharacteristicDataType.Numeric:
        // support "decimalPlaces" pour l'affichage
        return this.fmtNumber(Number(String(raw).replace(',', '.')), vm.decimalPlaces) + (vm.unitLabel ? ` ${vm.unitLabel}` : '');
      case CharacteristicDataType.Date:
        return this.fmtShort(raw);
      case CharacteristicDataType.Boolean:
        return (/^(1|true)$/i.test(raw) ? 'True' : 'False');
      default:
        return String(raw);
    }
  }

  // ===== validity calculations =====
  private daysBetween(a?: string | Date | null, b?: string | Date | null): number | null {
    if (!a || !b) return null;
    const d1 = new Date(a).getTime(), d2 = new Date(b).getTime();
    if (!Number.isFinite(d1) || !Number.isFinite(d2)) return null;
    return Math.max(0, Math.round((d2 - d1) / (1000 * 60 * 60 * 24)));
  }

  validityBadge(vm: CharacteristicVM | null): 'active'|'expired'|'future' {
    if (!vm) return 'expired';
    const now = new Date();
    const vf = vm.activeFrom;
    const vt = vm.activeTo ?? null;
    if (!vf) return 'expired';
    if (vt && now > vt) return 'expired';
    if (now < vf) return 'future';
    return 'active';
  }

  windowDays = computed(() => {
    const vm = this.item(); if (!vm) return null;
    return this.daysBetween(vm.activeFrom, vm.activeTo ?? null);
  });

  remainingDays = computed(() => {
    const vm = this.item(); if (!vm || !vm.activeTo) return null;
    const now = new Date();
    return this.daysBetween(now, vm.activeTo);
  });

  // ===== derived booleans & summaries =====
  hasDefault = computed(() => {
    const vm = this.item();
    return !!vm && vm.defaultValue != null && vm.defaultValue !== '';
  });

  numericHasAny = computed(() => {
    const vm = this.item(); if (!vm || !this.isNumeric()) return false;
    return (vm.numericMin != null) || (vm.numericMax != null) || (vm.decimalPlaces != null) || (vm.allowNegativeValues === false);
  });

  textHasAny = computed(() => {
    const vm = this.item(); if (!vm || !this.isText()) return false;
    return (vm.maxCharLength != null) || (vm.caseSensitive != null);
  });

  dateHasAny = computed(() => {
    const vm = this.item(); if (!vm || !this.isDate()) return false;
    return !!vm.dateMin || !!vm.dateMax;
  });

  // Contraintes "splittées" pour affichage en liste
  constraintsList = computed(() => {
    const vm = this.item(); if (!vm) return [];
    const items: string[] = [];
    if (vm.multipleValuesAllowed) items.push('Multiple values allowed');

    switch (vm.characteristicDataType) {
      case CharacteristicDataType.Numeric:
        if (vm.allowNegativeValues === false) items.push('No negatives');
        if (vm.numericMin != null) items.push(`Min: ${vm.numericMin}`);
        if (vm.numericMax != null) items.push(`Max: ${vm.numericMax}`);
        if (vm.decimalPlaces != null) items.push(`Decimals: ${vm.decimalPlaces}`);
        break;
      case CharacteristicDataType.Text:
        if (vm.maxCharLength != null) items.push(`Max length: ${vm.maxCharLength}`);
        if (vm.caseSensitive != null) items.push(vm.caseSensitive ? 'Case sensitive' : 'Case insensitive');
        break;
      case CharacteristicDataType.Date:
        if (vm.dateMin) items.push(`From: ${this.fmtShort(vm.dateMin)}`);
        if (vm.dateMax) items.push(`To: ${this.fmtShort(vm.dateMax)}`);
        break;
    }
    return items.length ? items : ['No constraints'];
  });

  // ===== contextual hints (dynamiques) =====
  hints = computed(() => {
    const vm = this.item(); if (!vm) return [];
    const tips: string[] = [];

    // génériques
    if (!vm.activeFrom && !vm.activeTo) {
      tips.push('Set a validity window to control when this characteristic is applicable.');
    }
    if (vm.multipleValuesAllowed) {
      tips.push('Multiple values are allowed — ensure your forms use array inputs.');
    }

    switch (vm.characteristicDataType) {
      case CharacteristicDataType.Numeric:
        if (vm.decimalPlaces != null) tips.push(`Values will be rounded/validated to ${vm.decimalPlaces} decimal place(s).`);
        if (vm.allowNegativeValues === false) tips.push('Negative numbers are rejected.');
        if (vm.numericMin != null || vm.numericMax != null) tips.push('Use min/max to guard process limits.');
        if (vm.unitLabel) tips.push(`Display numbers with unit "${vm.unitLabel}".`);
        break;

      case CharacteristicDataType.Text:
        if (vm.maxCharLength != null) tips.push(`Limit input length to ${vm.maxCharLength} characters.`);
        if (vm.caseSensitive === true) tips.push('Comparisons are case-sensitive.');
        if (vm.caseSensitive === false) tips.push('Comparisons are case-insensitive.');
        break;

      case CharacteristicDataType.Date:
        if (vm.dateMin || vm.dateMax) tips.push('Date must fall within the specified range.');
        tips.push('Store dates in ISO-8601 to avoid timezone drifts.');
        break;

      case CharacteristicDataType.Boolean:
        tips.push('Use toggles/switches in UI for better clarity.');
        break;
    }

    if (this.hasDefault()) tips.push(`A default value ("${this.defaultValuePretty(vm)}") will pre-fill new entries.`);

    return tips;
  });

  // ===== quick facts =====
  facts = computed(() => {
    const vm = this.item(); if (!vm) return [];
    return [
      { icon: 'fa-hashtag',      label: 'Key Label',    value: vm.keyLabel },
      { icon: 'fa-eye',          label: 'Display',      value: vm.displayLabel },
      { icon: 'fa-list-check',   label: 'Constraints',  value: vm.constraintsSummary },
      { icon: 'fa-calendar',     label: 'Validity',     value: vm.validityLabel },
      { icon: 'fa-signal',       label: 'State',        value: vm.activityLabel },
    ];
  });

  // ===== UI labels =====
  dataTypeIcon(vm: CharacteristicVM | null): string {
    const t = vm?.characteristicDataType;
    switch (t) {
      case CharacteristicDataType.Numeric: return 'fa-ruler-combined';
      case CharacteristicDataType.Text:    return 'fa-font';
      case CharacteristicDataType.Date:    return 'fa-calendar-day';
      case CharacteristicDataType.Boolean: return 'fa-toggle-on';
      default:                             return 'fa-shapes';
    }
  }

  validityText(vm: CharacteristicVM | null): string {
    if (!vm) return '—';
    return vm.validityLabel;
  }

  badgeColor(vm: CharacteristicVM | null): string {
    switch (this.validityBadge(vm)) {
      case 'active':  return 'emerald';
      case 'future':  return 'primary';
      case 'expired': return 'rose';
    }
  }

  uomPretty(vm: CharacteristicVM | null): string {
    if (!vm) return '—';
    return vm.unitLabel || (UOM_LABEL as any)[vm.unitLabel] || vm.unitLabel || '—';
  }
}