import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';

import { Button, Field, Subtitulo, Titulo } from '@/components/ui';
import { DIGITOS_CODIGO } from '@/lib/codigo';
import { mensajeError } from '@/lib/errores';
import { supabase } from '@/lib/supabase';
import { useToast } from '@/providers/ToastProvider';

export default function Restablecer() {
  const { email } = useLocalSearchParams<{ email?: string }>();
  const router = useRouter();
  const toast = useToast();
  const [codigo, setCodigo] = useState('');
  const [password, setPassword] = useState('');
  const [confirmacion, setConfirmacion] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);
  const [reenviando, setReenviando] = useState(false);
  // Si el código ya se validó (hay sesión) y falló solo el guardado, no se vuelve a pedir.
  const [verificado, setVerificado] = useState(false);

  const correo = (email ?? '').trim();

  async function guardar() {
    setError(null);
    if (!correo) {
      setError('No encontramos el correo. Vuelve a pedir el código.');
      return;
    }
    if (!verificado && codigo.trim().length !== DIGITOS_CODIGO) {
      setError(`El código tiene ${DIGITOS_CODIGO} dígitos.`);
      return;
    }
    if (password.length < 6) {
      setError('La contraseña debe tener al menos 6 caracteres.');
      return;
    }
    if (password !== confirmacion) {
      setError('Las contraseñas no coinciden.');
      return;
    }
    setCargando(true);
    if (!verificado) {
      const { error: errorOtp } = await supabase.auth.verifyOtp({
        email: correo,
        token: codigo.trim(),
        type: 'recovery',
      });
      if (errorOtp) {
        setCargando(false);
        const msg = /expired|invalid/i.test(errorOtp.message)
          ? 'Código incorrecto o vencido. Pide uno nuevo.'
          : mensajeError(errorOtp);
        setError(msg);
        toast.error(msg);
        return;
      }
      setVerificado(true);
    }
    const { error: errorPass } = await supabase.auth.updateUser({ password });
    setCargando(false);
    if (errorPass) {
      const msg = mensajeError(errorPass);
      setError(msg);
      toast.error(msg);
      return;
    }
    toast.success('¡Listo! Tu contraseña quedó actualizada.');
    // La sesión ya está abierta; el <Gate> decide si va a la app o a crear hogar.
    router.replace('/(tabs)');
  }

  async function reenviar() {
    if (!correo) return;
    setError(null);
    setReenviando(true);
    const { error: errorEnvio } = await supabase.auth.resetPasswordForEmail(correo);
    setReenviando(false);
    if (errorEnvio) {
      toast.error(
        /rate/i.test(errorEnvio.message)
          ? 'Espera un momento antes de pedir otro código.'
          : mensajeError(errorEnvio)
      );
      return;
    }
    toast.success('Te enviamos un código nuevo a tu correo.');
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      className="flex-1 bg-background"
    >
      <ScrollView
        contentContainerClassName="flex-grow justify-center px-6 py-6"
        keyboardShouldPersistTaps="handled"
      >
        <View className="mb-6 gap-1">
          <Titulo>Crea tu nueva contraseña</Titulo>
          <Subtitulo>
            Te enviamos un código de {DIGITOS_CODIGO} dígitos{correo ? ` a ${correo}` : ''}. Escríbelo y elige tu
            contraseña nueva.
          </Subtitulo>
        </View>

        <View className="gap-4">
          <Field
            label="Código"
            value={codigo}
            onChangeText={(t) => setCodigo(t.replace(/[^0-9]/g, ''))}
            keyboardType="number-pad"
            maxLength={DIGITOS_CODIGO}
            placeholder={'0'.repeat(DIGITOS_CODIGO)}
            editable={!verificado}
            autoFocus
          />
          <Field
            label="Contraseña nueva"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            placeholder="Mínimo 6 caracteres"
          />
          <Field
            label="Repite la contraseña"
            value={confirmacion}
            onChangeText={setConfirmacion}
            secureTextEntry
            placeholder="Escríbela otra vez"
            error={error}
          />
          <Button title="Guardar contraseña" onPress={guardar} loading={cargando} />
          {!verificado && (
            <Button
              title="Reenviar código"
              variant="ghost"
              onPress={reenviar}
              loading={reenviando}
            />
          )}
        </View>

        <View className="mt-10 items-center">
          <Text onPress={() => router.replace('/(auth)/login')} className="text-sm font-semibold text-primary">
            Volver a entrar
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
