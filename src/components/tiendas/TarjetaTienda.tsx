import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { etiquetaTipo, iniciales } from '@/components/tiendas/tipos';
import { colors } from '@/theme/colors';
import type { Tienda } from '@/types/dominio';

export function Chip({ texto, tono }: { texto: string; tono: 'verde' | 'gris' }) {
  return (
    <View className={`rounded-full px-2 py-0.5 ${tono === 'verde' ? 'bg-primary-tint' : 'bg-border'}`}>
      <Text className={`text-xs font-medium ${tono === 'verde' ? 'text-primary-dark' : 'text-ink-muted'}`}>
        {texto}
      </Text>
    </View>
  );
}

export function Iniciales({ nombre, activa }: { nombre: string; activa: boolean }) {
  return (
    <View
      className={`h-12 w-12 items-center justify-center rounded-2xl ${activa ? 'bg-primary-tint' : 'bg-border'}`}
    >
      <Text className={`text-base font-bold ${activa ? 'text-primary-dark' : 'text-ink-muted'}`}>
        {iniciales(nombre)}
      </Text>
    </View>
  );
}

export function TarjetaTienda({ tienda, onPress }: { tienda: Tienda; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Tienda ${tienda.nombre}`}
      className={`flex-row items-center gap-3 rounded-2xl border-2 border-border bg-surface p-3 active:opacity-80 ${
        tienda.activa ? '' : 'opacity-70'
      }`}
    >
      <Iniciales nombre={tienda.nombre} activa={tienda.activa} />
      <View className="flex-1 gap-1">
        <Text className="text-base font-semibold text-ink" numberOfLines={1}>
          {tienda.nombre}
        </Text>
        <Text className="font-normal text-xs text-ink-muted" numberOfLines={1}>
          {tienda.direccion ? `${etiquetaTipo(tienda.tipo)} · ${tienda.direccion}` : etiquetaTipo(tienda.tipo)}
        </Text>
        {tienda.favorita || !tienda.activa ? (
          <View className="mt-0.5 flex-row gap-1.5">
            {tienda.favorita ? <Chip texto="Favorita" tono="verde" /> : null}
            {!tienda.activa ? <Chip texto="Desactivada" tono="gris" /> : null}
          </View>
        ) : null}
      </View>
      <Ionicons name="chevron-forward" size={20} color={colors.inkMuted} />
    </Pressable>
  );
}
