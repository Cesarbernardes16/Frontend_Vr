// Central brand configuration for fonts and asset paths.
// Adjust paths if you move assets; components import from here.

export const BRAND = {
  // Use system stack fonts project-wide per request
  fontFamilyPrimary: 'system-ui, Avenir, Helvetica, Arial, sans-serif',
  fontFamilySecondary: 'system-ui, Avenir, Helvetica, Arial, sans-serif',
  // Public assets expected under /images and /fonts in the Vite public dir.
  logos: {
    ambevBlue: '/images/logo-ambev-azul-telalogin.png',
    ambevWhite: '/images/logo-ambev-branca-dashboard.png',
  },
};

export type BrandConfig = typeof BRAND;