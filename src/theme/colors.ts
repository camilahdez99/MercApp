// Mismos tokens que tailwind.config.js, para usarlos donde NativeWind no llega
// (p. ej. opciones de la tab bar de Expo Router, StatusBar).
export const colors = {
  primary: '#2E7D5B',
  primaryDark: '#1F3A2E',
  primaryTint: '#D6EFE2',
  accent: '#E8872E',
  ink: '#2F3E46',
  inkMuted: '#5C676C',
  surface: '#FFFFFF',
  background: '#FFF8F0',
  border: '#E6E1DA',
  error: '#D64545',
  marca: {
    menta: '#7BC8A4',
    bosque: '#1F3A2E',
    pizarra: '#2F3E46',
    placeholder: '#6B767C',
    sombraBoton: '#5E9C7F',
  },
} as const;
