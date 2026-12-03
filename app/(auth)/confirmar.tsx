import { useState } from 'react';
import { Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';

import { PantallaMerqui } from '@/components/marca/PantallaMerqui';
import { Button, Field } from '@/components/ui';
import { DIGITOS_CODIGO } from '@/lib/codigo';
import { mensajeError } from '@/lib/errores';
import { validarCodigoOtp } from '@/lib/validacion';
import { supabase } from '@/lib/supabase';
import { useToast } from '@/providers/ToastProvider';

export default function Confirmar() {
  const { email } = useLocalSearchParams<{ email?: string }>();
  const router = useRouter();
  const toast = useToast();
  const [codigo, setCodigo] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);
  const [reenviando, setReenviando] = useState(false);

  const correo = (email ?? '').trim();

  async function confirmar() {
    setError(null);
    if (!correo) {
      setError('No encontramos el correo. Vuelve a registrarte.');
      return;
    }
    const errCodigo = validarCodigoOtp(codigo);
    if (errCodigo) {
      setError(errCodigo);
      return;
    }
    setCargando(true);
    const { error } = await supabase.auth.verifyOtp({
      email: correo,
      token: codigo.trim(),
      type: 'signup',
    });
    setCargando(false);
    if (error) {
      const msg = /expired|invalid/i.test(error.message)
        ? 'Código incorrecto o vencido. Pide uno nuevo.'
        : mensajeError(error);
      setError(msg);
      toast.error(msg);
      return;
    }
    toast.success('¡Cuenta confirmada! Bienvenido a MercApp 🎉');
    // Al confirmar queda la sesión abierta; el <Gate> lleva a crear hogar.
  }

  async function reenviar() {
    if (!correo) return;
    setError(null);
    setReenviando(true);
    const { error } = await supabase.auth.resend({ type: 'signup', email: correo });
    setReenviando(false);
    if (error) {
      toast.error(
        /rate/i.test(error.message)
          ? 'Espera un momento antes de pedir otro código.'
          : mensajeError(error)
      );
      return;
    }
    toast.success('Te enviamos un código nuevo a tu correo.');
  }

  return (
    <PantallaMerqui
      burbuja="Revisa tu correo"
      titulo="Confirma tu correo"
      subtitulo={`Te enviamos un código de ${DIGITOS_CODIGO} dígitos${correo ? ` a ${correo}` : ''}. Escríbelo para activar tu cuenta.`}
    >
      <View className="flex-1 px-6 pt-7">
        <View className="gap-4">
          <Field
            label="Código"
            value={codigo}
            onChangeText={(t) => setCodigo(t.replace(/[^0-9]/g, ''))}
            keyboardType="number-pad"
            maxLength={DIGITOS_CODIGO}
            placeholder={'0'.repeat(DIGITOS_CODIGO)}
            error={error}
            autoFocus
          />
          <Button title="Confirmar" onPress={confirmar} loading={cargando} />
          <Button
            title="Reenviar código"
            variant="ghost"
            onPress={reenviar}
            loading={reenviando}
          />
        </View>

        <View className="mt-10 items-center">
          <Text onPress={() => router.replace('/(auth)/login')} className="text-sm font-semibold text-primary">
            Volver a entrar
          </Text>
        </View>
      </View>
    </PantallaMerqui>
  );
}
