export interface NavigationItem {
  readonly path: string;
  readonly label: string;
  // Path of a 24 by 24 outline icon, shown alone when the sidebar is collapsed
  readonly icon: string;
  // Hidden unless the API reports the BETA environment of SUNAT
  readonly betaOnly?: boolean;
}

export const NAVIGATION_ITEMS: readonly NavigationItem[] = [
  {
    path: '/dashboard',
    label: 'Inicio',
    icon: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  },
  { path: '/tenants', label: 'Empresas', icon: 'M4 21V3h10v18M14 9h6v12M2 21h20M8 7h2M8 11h2' },
  { path: '/documents', label: 'Comprobantes', icon: 'M6 2h9l4 4v16H6zM14 2v5h5M9 12h7M9 16h7' },
  {
    path: '/voids',
    label: 'Bajas y resúmenes',
    icon: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM6 6l12 12',
  },
  { path: '/webhooks', label: 'Webhooks', icon: 'M5 12h13M13 6l6 6-6 6M5 5v14' },
  { path: '/service-health', label: 'Estado del sistema', icon: 'M2 12h4l3-8 5 16 3-8h5' },
  {
    path: '/sandbox',
    label: 'Emisor de pruebas',
    icon: 'M9 3h6M10 3v6l-5 11h14L14 9V3M7 15h10',
    betaOnly: true,
  },
];
