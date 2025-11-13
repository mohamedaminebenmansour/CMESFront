import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators, AbstractControl, ValidationErrors } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';

import { ApplicationUserService, AddUserPayload } from '../../../core/service/application-user.service';
import { ToastService } from '../../../core/ui/toast.service';

@Component({
  selector: 'app-sign-up',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  templateUrl: './sign-up.component.html',
  styleUrls: ['./sign-up.component.scss']
})
export class SignUpComponent {
  private fb = inject(FormBuilder);
  private userService = inject(ApplicationUserService);
  private router = inject(Router);
  private toast = inject(ToastService);

  loading = false;
  showPassword = false;
  showConfirmPassword = false;
  avatarPreview: string | null = null;
  selectedFile: File | null = null;

  // ===== Identity password policy (doit refléter ton ServiceRegistration) =====
  readonly minLen = 6;            // options.Password.RequiredLength = 6
  readonly requireLower = true;   // RequireLowercase
  readonly requireUpper = true;   // RequireUppercase
  readonly requireDigit = true;   // RequireDigit
 readonly requireSpecial = true; // RequireNonAlphanumeric
  // NOTE: RequiredUniqueChars=1 est déjà couvert par la force des règles ci-dessus.

  signupForm = this.fb.group({
    fullName: ['', [Validators.required, Validators.maxLength(100)]],
    userName: ['', [Validators.required, Validators.maxLength(50)]],
    email: ['', [Validators.required, Validators.email]],
    phoneNumber: [''],
    address: ['', [Validators.maxLength(200)]],
    country: ['', [Validators.maxLength(100)]],
    dateOfBirth: [''],
    isMale: [null as boolean | null],
    employeeCode: ['', [Validators.maxLength(30)]],
    password: ['', [Validators.required, Validators.minLength(this.minLen)]],
    confirmPassword: ['', [Validators.required]]
  }, { validators: SignUpComponent.passwordMatchValidator });

  // ---- Validators
  static passwordMatchValidator(control: AbstractControl): ValidationErrors | null {
    const p = control.get('password')?.value;
    const c = control.get('confirmPassword')?.value;
    return p && c && p !== c ? { passwordMismatch: true } : null;
  }

  // ---- File
  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (!input.files || !input.files[0]) return;

    const file = input.files[0];
    const validTypes = ['image/jpeg', 'image/png', 'image/gif'];
    const maxSize = 4 * 1024 * 1024;

    if (!validTypes.includes(file.type)) {
      this.toast.error('Please select a valid image file (JPG, PNG, GIF)');
      return;
    }
    if (file.size > maxSize) {
      this.toast.error('Image size must be less than 4MB');
      return;
    }

