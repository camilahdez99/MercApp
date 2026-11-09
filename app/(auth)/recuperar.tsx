import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Text, View } from 'react-native';
import { Link, useRouter } from 'expo-router';

import { Button, Field, Subtitulo, Titulo } from '@/components/ui';
import { DIGITOS_CODIGO } from '@/lib/codigo';
import { mensajeError } from '@/lib/errores';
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
    if (!email.trim()) {
      setError('Escribe tu correo.');
      toast.error('Escribe tu correo.');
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
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      className="flex-1 bg-background"
    >
      <View className="flex-1 justify-center px-6">
        <View className="mb-6 gap-1">
          <Titulo>Recuperar contraseña</Titulo>
          <Subtitulo>Te enviaremos un código de {DIGITOS_CODIGO} dígitos a tu correo para crear una nueva.</Subtitulo>
        </View>

        <View className="gap-4">
          <Field
            label="Correo"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            autoComplete="email"
            placeholder="tucorreo@ejemplo.com"
            error={error}
          />
          <Button title="Enviar código" onPress={enviar} loading={cargando} />
        </View>

        <Link href="/(auth)/login" className="mt-10 self-center">
          <Text className="text-sm font-semibold text-primary">Volver a entrar</Text>
        </Link>
      </View>
    </KeyboardAvoidingView>
  );
}
