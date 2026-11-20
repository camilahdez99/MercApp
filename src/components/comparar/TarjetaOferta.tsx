import { Pressable, Text, View } from 'react-native';

import { ChipPromo } from '@/components/promociones/ChipPromo';
import { formatearPrecio, formatearPrecioUnidad } from '@/lib/formato';
import type { PromoTexto } from '@/lib/promociones';

type Props = {
  titulo: string;
  detalle?: string;
  fecha?: string;
  valor: number | null;
  precioUnidad: number | null;
  unidadBase: string | null;
  mejor?: boolean;
  /** Texto de variación ("Bajó 5%"); `baja` decide el color. */
  variacion?: string | null;
  baja?: boolean;
  /** Promoción vigente de esta oferta; se muestra como chip naranja. */
  promo?: PromoTexto | null;
  onPress?: () => void;
};

/** Una fila del comparador: tienda o producto, precio, precio por unidad y etiqueta de mejor opción. */
export function TarjetaOferta({
  titulo,
  detalle,
  fecha,
  valor,
  precioUnidad,
  unidadBase,
  mejor,
  variacion,
  baja,
  promo,
  onPress,
}: Props) {
  const contenido = (
    <>
      <View className="flex-1 gap-0.5">
        <Text className="text-base font-semibold text-ink" numberOfLines={2}>
          {titulo}
        </Text>
        {detalle ? (
          <Text className="font-normal text-sm text-ink-muted" numberOfLines={1}>
            {detalle}
          </Text>
        ) : null}
        {fecha ? <Text className="font-normal text-xs text-ink-muted">{fecha}</Text> : null}
        {variacion ? (
          <Text className={`text-xs font-medium ${baja ? 'text-primary' : 'text-error'}`}>{variacion}</Text>
        ) : null}
        {promo ? <ChipPromo promo={promo} /> : null}
      </View>
      <View className="items-end gap-1">
        <Text className="text-lg font-bold text-ink">{valor != null ? formatearPrecio(valor) : ''}</Text>
        {precioUnidad != null && unidadBase ? (
          <Text className="font-normal text-xs text-ink-muted">{formatearPrecioUnidad(precioUnidad, unidadBase)}</Text>
        ) : null}
        {mejor ? (
          <View className="rounded-full bg-primary-tint px-2 py-0.5">
            <Text className="text-xs font-semibold text-primary-dark">Más barato</Text>
          </View>
        ) : null}
      </View>
    </>
  );
  const clases = `flex-row items-center gap-3 rounded-2xl border bg-surface p-4 ${
    mejor ? 'border-primary' : 'border-border'
  }`;
  if (!onPress) return <View className={clases}>{contenido}</View>;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" className={`${clases} active:opacity-80`}>
      {contenido}
    </Pressable>
  );
}
