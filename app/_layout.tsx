import '../global.css';

import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Caveat_700Bold } from '@expo-google-fonts/caveat/700Bold';
import { Nunito_400Regular } from '@expo-google-fonts/nunito/400Regular';
import { Nunito_600SemiBold } from '@expo-google-fonts/nunito/600SemiBold';
import { Nunito_700Bold } from '@expo-google-fonts/nunito/700Bold';
import { Nunito_800ExtraBold } from '@expo-google-fonts/nunito/800ExtraBold';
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
  const {
    cargando,
    session,
    hogares,
    errorCarga,
    datosListos,
    tutorialPendiente,
    refrescar,
    cerrarSesion,
  } = useAuth();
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
    } else if (tutorialPendiente) {
      if ((grupo as string) !== 'tutorial') router.replace('/tutorial');
    } else if (
      enAuth ||
      enOnboarding ||
      (grupo as string) === 'tutorial' ||
      (segments as string[]).length === 0
    ) {
      // segments vacío = ruta raíz "/" (app/index.tsx), que solo es un spinner de arranque.
      router.replace('/(tabs)');
    }
  }, [cargando, session, datosListos, hogares.length, errorCarga, tutorialPendiente, segments, router]);

  if (cargando) {
    return <Cargando />;
  }

  const enRestablecer = segments[0] === '(auth)' && (segments as string[])[1] === 'restablecer';
  const conError = !!session && !!errorCarga && !enRestablecer;
  const esperandoDatos = !!session && !datosListos && !enRestablecer;

  // El Stack nunca se desmonta: si se quita, al volver la navegación cae en la raíz "/".
  // El error y la espera de datos van encima, tapándolo.
  return (
    <View className="flex-1">
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="(onboarding)" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="tutorial" options={{ animation: 'fade', gestureEnabled: false }} />
        <Stack.Screen name="selector-hogar" options={{ presentation: 'modal' }} />
      </Stack>
      {conError ? (
        <View className="absolute inset-0 bg-background">
          <EstadoError mensaje={errorCarga ?? ''} onReintentar={refrescar} />
          <View className="items-center px-6 pb-10">
            <View className="w-full max-w-xs">
              <Button title="Cerrar sesión" variant="ghost" onPress={cerrarSesion} />
            </View>
          </View>
        </View>
      ) : esperandoDatos ? (
        <View className="absolute inset-0">
          <Cargando />
        </View>
      ) : null}
    </View>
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
  const [fuentesListas] = useFonts({
    ...Ionicons.font,
    Nunito_400Regular,
    Nunito_600SemiBold,
    Nunito_700Bold,
    Nunito_800ExtraBold,
    Caveat_700Bold,
  });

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
