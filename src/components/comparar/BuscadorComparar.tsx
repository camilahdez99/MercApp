import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

import { EncabezadoHogar } from '@/components/EncabezadoHogar';
import { formatearPresentacion } from '@/components/productos/unidades';
import { AvisoRecarga, Button, EstadoCarga, EstadoError, EstadoVacio, Screen } from '@/components/ui';
import { useBuscarComparador } from '@/hooks/useComparador';
import { colors } from '@/theme/colors';
import { LIMITES } from '@/lib/validacion';

export type Seleccion = { tipo: 'producto' | 'grupo'; id: string; titulo: string };

function Fila({ titulo, detalle, icono, onPress }: { titulo: string; detalle?: string; icono: 'layers-outline' | 'cube-outline'; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      className="flex-row items-center gap-3 rounded-2xl border-2 border-border bg-surface p-4 active:opacity-80"
    >
      <Ionicons name={icono} size={22} color={colors.primary} />
      <View className="flex-1 gap-0.5">
        <Text className="text-base font-semibold text-ink" numberOfLines={1}>
          {titulo}
        </Text>
        {detalle ? (
          <Text className="font-normal text-sm text-ink-muted" numberOfLines={1}>
            {detalle}
          </Text>
        ) : null}
      </View>
      <Ionicons name="chevron-forward" size={20} color={colors.inkMuted} />
    </Pressable>
  );
}

/** Buscador de grupos y productos; al elegir uno se abre su comparador. */
export function BuscadorComparar({ onElegir }: { onElegir: (s: Seleccion) => void }) {
  const router = useRouter();
  const [texto, setTexto] = useState('');
  const [busqueda, setBusqueda] = useState('');

  // Espera a que dejes de escribir para no consultar en cada letra.
  useEffect(() => {
    const t = setTimeout(() => setBusqueda(texto), 300);
    return () => clearTimeout(t);
  }, [texto]);

  const { grupos, productos, cargando, error, refrescar } = useBuscarComparador(busqueda);
  const buscando = busqueda.trim().length > 0;
  const sinResultados = grupos.length === 0 && productos.length === 0;

  let contenido: React.ReactNode;
  if (cargando) {
    contenido = <EstadoCarga />;
  } else if (error && sinResultados) {
    contenido = <EstadoError mensaje={error} onReintentar={refrescar} />;
  } else if (sinResultados) {
    contenido = buscando ? (
      <EstadoVacio emoji="🔎" titulo="No encontramos nada" descripcion="Prueba con otro nombre o revisa cómo lo escribiste." />
    ) : (
      <EstadoVacio
        emoji="🔍"
        titulo="Aún no hay nada que comparar"
        descripcion="Agrega productos y registra sus precios para ver dónde está más barato cada uno."
      />
    );
  } else {
    contenido = (
      <ScrollView contentContainerClassName="gap-3 pb-8" keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        {error ? <AvisoRecarga mensaje={error} onReintentar={refrescar} /> : null}
        {grupos.length > 0 ? <Text className="text-sm font-semibold text-ink-muted">Grupos</Text> : null}
        {grupos.map((g) => (
          <Fila
            key={g.id}
            icono="layers-outline"
            titulo={g.nombre}
            detalle="Compara todas las marcas y presentaciones"
            onPress={() => onElegir({ tipo: 'grupo', id: g.id, titulo: g.nombre })}
          />
        ))}
        {productos.length > 0 ? <Text className="mt-1 text-sm font-semibold text-ink-muted">Productos</Text> : null}
        {productos.map((p) => (
          <Fila
            key={p.id}
            icono="cube-outline"
            titulo={p.nombre}
            detalle={[p.marca, formatearPresentacion(p.cantidad, p.unidad)].filter(Boolean).join(' · ')}
            onPress={() => onElegir({ tipo: 'producto', id: p.id, titulo: p.nombre })}
          />
        ))}
      </ScrollView>
    );
  }

  return (
    <Screen>
      <EncabezadoHogar titulo="Comparar" />
      <View className="mb-4 gap-3">
        <TextInput
          value={texto}
          onChangeText={setTexto}
          placeholder="Buscar un producto o grupo"
          placeholderTextColor={colors.inkMuted}
          returnKeyType="search"
          autoCorrect={false}
          maxLength={LIMITES.nombreProducto}
          className="font-normal h-12 rounded-2xl border-2 border-border bg-surface px-4 text-base text-ink"
        />
        <Button title="Ver mis productos" variant="secondary" onPress={() => router.push('/productos')} />
      </View>
      {contenido}
    </Screen>
  );
}
