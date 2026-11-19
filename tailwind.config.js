/** @type {import('tailwindcss').Config} */
const plugin = require('tailwindcss/plugin');

// Tokens de color del rediseño con Merqui.
module.exports = {
  content: ['./app/**/*.{js,jsx,ts,tsx}', './src/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  // En web NativeWind exige modo oscuro por clase (no 'media').
  darkMode: 'class',
  // En React Native cada peso es una familia distinta: las clases font-* de peso se
  // redefinen abajo para que usen la familia de Nunito (cargadas en app/_layout.tsx).
  corePlugins: { fontWeight: false },
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#2E7D5B', // texto de acción, enlaces, ahorro
          dark: '#1F3A2E', // títulos
          tint: '#D6EFE2', // fondos suaves, tarjetas destacadas
        },
        accent: '#E8872E', // promociones, alertas
        ink: {
          DEFAULT: '#2F3E46', // texto principal
          muted: '#5C676C', // texto secundario, metadatos
        },
        surface: '#FFFFFF',
        background: '#FFF8F0',
        border: '#E6E1DA',
        error: '#D64545',
        marca: {
          crema: '#FFF8F0', // fondo de pantalla
          hero: '#D6EFE2', // fondo del encabezado
          menta: '#7BC8A4', // botón principal, foco, selección
          bosque: '#1F3A2E', // títulos y texto sobre menta
          musgo: '#2F4A3D', // subtítulo del encabezado
          pizarra: '#2F3E46', // texto principal
          gris: '#4A565C', // texto secundario
          arena: '#E6E1DA', // bordes
          enlace: '#2E7D5B',
        },
      },
      fontFamily: {
        nunito: ['Nunito_400Regular'],
        'nunito-semibold': ['Nunito_600SemiBold'],
        'nunito-bold': ['Nunito_700Bold'],
        'nunito-extrabold': ['Nunito_800ExtraBold'],
        caveat: ['Caveat_700Bold'],
      },
    },
  },
  plugins: [
    plugin(({ addUtilities }) => {
      addUtilities({
        '.font-normal': { fontFamily: 'Nunito_400Regular' },
        '.font-medium': { fontFamily: 'Nunito_600SemiBold' },
        '.font-semibold': { fontFamily: 'Nunito_600SemiBold' },
        '.font-bold': { fontFamily: 'Nunito_700Bold' },
        '.font-extrabold': { fontFamily: 'Nunito_800ExtraBold' },
      });
    }),
  ],
};
