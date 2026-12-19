import { Component, inject } from '@angular/core';
import { ButtonDirective, ButtonIcon, ButtonLabel } from 'primeng/button';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../auth/auth-service';
import { Avatar } from 'primeng/avatar';

@Component({
  imports: [ButtonDirective, RouterLink, Avatar, ButtonIcon, ButtonLabel],
  selector: 'app-navbar',
  styleUrl: './navbar.scss',
  templateUrl: './navbar.html',
})
export class Navbar {
  authService = inject(AuthService);
  router = inject(Router);

  logout(): void {
    this.authService.logout().subscribe(() => {
      this.router.navigateByUrl('/');
    })
  }
}
