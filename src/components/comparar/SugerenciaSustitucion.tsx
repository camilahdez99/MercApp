import { Pressable, Text, View } from 'react-native';

import { formatearPorcentaje, type Sustitucion } from '@/components/comparar/calculos';
import { formatearPresentacion } from '@/components/productos/unidades';
import { formatearPrecio, formatearPrecioUnidad } from '@/lib/formato';

type Props = { sustitucion: Sustitucion; onVer: (productoId: string, nombre: string) => void };

/** "Hay una equivalente más barata": otra marca o presentación del mismo grupo. */
export function SugerenciaSustitucion({ sustitucion, onVer }: Props) {
  const { oferta, ahorro, porcentaje } = sustitucion;
  const nombre = oferta.productos?.nombre ?? 'Otro producto';
  const detalle = [
    oferta.productos?.marca,
    oferta.cantidad != null && oferta.unidad ? formatearPresentacion(oferta.cantidad, oferta.unidad) : null,
    oferta.tiendas?.nombre,
  ]
    .filter(Boolean)
    .join(' · ');
  const puedeVer = oferta.producto_id != null;
  return (
    <Pressable
      disabled={!puedeVer}
      onPress={() => oferta.producto_id && onVer(oferta.producto_id, nombre)}
      accessibilityRole="button"
      className="gap-1.5 rounded-2xl border-2 border-accent bg-surface p-4 active:opacity-80"
    >
      <Text className="text-base font-semibold text-ink">Hay una equivalente más barata</Text>
      <Text className="font-normal text-sm text-ink" numberOfLines={2}>
        {nombre}
      </Text>
      {detalle ? <Text className="font-normal text-sm text-ink-muted">{detalle}</Text> : null}
      <View className="flex-row items-center justify-between">
        <Text className="font-normal text-sm text-ink-muted">
          {oferta.valor != null ? formatearPrecio(oferta.valor) : ''}
          {oferta.precio_unidad_base != null && oferta.unidad_base
            ? ` · ${formatearPrecioUnidad(oferta.precio_unidad_base, oferta.unidad_base)}`
            : ''}
        </Text>
        <Text className="text-sm font-bold text-primary-dark">
          Ahorras {formatearPrecio(ahorro)} ({formatearPorcentaje(porcentaje)})
        </Text>
      </View>
      <Text className="font-normal text-xs text-ink-muted">Ahorro calculado para la misma cantidad que tu producto.</Text>
    </Pressable>
  );
}
