import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { fechaRelativa, metaDeTipo } from '@/lib/notificaciones';
import type { Notificacion } from '@/hooks/useNotificaciones';

/** Una notificación en la bandeja: ícono por tipo, mensaje y fecha; las no leídas se resaltan. */
export function FilaNotificacion({ item, onPress }: { item: Notificacion; onPress: () => void }) {
  const meta = metaDeTipo(item.tipo);
  const fecha = fechaRelativa(item.fecha);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${meta.titulo}. ${item.mensaje}. ${fecha}${item.leida ? '' : '. Sin leer'}`}
      className={`flex-row items-start gap-3 rounded-2xl border-2 px-3.5 py-3 active:opacity-80 ${
        item.leida ? 'border-border bg-surface' : 'border-primary-tint bg-primary-tint'
      }`}
    >
      <View
        className="h-10 w-10 items-center justify-center rounded-full"
        style={{ backgroundColor: meta.fondo }}
      >
        <Ionicons name={meta.icono} size={20} color={meta.color} />
      </View>
      <View className="flex-1 gap-0.5">
        <Text className={`text-sm text-ink ${item.leida ? 'font-semibold' : 'font-extrabold'}`}>
          {meta.titulo}
        </Text>
        <Text className="font-normal text-sm text-ink">{item.mensaje}</Text>
        <Text className="font-normal text-xs text-ink-muted">{fecha}</Text>
      </View>
      {item.leida ? null : <View className="mt-1.5 h-2.5 w-2.5 rounded-full bg-accent" />}
    </Pressable>
  );
}
