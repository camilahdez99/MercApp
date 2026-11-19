import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { formatearPresentacion } from '@/components/productos/unidades';
import { colors } from '@/theme/colors';
import type { Producto } from '@/types/dominio';

type ProductoConGrupo = Producto & {
  grupos_equivalencia: { nombre: string } | null;
};

export function TarjetaProducto({ producto, onPress }: { producto: ProductoConGrupo; onPress: () => void }) {
  const detalle = [producto.marca, formatearPresentacion(producto.cantidad, producto.unidad)]
    .filter(Boolean)
    .join(' · ');
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      className="flex-row items-center gap-3 rounded-2xl border-2 border-border bg-surface p-4 active:opacity-80"
    >
      <View className="flex-1 gap-0.5">
        <Text className="text-base font-semibold text-ink" numberOfLines={1}>
          {producto.nombre}
        </Text>
        <Text className="font-normal text-sm text-ink-muted" numberOfLines={1}>
          {detalle}
        </Text>
        {producto.grupos_equivalencia ? (
          <Text className="font-normal text-xs text-primary" numberOfLines={1}>
            {producto.grupos_equivalencia.nombre}
          </Text>
        ) : null}
      </View>
      <Ionicons name="chevron-forward" size={20} color={colors.inkMuted} />
    </Pressable>
  );
}
