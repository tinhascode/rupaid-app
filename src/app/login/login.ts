import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import {
  LucideArrowRight,
  LucideEye,
  LucideEyeOff,
  LucideLockKeyhole,
  LucideMail,
} from '@lucide/angular';
import { Session } from '../core/session';
import { Submission } from '../core/submission';
import { Brand } from '../ui/brand';

@Component({
  imports: [
    Brand,
    ReactiveFormsModule,
    LucideMail,
    LucideLockKeyhole,
    LucideEye,
    LucideEyeOff,
    LucideArrowRight,
  ],
  templateUrl: './login.html',
  styleUrl: './login.scss',
})
export class Login {
  protected readonly session = inject(Session);
  private readonly router = inject(Router);
  protected readonly visible = signal(false);
  protected readonly request = new Submission();
  protected readonly form = inject(FormBuilder).nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required],
  });

  protected submit() {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    this.request.run(this.session.login(this.form.getRawValue()), () => {
      void this.router.navigateByUrl('/resumo', { replaceUrl: true });
    });
  }
}
