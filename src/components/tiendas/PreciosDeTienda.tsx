import { Text, View } from 'react-native';

import { formatearFecha } from '@/components/productos/unidades';
import { AvisoRecarga, Button } from '@/components/ui';
import { usePreciosTienda } from '@/hooks/usePrecios';
import { formatearPrecio, formatearPrecioUnidad } from '@/lib/formato';

/** Precios vigentes de una tienda, con acceso a registrar uno nuevo. */
export function PreciosDeTienda({ tiendaId, onRegistrar }: { tiendaId: string; onRegistrar: () => void }) {
  const { precios, cargando, error, refrescar } = usePreciosTienda(tiendaId);

  return (
    <View className="gap-3">
      <Text className="text-base font-semibold text-ink">Precios en esta tienda</Text>

      {error && precios.length > 0 ? <AvisoRecarga mensaje={error} onReintentar={refrescar} /> : null}

      {cargando ? (
        <Text className="font-normal text-sm text-ink-muted">Cargando precios...</Text>
      ) : error && precios.length === 0 ? (
        <View className="gap-2 rounded-2xl border-2 border-border bg-surface p-4">
          <Text className="font-normal text-sm text-ink-muted">{error}</Text>
          <Button title="Reintentar" variant="secondary" onPress={refrescar} />
        </View>
      ) : precios.length === 0 ? (
        <View className="items-center gap-1 rounded-2xl border-2 border-border bg-surface p-5">
          <Text className="font-normal text-3xl">🏷️</Text>
          <Text className="text-center text-base font-semibold text-ink">Aún no hay precios aquí</Text>
          <Text className="font-normal text-center text-sm text-ink-muted">
            Registra el primer precio y empieza a comparar con tus otras tiendas.
          </Text>
        </View>
      ) : (
        <View className="rounded-2xl border-2 border-border bg-surface px-3">
          {precios.map((p, i) => (
            <View
              key={`${p.producto_id}-${i}`}
              className={`flex-row items-center gap-3 py-3 ${i > 0 ? 'border-t border-border' : ''}`}
            >
              <View className="flex-1">
                <Text className="text-sm font-medium text-ink" numberOfLines={1}>
                  {p.productos?.nombre ?? 'Producto'}
                </Text>
                <Text className="font-normal text-xs text-ink-muted" numberOfLines={1}>
                  {[p.productos?.marca, formatearFecha(p.fecha)].filter(Boolean).join(' · ')}
                </Text>
              </View>
              <View className="items-end">
                {p.valor !== null ? (
                  <Text className="text-base font-bold text-ink">{formatearPrecio(p.valor)}</Text>
                ) : null}
                {p.precio_unidad_base !== null && p.unidad_base ? (
                  <Text className="text-xs font-semibold text-ink-muted">
                    {formatearPrecioUnidad(p.precio_unidad_base, p.unidad_base)}
                  </Text>
                ) : null}
              </View>
            </View>
          ))}
        </View>
      )}

      <Button title="Registrar precio" onPress={onRegistrar} />
    </View>
  );
}
