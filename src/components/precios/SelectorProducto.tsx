import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

import { formatearPresentacion } from '@/components/productos/unidades';
import { Button, Field } from '@/components/ui';
import { useProductos } from '@/hooks/useProductos';
import { colors } from '@/theme/colors';
import type { Producto } from '@/types/dominio';
import { LIMITES } from '@/lib/validacion';

const MAX_RESULTADOS = 8;

type Props = {
  valor: Producto | null;
  onChange: (producto: Producto | null) => void;
  error?: string | null;
};

function detalle(p: Producto): string {
  return [p.marca, formatearPresentacion(p.cantidad, p.unidad)].filter(Boolean).join(' · ');
}

/** Busca un producto del catálogo del hogar y lo deja elegido. */
export function SelectorProducto({ valor, onChange, error }: Props) {
  const router = useRouter();
  const [texto, setTexto] = useState('');
  const [busqueda, setBusqueda] = useState('');

  // Espera a que se deje de escribir para no consultar en cada letra.
  useEffect(() => {
    const t = setTimeout(() => setBusqueda(texto), 300);
    return () => clearTimeout(t);
  }, [texto]);

  const { productos, cargando, error: errorLista, refrescar } = useProductos({ busqueda });

  if (valor) {
    return (
      <View className="gap-2">
        <Text className="text-sm font-medium text-ink">Producto</Text>
        <View className="flex-row items-center gap-3 rounded-2xl border-2 border-marca-menta bg-primary-tint p-4">
          <View className="flex-1 gap-0.5">
            <Text className="text-base font-semibold text-primary-dark" numberOfLines={1}>
              {valor.nombre}
            </Text>
            <Text className="font-normal text-sm text-ink-muted" numberOfLines={1}>
              {detalle(valor)}
            </Text>
          </View>
          <Pressable
            onPress={() => onChange(null)}
            accessibilityRole="button"
            className="px-2 py-2 active:opacity-70"
          >
            <Text className="text-sm font-semibold text-primary">Cambiar</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  const sinCatalogo = !cargando && !errorLista && busqueda.trim() === '' && productos.length === 0;

  return (
    <View className="gap-2">
      <Field
        label="Producto"
        value={texto}
        onChangeText={setTexto}
        placeholder="Busca por nombre. Ej. arroz"
        autoCapitalize="none"
        maxLength={LIMITES.nombreProducto}
        error={error}
      />
      {sinCatalogo ? (
        <View className="gap-2 rounded-2xl border-2 border-border bg-surface p-4">
          <Text className="font-normal text-sm text-ink-muted">
            Aún no tienes productos. Agrega el primero para ponerle precio.
          </Text>
          <Button title="Agregar un producto" variant="secondary" onPress={() => router.push('/productos/nuevo')} />
        </View>
      ) : null}
      {errorLista && productos.length === 0 ? (
        <View className="gap-2">
          <Text className="font-normal text-sm text-error">{errorLista}</Text>
          <Button title="Reintentar" variant="secondary" onPress={refrescar} />
        </View>
      ) : null}
      {cargando ? <Text className="font-normal text-sm text-ink-muted">Buscando...</Text> : null}
      {!cargando && !errorLista && busqueda.trim() !== '' && productos.length === 0 ? (
        <Text className="font-normal text-sm text-ink-muted">No encontramos productos con ese nombre.</Text>
      ) : null}
      {productos.slice(0, MAX_RESULTADOS).map((p) => (
        <Pressable
          key={p.id}
          onPress={() => onChange(p)}
          accessibilityRole="button"
          className="flex-row items-center gap-3 rounded-2xl border-2 border-border bg-surface p-3 active:opacity-80"
        >
          <View className="flex-1 gap-0.5">
            <Text className="text-base font-semibold text-ink" numberOfLines={1}>
              {p.nombre}
            </Text>
            <Text className="font-normal text-sm text-ink-muted" numberOfLines={1}>
              {detalle(p)}
            </Text>
          </View>
          <Ionicons name="add-circle-outline" size={22} color={colors.primary} />
        </Pressable>
      ))}
      {productos.length > MAX_RESULTADOS ? (
        <Text className="font-normal text-xs text-ink-muted">Hay más resultados. Escribe más letras para afinar la búsqueda.</Text>
      ) : null}
    </View>
  );
}
