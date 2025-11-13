// sign-in.component.ts
import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { finalize } from 'rxjs/operators';
import { AuthService } from '../../../core/service/auth.service';
import { ToastService } from '../../../core/ui/toast.service';

@Component({
  selector: 'app-sign-in',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  templateUrl: './sign-in.component.html',
  styleUrl: './sign-in.component.scss'
})
export class SignInComponent {
  private fb = inject(FormBuilder);
  private auth = inject(AuthService);
  private router = inject(Router);
  private toast = inject(ToastService);

  loading = signal(false);
  errorMsg = signal<string | null>(null);
  showPassword = signal(false);

  form = this.fb.group({
    userName: ['', [Validators.required, Validators.maxLength(50)]],
    password: ['', [Validators.required, Validators.minLength(6)]],
    remember: [true]
  });

  submit() {
    if (this.form.invalid || this.loading()) return;
    
    this.errorMsg.set(null);
    this.loading.set(true);

    const { userName, password, remember } = this.form.getRawValue();

    this.auth.signIn(userName!, password!, !!remember)
      .pipe(
        finalize(() => this.loading.set(false))
      )
      .subscribe({
        next: () => {
          this.toast.success('Welcome back! Redirecting to dashboard...');
          this.router.navigateByUrl('/home');
        },
        error: (err) => {
          const msg = this.extractErrorMessage(err);
          this.errorMsg.set(msg);
          this.toast.error(this.formatErrorMessage(msg));
        }
      });
  }

  private extractErrorMessage(err: any): string {
    // Priorité des sources d'erreur
    if (err?.userMessage) {
      return err.userMessage;
    }
    if (err?.error?.message) {
      return err.error.message;
    }
    if (err?.error?.title) {
      return err.error.title;
    }
    if (err?.message) {
      return err.message;
    }
    if (typeof err === 'string') {
      return err;
    }
    
    return 'Sign-in failed: incorrect username or password.';
  }

  private formatErrorMessage(error: string): string {
    const errorMap: { [key: string]: string } = {
      'Invalid credentials': 'Invalid username or password. Please try again.',
      'Invalid username or password': 'Invalid username or password. Please try again.',
      'Account locked': 'Your account has been locked. Please contact administrator.',
      'Account not activated': 'Your account is not activated. Please check your email.',
      'Email not confirmed': 'Please confirm your email address before signing in.',
      'User not found': 'No account found with this username.',
      'Password expired': 'Your password has expired. Please reset it.',
      'Too many attempts': 'Too many failed attempts. Please try again in 15 minutes.',
      'Network error': 'Network connection error. Please check your internet connection.',
      'Server error': 'Temporary server issue. Please try again later.',
      'Unauthorized': 'Access denied. Please check your credentials.'
    };

    // Recherche insensible à la casse
    const lowerError = error.toLowerCase();
    for (const [key, value] of Object.entries(errorMap)) {
      if (lowerError.includes(key.toLowerCase())) {
        return value;
      }
    }

    return error; // Retourne le message original si non mappé
  }

  toggleShowPassword() {
    this.showPassword.set(!this.showPassword());
  }

  // Helper methods for template validation
  isFieldInvalid(fieldName: string): boolean {
    const field = this.form.get(fieldName);
    return !!(field && field.invalid && (field.dirty || field.touched));
  }

  getFieldError(fieldName: string): string {
    const field = this.form.get(fieldName);
    
    if (!field?.errors || !field.touched) return '';

    const errors = field.errors;

    if (errors['required']) return 'This field is required';
    if (errors['email']) return 'Please enter a valid email address';
    if (errors['minlength']) return `Minimum ${errors['minlength'].requiredLength} characters required`;
    if (errors['maxlength']) return `Maximum ${errors['maxlength'].requiredLength} characters allowed`;
    
    return '';
  }

  // Method to mark all fields as touched for validation
  markAllFieldsAsTouched() {
    Object.keys(this.form.controls).forEach(key => {
      const control = this.form.get(key);
      control?.markAsTouched();
    });
  }
}