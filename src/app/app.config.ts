import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter } from '@angular/router';
import { routes } from './app.routes';
import { providePrimeNG } from 'primeng/config';
import Aura from '@primeuix/themes/aura';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { authInterceptor } from './auth/auth-interceptor';

export const appConfig: ApplicationConfig = {
  providers: [
    provideHttpClient(withInterceptors([authInterceptor])),
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    providePrimeNG({
      theme: {
        preset: Aura,
        options: {
          darkModeSelector: '.p-dark',
          cssLayer: {
              name: 'primeng',
              order: 'theme, base, primeng, components, utilities'
          }
        },
      },
      license: 'eyJpZCI6ImExNTFlYzNjLTA3MzgtNGMwMC1hYmFhLTM2NTNjNDVhZTRkYSIsInByb2R1Y3QiOiJwcmltZXVpIiwidGllciI6ImNvbW11bml0eSIsInR5cGUiOiJkZXYiLCJpYXQiOjE3OTYyNjQ5MTMsImV4cCI6MTgyNzgwMDkxM30.dT_ZhvROjrhben3FLtxlDHeRtOzTQi4MEJsTS9msV0r2FauOuoPxkT_q25RPTN_GKjOUi_FGhbrg00wGWFALAg'
    })
  ]
};
