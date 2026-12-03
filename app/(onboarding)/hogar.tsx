import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { PantallaMerqui } from '@/components/marca/PantallaMerqui';
import { Button, Field } from '@/components/ui';
import { mensajeError } from '@/lib/errores';
import { LIMITES, normalizarCodigoInvitacion, validarCodigoInvitacion, validarTexto } from '@/lib/validacion';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/providers/AuthProvider';
import { useToast } from '@/providers/ToastProvider';

type Modo = 'elegir' | 'crear' | 'unirse';

export default function Onboarding() {
  const { perfil, refrescar, cerrarSesion } = useAuth();
  const toast = useToast();
  const [modo, setModo] = useState<Modo>('elegir');
  const [valor, setValor] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  async function crearHogar() {
    setError(null);
    const errNombre = validarTexto(valor, { campo: 'el nombre del hogar', max: LIMITES.nombreHogar, obligatorio: true });
    if (errNombre) {
      setError(errNombre);
      toast.error(errNombre);
      return;
    }
    setCargando(true);
    const { error } = await supabase.rpc('crear_hogar', { p_nombre: valor.trim() });
    setCargando(false);
    if (error) {
      const msg = mensajeError(error);
      setError(msg);
      toast.error(msg);
      return;
    }
    toast.success(`¡Hogar "${valor.trim()}" creado! 🏠`);
    await refrescar(); // el <Gate> ve el hogar nuevo y entra a las tabs
  }

  async function unirse() {
    setError(null);
    const errCodigo = validarCodigoInvitacion(valor);
    if (errCodigo) {
      setError(errCodigo);
      toast.error(errCodigo);
      return;
    }
    setCargando(true);
    const { error } = await supabase.rpc('unirse_hogar', { p_codigo: normalizarCodigoInvitacion(valor) });
    setCargando(false);
    if (error) {
      const msg = mensajeError(error);
      setError(msg);
      toast.error(msg);
      return;
    }
    toast.success('¡Te uniste al hogar! 🎉');
    await refrescar();
  }

  return (
    <PantallaMerqui
      burbuja="Armemos tu hogar"
      titulo={`Hola${perfil?.nombre ? `, ${perfil.nombre}` : ''} 👋`}
      subtitulo="Un hogar reúne tus tiendas, precios y listas. Crea el tuyo o únete al de tu familia."
    >
      <View className="flex-1 px-6 pt-7">
        {modo === 'elegir' && (
          <View className="gap-3">
            <Button title="Crear un hogar nuevo" onPress={() => { setModo('crear'); setValor(''); setError(null); }} />
            <Button
              title="Unirme con un código"
              variant="secondary"
              onPress={() => { setModo('unirse'); setValor(''); setError(null); }}
            />
          </View>
        )}

        {modo === 'crear' && (
          <View className="gap-4">
            <Field
              label="Nombre del hogar"
              value={valor}
              onChangeText={setValor}
              placeholder="Casa de los Hernández"
              maxLength={LIMITES.nombreHogar}
              error={error}
              autoFocus
            />
            <Button title="Crear hogar" onPress={crearHogar} loading={cargando} />
            <VolverElegir onPress={() => setModo('elegir')} />
          </View>
        )}

        {modo === 'unirse' && (
          <View className="gap-4">
            <Field
              label="Código de invitación"
              value={valor}
              onChangeText={(t) => setValor(t.toUpperCase())}
              placeholder="A1B2C3"
              autoCapitalize="characters"
              maxLength={LIMITES.codigoInvitacion}
              error={error}
              autoFocus
            />
            <Button title="Unirme" onPress={unirse} loading={cargando} />
            <VolverElegir onPress={() => setModo('elegir')} />
          </View>
        )}

        <Pressable onPress={cerrarSesion} className="mt-10 self-center">
          <Text className="text-sm font-medium text-ink-muted">Cerrar sesión</Text>
        </Pressable>
      </View>
    </PantallaMerqui>
  );
}

function VolverElegir({ onPress }: { onPress: () => void }) {
  return (
    <Pressable onPress={onPress} className="self-center">
      <Text className="text-sm font-medium text-primary">Volver</Text>
    </Pressable>
  );
}
