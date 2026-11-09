import '../global.css';

import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFonts } from 'expo-font';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { PhoneFrame } from '@/components/PhoneFrame';
import { Button, EstadoError } from '@/components/ui';
import { AuthProvider, useAuth } from '@/providers/AuthProvider';
import { ToastProvider } from '@/providers/ToastProvider';
import { colors } from '@/theme/colors';

// Lleva al usuario al grupo de pantallas correcto según sesión y hogar.
function Gate() {
  const { cargando, session, hogares, errorCarga, datosListos, refrescar, cerrarSesion } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (cargando) return;
    const grupo = segments[0];
    const enAuth = grupo === '(auth)';
    const enOnboarding = grupo === '(onboarding)';
    // Restablecer contraseña: verifyOtp abre sesión, pero el usuario debe terminar de
    // guardar la contraseña nueva antes de entrar a la app.
    if (enAuth && (segments as string[])[1] === 'restablecer') return;
    // Si no se pudo cargar, no sabemos si tiene hogar: no redirigir (se muestra el error).
    if (session && errorCarga) return;
    // Con sesión pero sin datos del usuario aún: no decidir (hogares=[] sería falso).
    if (session && !datosListos) return;

    if (!session) {
      if (!enAuth) router.replace('/(auth)/login');
    } else if (hogares.length === 0) {
      if (!enOnboarding) router.replace('/(onboarding)/hogar');
    } else if (enAuth || enOnboarding) {
      router.replace('/(tabs)');
    }
  }, [cargando, session, datosListos, hogares.length, errorCarga, segments, router]);

  if (cargando) {
    return <Cargando />;
  }

  const enRestablecer = segments[0] === '(auth)' && (segments as string[])[1] === 'restablecer';
  if (session && errorCarga && !enRestablecer) {
    return (
      <View className="flex-1 bg-background">
        <EstadoError mensaje={errorCarga} onReintentar={refrescar} />
        <View className="items-center px-6 pb-10">
          <View className="w-full max-w-xs">
            <Button title="Cerrar sesión" variant="ghost" onPress={cerrarSesion} />
          </View>
        </View>
      </View>
    );
  }

  // Con sesión pero sin los datos de este usuario aún: carga, sin redirigir.
  if (session && !datosListos && !enRestablecer) {
    return <Cargando />;
  }

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
      <Stack.Screen name="(auth)" />
      <Stack.Screen name="(onboarding)" />
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="selector-hogar" options={{ presentation: 'modal' }} />
    </Stack>
  );
}

function Cargando() {
  return (
    <View className="flex-1 items-center justify-center bg-background">
      <ActivityIndicator size="large" color={colors.primary} />
    </View>
  );
}

export default function RootLayout() {
  // Precargar la fuente de iconos (Ionicons): sin esto salen cuadros vacíos.
  const [fuentesListas] = useFonts(Ionicons.font);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <PhoneFrame>
        <SafeAreaProvider>
          <ToastProvider>
            <AuthProvider>
              <StatusBar style="dark" />
              {fuentesListas ? <Gate /> : <Cargando />}
            </AuthProvider>
          </ToastProvider>
        </SafeAreaProvider>
      </PhoneFrame>
    </GestureHandlerRootView>
  );
}
