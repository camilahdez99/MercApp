import { type ComponentRef, useRef, useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Link, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BotonMarca, CampoMarca } from '@/components/marca/controles';
import { BurbujaMerqui, Merqui } from '@/components/marca/Merqui';
import { mensajeError } from '@/lib/errores';
import { LIMITES, validarContrasenaLogin, validarCorreo } from '@/lib/validacion';
import { supabase } from '@/lib/supabase';
import { useToast } from '@/providers/ToastProvider';
import { colors } from '@/theme/colors';

export default function Login() {
  const router = useRouter();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const claveRef = useRef<ComponentRef<typeof TextInput>>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);
  const [claveEnfocada, setClaveEnfocada] = useState(false);
  const [verClave, setVerClave] = useState(false);

  async function entrar() {
    if (cargando) return;
    Keyboard.dismiss();
    setError(null);
    const msgForm = validarCorreo(email) ?? validarContrasenaLogin(password);
    if (msgForm) {
      setError(msgForm);
      toast.error(msgForm);
      return;
    }
    setCargando(true);
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    setCargando(false);

    if (!error) {
      toast.success('¡Bienvenido de vuelta! 👋');
      return; // el <Gate> redirige
    }

    // Correo sin confirmar → mandamos a escribir el código
    if (/not confirmed|not been confirmed/i.test(error.message)) {
      toast.error('Tu correo no está confirmado. Escribe el código que te enviamos.');
      router.push({ pathname: '/(auth)/confirmar', params: { email: email.trim() } });
      return;
    }

    const msg = /invalid login/i.test(error.message)
      ? 'Correo o contraseña incorrectos.'
      : mensajeError(error);
    setError(msg);
    toast.error(msg);
  }

  function alternarClave() {
    setVerClave((v) => !v);
    claveRef.current?.focus();
  }

  const ojosTapados = claveEnfocada && !verClave;
  const burbuja = cargando
    ? '¡A ahorrar se dijo!'
    : ojosTapados
      ? 'Tranqui, no estoy mirando'
      : claveEnfocada
        ? 'Ups, ahora sí la veo'
        : '¡Hola! Soy Merqui';

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      className="flex-1 bg-marca-crema"
    >
      <ScrollView
        contentContainerStyle={{ flexGrow: 1 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View
          className="items-center gap-1.5 rounded-b-[44px] bg-marca-hero px-6 pb-7"
          style={{ paddingTop: Math.max(48, insets.top + 16) }}
        >
          <BurbujaMerqui texto={burbuja} />

          <Merqui ojosTapados={ojosTapados} />

          <Text className="mt-1 font-nunito-extrabold text-[32px] tracking-[-0.5px] text-marca-bosque">
            MercApp
          </Text>
          <Text className="mt-1 max-w-[290px] text-center font-nunito-semibold text-[17px] leading-[28px] text-marca-musgo">
            Compara precios y{' '}
            <Text className="font-caveat text-[28px] text-marca-bosque">ahorra</Text> en tu mercado cada
            semana
          </Text>
        </View>

        <View className="gap-4 px-6 pt-7">
          <CampoMarca
            label="Correo"
            icono="mail-outline"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            autoComplete="email"
            placeholder="tucorreo@ejemplo.com"
            maxLength={LIMITES.correo}
            returnKeyType="next"
            onSubmitEditing={() => claveRef.current?.focus()}
          />
          <CampoMarca
            ref={claveRef}
            label="Contraseña"
            icono="lock-closed-outline"
            value={password}
            onChangeText={setPassword}
            secureTextEntry={!verClave}
            autoCapitalize="none"
            autoComplete="current-password"
            placeholder="Tu contraseña"
            maxLength={LIMITES.contrasenaBytesMax}
            returnKeyType="go"
            onSubmitEditing={entrar}
            onFocus={() => setClaveEnfocada(true)}
            onBlur={() => setClaveEnfocada(false)}
            error={error}
            accion={
              <Pressable
                onPress={alternarClave}
                accessibilityRole="button"
                accessibilityLabel={verClave ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                className="h-11 w-11 items-center justify-center rounded-xl active:opacity-60"
              >
                <Ionicons
                  name={verClave ? 'eye-off-outline' : 'eye-outline'}
                  size={22}
                  color={colors.marca.pizarra}
                />
              </Pressable>
            }
          />

          <Link href="/(auth)/recuperar" className="-mt-1 self-end">
            <Text className="font-nunito-bold text-sm text-marca-enlace">¿Olvidaste tu contraseña?</Text>
          </Link>

          <BotonMarca title="Entrar" tituloCargando="Entrando…" onPress={entrar} cargando={cargando} />
        </View>

        <View
          className="mt-auto flex-row justify-center gap-1 pt-8"
          style={{ paddingBottom: 32 + insets.bottom }}
        >
          <Text className="font-nunito text-[15px] text-marca-gris">¿No tienes cuenta?</Text>
          <Link href="/(auth)/registro">
            <Text className="font-nunito-extrabold text-[15px] text-marca-enlace">Regístrate gratis</Text>
          </Link>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
