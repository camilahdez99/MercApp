import { ScrollView, Text, View } from 'react-native';

import { AgregarALista } from '@/components/comparar/AgregarALista';
import { esActiva, ordenarPorPrecioUnidad } from '@/components/comparar/calculos';
import { EncabezadoVolver } from '@/components/comparar/EncabezadoVolver';
import { TarjetaOferta } from '@/components/comparar/TarjetaOferta';
import { formatearFecha, formatearPresentacion } from '@/components/productos/unidades';
import { AvisoRecarga, Button, EstadoCarga, EstadoError, EstadoVacio, Screen } from '@/components/ui';
import { useOfertasGrupo } from '@/hooks/useComparador';
import { useGrupos } from '@/hooks/useGrupos';
import { usePromocionesVigentes } from '@/hooks/usePromociones';
import { promoDe } from '@/lib/promociones';

type Props = {
  grupoId: string;
  titulo: string;
  onVolver: () => void;
  onElegirProducto: (id: string, nombre: string) => void;
};

/** Todas las marcas y presentaciones de un grupo en las tiendas activas, por precio de unidad. */
export function ComparacionGrupo({ grupoId, titulo, onVolver, onElegirProducto }: Props) {
  const { ofertas, cargando, error, refrescar } = useOfertasGrupo(grupoId);
  const { grupos } = useGrupos();
  const { promos } = usePromocionesVigentes();
  const grupo = grupos.find((g) => g.id === grupoId);
  const encabezado = <EncabezadoVolver titulo={titulo} onVolver={onVolver} />;

  if (cargando)
    return (
      <Screen>
        {encabezado}
        <EstadoCarga />
      </Screen>
    );
  if (error && ofertas.length === 0)
    return (
      <Screen>
        {encabezado}
        <EstadoError mensaje={error} onReintentar={refrescar} />
      </Screen>
    );

  const ordenadas = ordenarPorPrecioUnidad(ofertas);

  let contenido: React.ReactNode;
  if (ofertas.length === 0) {
    contenido = (
      <EstadoVacio
        emoji="🏷️"
        titulo="Aún no hay precios en este grupo"
        descripcion="Registra el precio de alguno de sus productos en una tienda y aquí verás cuál conviene más."
      />
    );
  } else if (!ofertas.some(esActiva)) {
    contenido = (
      <EstadoVacio
        emoji="🏪"
        titulo="Activa al menos una tienda para comparar"
        descripcion="Los precios de este grupo están en tiendas desactivadas."
      />
    );
  } else {
    contenido = (
      <View className="gap-3">
        <Text className="font-normal text-sm text-ink-muted">
          Ordenado por precio por unidad, así se comparan presentaciones distintas.
        </Text>
        {ordenadas.map((o, i) => {
          const presentacion =
            o.cantidad != null && o.unidad ? formatearPresentacion(o.cantidad, o.unidad) : null;
          const detalle = [o.tiendas?.nombre, o.productos?.marca, presentacion].filter(Boolean).join(' · ');
          const productoId = o.producto_id;
          return (
            <TarjetaOferta
              key={`${o.producto_id}-${o.tienda_id}`}
              titulo={o.productos?.nombre ?? 'Producto'}
              detalle={detalle}
              fecha={o.fecha ? `Actualizado el ${formatearFecha(o.fecha)}` : undefined}
              valor={o.valor}
              precioUnidad={o.precio_unidad_base}
              unidadBase={o.unidad_base}
              mejor={i === 0 && ordenadas.length > 1}
              promo={promoDe(promos, o.producto_id, o.tienda_id)}
              onPress={productoId ? () => onElegirProducto(productoId, o.productos?.nombre ?? 'Producto') : undefined}
            />
          );
        })}
      </View>
    );
  }

  return (
    <Screen>
      {encabezado}
      <ScrollView contentContainerClassName="gap-4 pb-10" showsVerticalScrollIndicator={false}>
        {error ? <AvisoRecarga mensaje={error} onReintentar={refrescar} /> : null}
        {contenido}
        {grupo ? <AgregarALista grupo={{ id: grupo.id, nombre: grupo.nombre, tipo: grupo.tipo_medida }} /> : null}
        <Button title="Volver al buscador" variant="ghost" onPress={onVolver} />
      </ScrollView>
    </Screen>
  );
}
