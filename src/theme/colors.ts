// Mismos tokens que tailwind.config.js, para usarlos donde NativeWind no llega
// (p. ej. opciones de la tab bar de Expo Router, StatusBar).
export const colors = {
  primary: '#1E8E4F',
  primaryDark: '#0F5C30',
  primaryTint: '#E6F4EC',
  accent: '#E8872E',
  ink: '#1A1A1A',
  inkMuted: '#6B7280',
  surface: '#FFFFFF',
  background: '#F7F8F7',
  border: '#E5E7EB',
  error: '#D64545',
  marca: {
    pizarra: '#2F3E46',
    placeholder: '#6B767C',
    sombraBoton: '#5E9C7F',
  },
} as const;
