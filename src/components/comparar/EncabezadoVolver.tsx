import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { colors } from '@/theme/colors';

/** Encabezado con flecha atrás que vuelve al buscador sin cambiar de ruta. */
export function EncabezadoVolver({ titulo, onVolver }: { titulo: string; onVolver: () => void }) {
  return (
    <View className="mb-4 mt-2 flex-row items-center gap-2">
      <Pressable
        onPress={onVolver}
        accessibilityRole="button"
        accessibilityLabel="Volver al buscador"
        hitSlop={8}
        className="-ml-1 h-10 w-10 items-center justify-center active:opacity-70"
      >
        <Ionicons name="arrow-back" size={24} color={colors.ink} />
      </Pressable>
      <Text className="flex-1 text-[22px] font-bold text-primary-dark" numberOfLines={1}>
        {titulo}
      </Text>
    </View>
  );
}
