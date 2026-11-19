import { Text, View } from 'react-native';

import { ETIQUETA_PROMO, tipoAhorro } from '@/components/optimizar/calculos';
import { Button } from '@/components/ui';
import type { EscenarioSalida, ResultadoOptimizacion } from '@/hooks/useOptimizador';
import { formatearPrecio } from '@/lib/formato';

/** Lo que la pantalla sabe de cada necesidad y de cada producto, para ponerles nombre. */
export type DatosItem = { nombre: string; cantidad: string };

type Props = {
  escenario: EscenarioSalida;
  titulo: string;
  descripcion: string;
  /** Chip del escenario: "Más barato", "Más completo" o ninguno. */
  chip: 'Más barato' | 'Más completo' | null;
  /** Con qué se calculó el ahorro: la tienda de referencia o el promedio de las tiendas. */
  modoReferencia: ResultadoOptimizacion['referencia']['modo'];
  items: ReadonlyMap<string, DatosItem>;
  productos: ReadonlyMap<string, string>;
  aplicando: boolean;
  bloqueado: boolean;
  onElegir: () => void;
  onRegistrarPrecios: () => void;
};

function textoUnidades(n: number): string {
  return n === 1 ? '1 paquete' : `${n} paquetes`;
}

/** Un escenario de la lista optimizada: total, ahorro, ítems por tienda, promos y faltantes. */
export function TarjetaEscenario({
  escenario: e,
  titulo,
  descripcion,
  chip,
  modoReferencia,
  items,
  productos,
  aplicando,
  bloqueado,
  onElegir,
  onRegistrarPrecios,
}: Props) {
  const promoPorItem = new Map(e.promos_aplicadas.map((p) => [p.item_id, p] as const));
  const ahorro = tipoAhorro(e.ahorro);
  const hayLineas = e.tiendas.length > 0;
  const numTiendas = e.tiendas.length;
  const conReferencia = modoReferencia === 'tienda' ? 'que en tu tienda de referencia' : 'que el promedio de tus tiendas';

  return (
    <View
      className={`gap-3 rounded-2xl border-2 bg-surface p-4 ${chip ? 'border-marca-menta' : 'border-border'}`}
      accessibilityLabel={`Escenario ${titulo}`}
    >
      <View className="flex-row items-start justify-between gap-2">
        <View className="flex-1 gap-0.5">
          <Text className="text-base font-semibold text-ink">{titulo}</Text>
          <Text className="font-normal text-xs text-ink-muted">{descripcion}</Text>
        </View>
        {chip ? (
          <View className="rounded-full bg-primary-tint px-3 py-1">
            <Text className="text-xs font-semibold text-primary-dark">{chip}</Text>
          </View>
        ) : null}
      </View>

      {hayLineas ? (
        <View className="gap-0.5">
          <Text className="text-[28px] font-bold text-ink">{formatearPrecio(e.total)}</Text>
          <Text className="font-normal text-xs text-ink-muted">
            {numTiendas === 1 ? 'En 1 tienda' : `En ${numTiendas} tiendas`}
          </Text>
          {ahorro === 'ahorro' && e.ahorro !== null ? (
            <Text className="text-sm font-bold text-primary">Ahorras {formatearPrecio(e.ahorro)}</Text>
          ) : null}
          {ahorro === 'extra' && e.ahorro !== null ? (
            <Text className="text-sm font-semibold text-ink-muted">
              Pagas {formatearPrecio(Math.abs(e.ahorro))} más {conReferencia}
            </Text>
          ) : null}
          {ahorro === 'igual' ? (
            <Text className="font-normal text-sm text-ink-muted">Pagas lo mismo {conReferencia}</Text>
          ) : null}
          {ahorro === 'sin_dato' ? (
            <Text className="font-normal text-xs text-ink-muted">Aún no hay precios para calcular tu ahorro.</Text>
          ) : null}
        </View>
      ) : (
        <Text className="font-normal text-sm text-ink-muted">Con los precios que tienes, este escenario no alcanza a cubrir tu lista.</Text>
      )}

      {e.aviso_presupuesto?.excede ? (
        <View className="rounded-xl border-2 border-accent bg-surface px-3 py-2">
          <Text className="font-normal text-sm text-ink">
            Esto se pasa de tu presupuesto del mes por{' '}
            <Text className="font-bold">{formatearPrecio(e.aviso_presupuesto.exceso)}</Text>.
          </Text>
        </View>
      ) : null}

      {e.tiendas.map((t) => (
        <View key={t.tienda_id} className="gap-2 border-t border-border pt-3">
          <View className="flex-row items-center justify-between gap-2">
            <Text className="flex-1 text-sm font-semibold text-primary-dark" numberOfLines={1}>
              {t.nombre || 'Tienda'}
            </Text>
            <Text className="text-sm font-bold text-ink">{formatearPrecio(t.subtotal)}</Text>
          </View>
          {t.lineas.map((l) => {
            const item = items.get(l.item_id);
            const promo = promoPorItem.get(l.item_id);
            return (
              <View key={l.item_id} className="flex-row items-start justify-between gap-3">
                <View className="flex-1 gap-0.5">
                  <Text className="font-normal text-sm text-ink">
                    {item?.nombre ?? 'Producto'}
                    {item ? <Text className="text-ink-muted"> · {item.cantidad}</Text> : null}
                  </Text>
                  <Text className="font-normal text-xs text-ink-muted">
                    {productos.get(l.producto_id) ?? 'Producto'} · {textoUnidades(l.unidades_a_comprar)}
                  </Text>
                  {promo ? (
                    <View className="mt-0.5 self-start rounded-full bg-accent px-2 py-0.5">
                      <Text className="text-xs font-semibold text-marca-bosque">
                        {ETIQUETA_PROMO[promo.tipo]} · ahorras {formatearPrecio(promo.ahorro)}
                      </Text>
                    </View>
                  ) : null}
                </View>
                <Text className="text-sm font-semibold text-ink">{formatearPrecio(l.costo)}</Text>
              </View>
            );
          })}
        </View>
      ))}

      {e.faltantes.length > 0 ? (
        <View className="gap-2 border-t border-border pt-3">
          <Text className="font-normal text-sm text-ink">
            Faltan precios de:{' '}
            <Text className="font-semibold">
              {e.faltantes.map((id) => items.get(id)?.nombre ?? 'un producto').join(', ')}
            </Text>
          </Text>
          <Button title="Registrar precios" variant="secondary" onPress={onRegistrarPrecios} />
        </View>
      ) : null}

      {hayLineas ? (
        <Button
          title={`Elegir ${titulo.toLowerCase()}`}
          onPress={onElegir}
          loading={aplicando}
          disabled={bloqueado}
        />
      ) : null}
    </View>
  );
}
