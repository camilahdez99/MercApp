import { Text, View } from 'react-native';

import { textoPromo, type PromoTexto } from '@/lib/promociones';

/** Etiqueta naranja (accent) con el texto de la promoción. */
export function ChipPromo({ promo }: { promo: PromoTexto }) {
  return (
    <View className="self-start rounded-full bg-accent px-2.5 py-0.5">
      <Text className="text-xs font-bold text-white">{textoPromo(promo)}</Text>
    </View>
  );
}
