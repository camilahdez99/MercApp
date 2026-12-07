import { useState } from 'react';
import { Text, View } from 'react-native';
import { Link, Stack, useRouter } from 'expo-router';

import { PantallaMerqui } from '@/components/marca/PantallaMerqui';
import { Button, Field } from '@/components/ui';
import { mensajeError } from '@/lib/errores';
import { LIMITES, validarContrasenaNueva, validarCorreo, validarTexto } from '@/lib/validacion';
import { supabase } from '@/lib/supabase';
import { useToast } from '@/providers/ToastProvider';

export default function Registro() {
  const router = useRouter();
  const toast = useToast();
  const [nombre, setNombre] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  function fallar(msg: string) {
    setError(msg);
    toast.error(msg);
  }

  async function registrar() {
    setError(null);
    const msgForm =
      validarTexto(nombre, { campo: 'tu nombre', max: LIMITES.nombrePersona, obligatorio: true }) ??
      validarCorreo(email) ??
      validarContrasenaNueva(password);
    if (msgForm) return fallar(msgForm);

    setCargando(true);
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      // fn_nuevo_usuario() usa raw_user_meta_data->>'nombre' para el perfil.
      options: { data: { nombre: nombre.trim() } },
    });
    setCargando(false);

    if (error) {
      return fallar(
        /already registered|already been/i.test(error.message)
          ? 'Ese correo ya tiene una cuenta. Inicia sesión.'
          : mensajeError(error)
      );
    }

    // Correo ya registrado: Supabase responde 200 sin enviar nada e identities viene vacío.
    if (data.user?.identities?.length === 0) {
      return fallar('Ese correo ya tiene una cuenta. Inicia sesión.');
    }

    // Con confirmación por código: no hay sesión → pedimos el código.
    if (!data.session) {
      toast.success('Te enviamos un código a tu correo.');
      router.replace({ pathname: '/(auth)/confirmar', params: { email: email.trim() } });
      return;
    }
    // Si hay sesión (confirmación desactivada), el <Gate> redirige a onboarding.
    toast.success('¡Cuenta creada! Bienvenido 🎉');
  }

  return (
    <PantallaMerqui
      burbuja="¡Qué bueno verte!"
      titulo="Crea tu cuenta"
      subtitulo={
        <>
          Empieza a <Text className="font-caveat text-[24px] text-marca-bosque">comparar</Text> precios en tu
          barrio
        </>
      }
    >
      <Stack.Screen options={{ headerShown: false }} />
      <View className="flex-1 px-6 pt-7">
        <View className="gap-4">
          <Field
            label="Nombre"
            value={nombre}
            onChangeText={setNombre}
            placeholder="Tu nombre"
            maxLength={LIMITES.nombrePersona}
          />
          <Field
            label="Correo"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            autoComplete="email"
            placeholder="tucorreo@ejemplo.com"
            maxLength={LIMITES.correo}
          />
          <Field
            label="Contraseña"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            placeholder="De 8 a 20 caracteres"
            maxLength={LIMITES.contrasenaMax}
            error={error}
          />
          <Text className="font-normal -mt-2 text-xs text-ink-muted">De 8 a 20 caracteres, con letras y números.</Text>
          <Button title="Crear cuenta" onPress={registrar} loading={cargando} />
        </View>

        <View className="mt-10 flex-row justify-center gap-1">
          <Text className="font-normal text-sm text-ink-muted">¿Ya tienes cuenta?</Text>
          <Link href="/(auth)/login">
            <Text className="text-sm font-semibold text-primary">Entra</Text>
          </Link>
        </View>
      </View>
    </PantallaMerqui>
  );
}
