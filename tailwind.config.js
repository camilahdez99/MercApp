/** @type {import('tailwindcss').Config} */
// Tokens de color del Design Brief (docs/DESIGN_BRIEF.md §2).
module.exports = {
  content: ['./app/**/*.{js,jsx,ts,tsx}', './src/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  // En web NativeWind exige modo oscuro por clase (no 'media').
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#1E8E4F', // acciones principales, ahorro, éxito
          dark: '#0F5C30', // títulos de marca, texto sobre fondo claro
          tint: '#E6F4EC', // fondos suaves, tarjetas destacadas
        },
        accent: '#E8872E', // promociones, alertas
        ink: {
          DEFAULT: '#1A1A1A', // texto principal
          muted: '#6B7280', // texto secundario, metadatos
        },
        surface: '#FFFFFF',
        background: '#F7F8F7',
        border: '#E5E7EB',
        error: '#D64545',
        // Rediseño con Merqui: se usa por pantalla a medida que se migra cada una.
        marca: {
          crema: '#FFF8F0', // fondo de pantalla
          hero: '#D6EFE2', // fondo del encabezado
          menta: '#7BC8A4', // botón principal, foco
          bosque: '#1F3A2E', // títulos y texto del botón
          musgo: '#2F4A3D', // subtítulo del encabezado
          pizarra: '#2F3E46', // texto principal
          gris: '#4A565C', // texto secundario
          arena: '#E6E1DA', // bordes
          enlace: '#2E7D5B',
        },
      },
      fontFamily: {
        // En React Native cada peso es una familia distinta (cargadas en app/_layout.tsx).
        nunito: ['Nunito_400Regular'],
        'nunito-semibold': ['Nunito_600SemiBold'],
        'nunito-bold': ['Nunito_700Bold'],
        'nunito-extrabold': ['Nunito_800ExtraBold'],
        caveat: ['Caveat_700Bold'],
      },
    },
  },
  plugins: [],
};