    this.selectedFile = file;
    const reader = new FileReader();
    reader.onload = () => this.avatarPreview = reader.result as string;
    reader.readAsDataURL(file);
  }

  // ---- UI helpers
  togglePasswordVisibility(){ this.showPassword = !this.showPassword; }
  toggleConfirmPasswordVisibility(){ this.showConfirmPassword = !this.showConfirmPassword; }

  showError(name: string): boolean {
    const c = this.signupForm.get(name);
    return !!(c && c.invalid && (c.dirty || c.touched));
  }
  getError(name: string): string {
    const c = this.signupForm.get(name);
    if (!c?.errors) return '';
    if (c.errors['required']) return 'This field is required';
    if (c.errors['email']) return 'Please enter a valid email address';
    if (c.errors['minlength']) return `Minimum ${c.errors['minlength'].requiredLength} characters required`;
    if (c.errors['maxlength']) return `Maximum ${c.errors['maxlength'].requiredLength} characters allowed`;
    if (c.errors['passwordMismatch']) return 'Passwords do not match';
    return '';
  }
  private markAllAsTouched(){ Object.values(this.signupForm.controls).forEach(c => c.markAsTouched()); }

  /** ================= Identity policy checks ================= */
  private hasLower(s: string){ return /[a-z]/.test(s); }
  private hasUpper(s: string){ return /[A-Z]/.test(s); }
  private hasDigit(s: string){ return /\d/.test(s); }
  private hasSpecial(s: string){ return /[^A-Za-z0-9]/.test(s); }

  /** Retourne un objet indiquant quelles règles sont satisfaites */
  get pwdRules(){
    const v = String(this.signupForm.get('password')?.value || '');
    return {
      len: v.length >= this.minLen,
      lower: !this.requireLower || this.hasLower(v),
      upper: !this.requireUpper || this.hasUpper(v),
      digit: !this.requireDigit || this.hasDigit(v),
      special: !this.requireSpecial || this.hasSpecial(v),
    };
  }

  /** Nombre de règles satisfaites (pour la jauge quand ce n’est pas encore valide) */
  private satisfiedCount(): number {
    const r = this.pwdRules;
    return [r.len, r.lower, r.upper, r.digit, r.special].filter(Boolean).length;
  }

  /** Vrai si TOUTES les règles Identity sont satisfaites */
  get pwdMeetsPolicy(): boolean {
    const r = this.pwdRules;
    return r.len && r.lower && r.upper && r.digit && r.special;
  }

  /** ================= Password strength display ================= */
  getPasswordStrengthClass(): string {
    // ✅ Full green seulement si TOUTES les règles Identity sont respectées
    if (this.pwdMeetsPolicy) return 'strong';

    const count = this.satisfiedCount();
    if (count <= 2) return 'weak';
    if (count === 3) return 'fair';
    return 'good'; // 4 règles ok mais pas toutes
  }

  getPasswordStrengthText(): string {
    if (this.pwdMeetsPolicy) return 'Strong';
    const cls = this.getPasswordStrengthClass();
    if (cls === 'weak') return 'Weak';
    if (cls === 'fair') return 'Fair';
    if (cls === 'good') return 'Good';
    return '';
  }

  // ---- Submit
  onSubmit(): void {
    if (this.signupForm.invalid) {
      this.markAllAsTouched();
      this.toast.error('Please fix the errors in the form');
      return;
    }
    // Protection UX supplémentaire: empêche submit si la policy n’est pas respectée (même si minLength=6 est OK)
    if (!this.pwdMeetsPolicy) {
      this.toast.error('Password must include lowercase, uppercase, digit and special character (min 6 chars).');
      return;
    }

    this.loading = true;

    const v = this.signupForm.value;
    const payload: AddUserPayload = {
      fullName: v.fullName!,
      userName: v.userName!,
      email: v.email!,
      phoneNumber: v.phoneNumber || null,
      address: v.address || null,
      country: v.country || null,
      dateOfBirth: v.dateOfBirth ? new Date(v.dateOfBirth) : null,
      isMale: v.isMale,
      employeeCode: v.employeeCode || null,
      profileImage: this.selectedFile || null,
      password: v.password!,
      confirmPassword: v.confirmPassword!
    };

    this.userService.signUp(payload).subscribe({
      next: (res) => {
        if (res === 'Success' || (typeof res === 'string' && res.toLowerCase().includes('success'))) {
          // SignIn.RequireConfirmedEmail = true sur le backend
          this.toast.success('Account created! Please confirm your email before signing in.');
          this.signupForm.reset();
          this.avatarPreview = null;
          this.selectedFile = null;
          setTimeout(() => this.router.navigate(['/signin']), 1200);
        } else {
          switch (res) {
            case 'EmailIsExist':    this.toast.error('This email is already registered.'); break;
            case 'UserNameIsExist': this.toast.error('This username is already taken.');   break;
            case 'RoleMissing':     this.toast.error('System role missing. Contact admin.'); break;
            case 'EmailSendFailed': this.toast.warning('Account created but confirmation email could not be sent.'); break;
            default:                this.toast.error(String(res ?? 'Failed to create account.'));
          }
        }
        this.loading = false;
      },
      error: (e) => {
        const b = e?.error ?? e;
        const msg =
          b?.message || b?.Message || b?.title || b?.error_description || b?.error ||
          (typeof b === 'string' ? b : 'Request failed.');
        this.toast.error(msg);
        this.loading = false;
      }
    });
  }

}
