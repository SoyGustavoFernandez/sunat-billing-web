import { Routes } from '@angular/router';
import { authGuard } from './core/auth/auth.guard';
import { guestGuard } from './core/auth/guest.guard';

const APP_NAME = 'Facturación SUNAT';

// The health screen is not at /health because that path is proxied to the API
export const routes: Routes = [
  {
    path: 'login',
    title: `Acceso · ${APP_NAME}`,
    canActivate: [guestGuard],
    loadComponent: () => import('./features/login/login.page').then((m) => m.LoginPage),
  },
  {
    path: '',
    canActivate: [authGuard],
    canActivateChild: [authGuard],
    loadComponent: () => import('./core/layout/shell.component').then((m) => m.ShellComponent),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      {
        path: 'dashboard',
        title: `Panel · ${APP_NAME}`,
        loadComponent: () =>
          import('./features/dashboard/dashboard.page').then((m) => m.DashboardPage),
      },
      {
        path: 'tenants',
        title: `Empresas · ${APP_NAME}`,
        loadComponent: () => import('./features/tenants/tenants.page').then((m) => m.TenantsPage),
      },
      {
        path: 'documents',
        title: `Comprobantes · ${APP_NAME}`,
        loadComponent: () =>
          import('./features/documents/documents.page').then((m) => m.DocumentsPage),
      },
      {
        path: 'voids',
        title: `Bajas y resúmenes · ${APP_NAME}`,
        loadComponent: () => import('./features/voids/voids.page').then((m) => m.VoidsPage),
      },
      {
        path: 'webhooks',
        title: `Webhooks · ${APP_NAME}`,
        loadComponent: () =>
          import('./features/webhooks/webhooks.page').then((m) => m.WebhooksPage),
      },
      {
        path: 'service-health',
        title: `Salud · ${APP_NAME}`,
        loadComponent: () => import('./features/health/health.page').then((m) => m.HealthPage),
      },
      {
        path: 'sandbox',
        title: `Emisor de pruebas · ${APP_NAME}`,
        loadComponent: () => import('./features/sandbox/sandbox.page').then((m) => m.SandboxPage),
      },
      {
        path: '**',
        title: `Página no encontrada · ${APP_NAME}`,
        loadComponent: () =>
          import('./features/not-found/not-found.page').then((m) => m.NotFoundPage),
      },
    ],
  },
];
