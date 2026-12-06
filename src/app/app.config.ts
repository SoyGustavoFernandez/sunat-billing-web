import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { routes } from './app.routes';
import { platformKeyInterceptor } from './core/auth/platform-key.interceptor';
import { apiErrorInterceptor } from './core/errors/api-error.interceptor';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withComponentInputBinding()),
    // The error interceptor goes first so that it sees every failure of the chain
    provideHttpClient(withInterceptors([apiErrorInterceptor, platformKeyInterceptor])),
  ],
};
