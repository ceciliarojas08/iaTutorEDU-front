import { ApplicationConfig } from '@angular/core';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { authHttpInterceptorFn, provideAuth0 } from '@auth0/auth0-angular';

import { routes } from './app.routes';
import { environment } from '../environments/environment';

// Acceso defensivo a window: la app es solo navegador hoy, pero si se habilita SSR
// en el futuro, `window` no existirá en el servidor.
const redirectUri = typeof window !== 'undefined' ? window.location.origin : undefined;

export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(routes),
    provideHttpClient(withInterceptors([authHttpInterceptorFn])),
    provideAuth0({
      domain: environment.auth0.domain,
      clientId: environment.auth0.clientId,
      authorizationParams: {
        redirect_uri: redirectUri,
        audience: environment.auth0.audience,
      },
      // Si el callback de Auth0 falla, volver a la vista de acceso para mostrar `error$`.
      errorPath: '/login',
      httpInterceptor: {
        // Solo se adjunta el Access Token a nuestras APIs para evitar fugas a terceros.
        allowedList: [
          { uri: `${environment.apiBaseUrl}/*` },
          { uri: `${environment.agenteBaseUrl}/*` },
        ],
      },
    }),
  ],
};
