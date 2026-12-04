import { Routes } from '@angular/router';
import { AuthForm } from './components/auth-form/auth-form';
import { GameCanvas } from './components/game-canvas/game-canvas';

export const routes: Routes = [
    { path: '', redirectTo: 'auth', pathMatch: 'full' },
    { path: 'auth', component: AuthForm },
    { path: 'play', component: GameCanvas },
]
