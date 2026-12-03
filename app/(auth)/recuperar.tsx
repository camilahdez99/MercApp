import { useState } from 'react';
import { Text, View } from 'react-native';
import { Link, useRouter } from 'expo-router';

import { PantallaMerqui } from '@/components/marca/PantallaMerqui';
import { Button, Field } from '@/components/ui';
import { DIGITOS_CODIGO } from '@/lib/codigo';
import { mensajeError } from '@/lib/errores';
import { LIMITES, validarCorreo } from '@/lib/validacion';
import { supabase } from '@/lib/supabase';
import { useToast } from '@/providers/ToastProvider';

export default function Recuperar() {
  const toast = useToast();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  async function enviar() {
    setError(null);
    const errCorreo = validarCorreo(email);
    if (errCorreo) {
      setError(errCorreo);
      toast.error(errCorreo);
      return;
    }
    setCargando(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim());
    setCargando(false);
    if (error) {
      const msg = mensajeError(error);
      setError(msg);
      toast.error(msg);
      return;
    }
    toast.success('Si existe una cuenta con ese correo, te enviamos un código.');
    router.push({ pathname: '/(auth)/restablecer', params: { email: email.trim() } });
  }

  return (
    <PantallaMerqui
      burbuja="Tranqui, te ayudo"
      titulo="Recuperar contraseña"
      subtitulo={`Te enviaremos un código de ${DIGITOS_CODIGO} dígitos a tu correo para crear una nueva.`}
    >
      <View className="flex-1 px-6 pt-7">
        <View className="gap-4">
          <Field
            label="Correo"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            autoComplete="email"
            placeholder="tucorreo@ejemplo.com"
            maxLength={LIMITES.correo}
            error={error}
          />
          <Button title="Enviar código" onPress={enviar} loading={cargando} />
        </View>

        <Link href="/(auth)/login" className="mt-10 self-center">
          <Text className="text-sm font-semibold text-primary">Volver a entrar</Text>
        </Link>
      </View>
    </PantallaMerqui>
  );
}
