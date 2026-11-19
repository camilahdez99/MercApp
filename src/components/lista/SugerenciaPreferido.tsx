import { useState } from 'react';
import { Text, View } from 'react-native';

import { buscarSustitucionLista } from '@/components/comparar/calculos';
import { formatearPresentacion } from '@/components/productos/unidades';
import { Button } from '@/components/ui';
import { useOfertasGrupo } from '@/hooks/useComparador';
import type { ItemLista } from '@/hooks/useLista';
import { formatearPrecio } from '@/lib/formato';

type Props = {
  item: ItemLista;
  /** Cambia el producto preferido de la necesidad. La pantalla muestra el aviso y recarga. */
  onUsar: (productoId: string) => Promise<void>;
};

/** Para un ítem con producto preferido: ofrece la alternativa más barata del mismo grupo. */
export function SugerenciaPreferido({ item, onUsar }: Props) {
  const preferidoId = item.producto_preferido_id;
  const { ofertas } = useOfertasGrupo(preferidoId ? item.grupo_id : undefined);
  const [aplicando, setAplicando] = useState(false);

  const sustitucion = preferidoId
    ? buscarSustitucionLista(ofertas, preferidoId, { cantidad: item.cantidad, unidad: item.unidad })
    : null;
  const otra = sustitucion?.oferta;
  if (!sustitucion || !otra || !otra.producto_id) return null;
  const productoId = otra.producto_id;

  const detalle = [
    otra.productos?.marca,
    otra.productos?.nombre,
    otra.cantidad != null && otra.unidad ? formatearPresentacion(otra.cantidad, otra.unidad) : null,
  ]
    .filter(Boolean)
    .join(' · ');

  async function usar() {
    setAplicando(true);
    await onUsar(productoId);
    setAplicando(false);
  }

  return (
    <View className="gap-2 rounded-xl border-2 border-accent bg-surface p-3">
      <Text className="text-sm font-semibold text-ink">
        {sustitucion.tipo === 'ahorro'
          ? 'Hay una equivalente más barata'
          : 'Tu producto preferido no está disponible ahora'}
      </Text>
      <Text className="font-normal text-sm text-ink">{detalle || 'Otro producto del mismo grupo'}</Text>
      <Text className="font-normal text-xs text-ink-muted">
        {otra.tiendas?.nombre ? `En ${otra.tiendas.nombre}` : ''}
        {otra.valor != null ? ` · ${formatearPrecio(otra.valor)} c/u` : ''}
        {` · ${sustitucion.unidades === 1 ? '1 paquete' : `${sustitucion.unidades} paquetes`} = ${formatearPrecio(sustitucion.costo)}`}
        {sustitucion.tipo === 'ahorro' ? ` · Ahorras ${formatearPrecio(sustitucion.ahorro)}` : ''}
      </Text>
      {sustitucion.tipo === 'no_disponible' ? (
        <Text className="font-normal text-xs text-ink-muted">Esta es la opción más barata del grupo para tu cantidad.</Text>
      ) : null}
      <Button title="Usar este como preferido" variant="secondary" onPress={usar} loading={aplicando} />
    </View>
  );
}
