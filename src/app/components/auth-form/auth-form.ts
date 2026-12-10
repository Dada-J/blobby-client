import { Component, inject, signal } from '@angular/core';
import { Card } from 'primeng/card';
import { ButtonDirective } from 'primeng/button';
import { FormControl, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { InputText } from 'primeng/inputtext';
import { InputPassword } from 'primeng/inputpassword';
import { AuthService } from '../../auth/auth-service';
import { Router } from '@angular/router';
import { Label } from 'primeng/label';

@Component({
  imports: [
    Card,
    ButtonDirective,
    ReactiveFormsModule,
    InputText,
    InputPassword,
    Label
],
  selector: 'app-auth-form',
  styleUrl: './auth-form.scss',
  templateUrl: './auth-form.html',
})
export class AuthForm {
  authService = inject(AuthService);
  router = inject(Router);
  mode = signal<'login' | 'register'>('login');

  form = new FormGroup({
    username: new FormControl('John', {
      nonNullable: true,
      validators: [Validators.required]
    }),
    password: new FormControl('password', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(6)]
    }),
  });

  toggleMode(): void {
    this.mode.update(value => value === 'login' ? 'register' : 'login');
  }

  submit(): void {
    this.form.markAllAsTouched();

    if (this.form.invalid) {
      return;
    }

    const {username, password} = this.form.getRawValue();

    if (this.mode() === 'login') {
      this.login(username, password);
    } else {
      this.register(username, password);
    }
  }

  login(username: string, password: string): void {
    this.authService.login(username, password).subscribe({
      next: (token) => {
        this.authService.setAccessToken(token.accessToken);
        void this.router.navigate(['/play']);
      },
      error: () => {
        // this.messageService.add({
        //   severity: 'error',
        //   summary: 'Erreur',
        //   detail: 'Connexion impossible, réessayez.'
        // })
      }
    });
  }

  register(username: string, password: string): void {
    this.authService.register(username, password).subscribe({
      next: (token) => {
        this.authService.setAccessToken(token.accessToken);
        void this.router.navigate(['/play']);
      },
      error: () => {
        // this.messageService.add({
        //   severity: 'error',
        //   summary: 'Erreur',
        //   detail: 'Connexion impossible, réessayez.'
        // })
      }
    });
  }
}
