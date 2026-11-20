import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

import { Merqui } from '@/components/marca/Merqui';
import { useNotificaciones } from '@/hooks/useNotificaciones';
import { etiquetaCampana, textoContador } from '@/lib/notificaciones';
import { rutas } from '@/lib/rutas';
import { colors } from '@/theme/colors';
import { useAuth } from '@/providers/AuthProvider';

// Encabezado global: nombre del hogar activo con chevron → selector de hogar,
// y la campana de alertas con el contador de no leídas.
export function EncabezadoHogar({ titulo }: { titulo: string }) {
  const { hogarActivo } = useAuth();
  const router = useRouter();
  const { noLeidas } = useNotificaciones();
  const globo = textoContador(noLeidas);

  return (
    <View className="mb-4 mt-2 flex-row items-center justify-between">
      <View>
        <Text className="text-[24px] font-extrabold text-primary-dark">{titulo}</Text>
        <Pressable
          onPress={() => router.push('/selector-hogar')}
          className="mt-0.5 flex-row items-center gap-1 active:opacity-70"
        >
          <Ionicons name="home" size={13} color={colors.inkMuted} />
          <Text className="font-normal text-sm text-ink-muted">{hogarActivo?.nombre ?? 'Sin hogar'}</Text>
          <Ionicons name="chevron-down" size={14} color={colors.inkMuted} />
        </Pressable>
      </View>
      <View className="flex-row items-center gap-2">
        <Pressable
          onPress={() => router.push(rutas.notificaciones)}
          accessibilityRole="button"
          accessibilityLabel={etiquetaCampana(noLeidas)}
          hitSlop={8}
          className="h-11 w-11 items-center justify-center rounded-full bg-surface active:opacity-70"
        >
          <Ionicons
            name={noLeidas > 0 ? 'notifications' : 'notifications-outline'}
            size={24}
            color={colors.primaryDark}
          />
          {globo ? (
            <View
              className="absolute -right-0.5 -top-0.5 h-[20px] min-w-[20px] items-center justify-center rounded-full px-1"
              style={{ backgroundColor: colors.accent }}
            >
              <Text className="text-[11px] font-extrabold leading-[14px] text-white">{globo}</Text>
            </View>
          ) : null}
        </Pressable>
        <Merqui tamano={52} />
      </View>
    </View>
  );
}
