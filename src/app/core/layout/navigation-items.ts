export interface NavigationItem {
  readonly path: string;
  readonly label: string;
}

export const NAVIGATION_ITEMS: readonly NavigationItem[] = [
  { path: '/dashboard', label: 'Panel' },
  { path: '/tenants', label: 'Empresas' },
  { path: '/documents', label: 'Comprobantes' },
  { path: '/voids', label: 'Bajas' },
  { path: '/webhooks', label: 'Webhooks' },
  { path: '/service-health', label: 'Salud' },
  { path: '/sandbox', label: 'Pruebas' },
];
