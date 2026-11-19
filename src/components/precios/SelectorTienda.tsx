import { Text, View } from 'react-native';

import { Opcion } from '@/components/productos/Opcion';
import type { Tienda } from '@/types/dominio';

type Props = {
  tiendas: Tienda[];
  valorId: string | null;
  onChange: (id: string) => void;
  error?: string | null;
};

/** Elige una de las tiendas activas del hogar. */
export function SelectorTienda({ tiendas, valorId, onChange, error }: Props) {
  return (
    <View className="gap-2">
      <Text className="text-sm font-medium text-ink">Tienda</Text>
      <View className="flex-row flex-wrap gap-2">
        {tiendas.map((t) => (
          <Opcion key={t.id} texto={t.nombre} activa={t.id === valorId} onPress={() => onChange(t.id)} />
        ))}
      </View>
      {error ? <Text className="font-normal text-xs text-error">{error}</Text> : null}
    </View>
  );
}
