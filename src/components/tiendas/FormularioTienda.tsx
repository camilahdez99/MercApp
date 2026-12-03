import { useState } from 'react';
import { Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { TIPOS_TIENDA } from '@/components/tiendas/tipos';
import { Button, Field } from '@/components/ui';
import type { Resultado } from '@/lib/errores';
import { LIMITES, validarTexto } from '@/lib/validacion';
import { colors } from '@/theme/colors';
import type { DatosTienda, Tienda } from '@/types/dominio';

type Props = {
  inicial?: Tienda;
  textoBoton: string;
  /** Si devuelve error, el formulario conserva lo escrito (TRD §7). */
  onGuardar: (datos: DatosTienda) => Promise<Resultado<unknown>>;
};

function Interruptor({
  titulo,
  descripcion,
  valor,
  onChange,
}: {
  titulo: string;
  descripcion: string;
  valor: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <View className="flex-row items-center gap-3 rounded-2xl border-2 border-border bg-surface p-3">
      <View className="flex-1">
        <Text className="text-sm font-medium text-ink">{titulo}</Text>
        <Text className="font-normal text-xs text-ink-muted">{descripcion}</Text>
      </View>
      <Switch
        value={valor}
        onValueChange={onChange}
        accessibilityLabel={titulo}
        trackColor={{ false: colors.border, true: colors.primary }}
        thumbColor={colors.surface}
      />
    </View>
  );
}

export function FormularioTienda({ inicial, textoBoton, onGuardar }: Props) {
  const [nombre, setNombre] = useState(inicial?.nombre ?? '');
  const [tipo, setTipo] = useState<string>(inicial?.tipo ?? 'supermercado');
  const [direccion, setDireccion] = useState(inicial?.direccion ?? '');
  const [favorita, setFavorita] = useState(inicial?.favorita ?? false);
  const [activa, setActiva] = useState(inicial?.activa ?? true);
  const [errorNombre, setErrorNombre] = useState<string | null>(null);
  const [errorDireccion, setErrorDireccion] = useState<string | null>(null);
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  async function guardar() {
    const limpio = nombre.trim();
    const errNombre = validarTexto(limpio, { campo: 'el nombre de la tienda', max: LIMITES.nombreTienda, obligatorio: true });
    const errDir = validarTexto(direccion, { campo: 'la dirección', max: LIMITES.direccion });
    if (errNombre || errDir) {
      setErrorNombre(errNombre);
      setErrorDireccion(errDir);
      return;
    }
    setErrorNombre(null);
    setErrorDireccion(null);
    setErrorGeneral(null);
    setGuardando(true);
    const r = await onGuardar({
      nombre: limpio,
      tipo,
      direccion: direccion.trim() || null,
      favorita,
      activa,
    });
    setGuardando(false);
    if (!r.ok) setErrorGeneral(r.error);
  }

  return (
    <ScrollView className="flex-1" contentContainerClassName="gap-4 pb-8" keyboardShouldPersistTaps="handled">
      <Field
        label="Nombre"
        placeholder="Ej: Éxito del centro"
        value={nombre}
        onChangeText={(t) => {
          setNombre(t);
          if (errorNombre) setErrorNombre(null);
        }}
        error={errorNombre}
        maxLength={LIMITES.nombreTienda}
        autoCapitalize="words"
      />

      <View className="gap-1.5">
        <Text className="text-sm font-medium text-ink">Tipo de tienda</Text>
        <View className="flex-row flex-wrap gap-2">
          {TIPOS_TIENDA.map((t) => {
            const elegido = t.valor === tipo;
            return (
              <Pressable
                key={t.valor}
                onPress={() => setTipo(t.valor)}
                accessibilityRole="radio"
                accessibilityState={{ selected: elegido }}
                className={`flex-row items-center gap-1.5 rounded-full border-2 px-3 py-2 active:opacity-80 ${
                  elegido ? 'border-marca-menta bg-primary-tint' : 'border-border bg-surface'
                }`}
              >
                <Ionicons name={t.icono} size={16} color={elegido ? colors.primaryDark : colors.inkMuted} />
                <Text className={`text-sm ${elegido ? 'font-semibold text-primary-dark' : 'text-ink'}`}>
                  {t.etiqueta}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <Field
        label="Dirección (opcional)"
        placeholder="Ej: Cra 15 # 80-20, Chapinero"
        value={direccion}
        onChangeText={setDireccion}
        error={errorDireccion}
        maxLength={LIMITES.direccion}
      />

      <Interruptor
        titulo="Tienda favorita"
        descripcion="Aparece de primera en tu lista."
        valor={favorita}
        onChange={setFavorita}
      />
      <Interruptor
        titulo="Tienda activa"
        descripcion="Si la desactivas, no entra en comparaciones ni en listas."
        valor={activa}
        onChange={setActiva}
      />

      {errorGeneral ? (
        <Text className="font-normal text-center text-sm text-error" accessibilityRole="alert">
          {errorGeneral}
        </Text>
      ) : null}
      <Button title={textoBoton} onPress={guardar} loading={guardando} />
    </ScrollView>
  );
}
