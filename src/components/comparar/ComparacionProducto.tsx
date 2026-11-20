import { ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { buscarSustitucion, ordenarPorPrecioUnidad, textoVariacion } from '@/components/comparar/calculos';
import { AgregarALista } from '@/components/comparar/AgregarALista';
import { EncabezadoVolver } from '@/components/comparar/EncabezadoVolver';
import { SugerenciaSustitucion } from '@/components/comparar/SugerenciaSustitucion';
import { TarjetaOferta } from '@/components/comparar/TarjetaOferta';
import { formatearFecha, formatearPresentacion } from '@/components/productos/unidades';
import { AvisoRecarga, Button, EstadoCarga, EstadoError, EstadoVacio, Screen } from '@/components/ui';
import { useComparacionProducto } from '@/hooks/useComparador';
import { useResumenesProducto } from '@/hooks/useHistorial';
import { usePromocionesVigentes } from '@/hooks/usePromociones';
import { promoDe } from '@/lib/promociones';
import { rutas } from '@/lib/rutas';

type Props = {
  productoId: string;
  titulo: string;
  onVolver: () => void;
  onElegirProducto: (id: string, nombre: string) => void;
};

/** Precio de un producto en cada tienda activa, de menor a mayor. */
export function ComparacionProducto({ productoId, titulo, onVolver, onElegirProducto }: Props) {
  const router = useRouter();
  const { producto, ofertasGrupo, cargando, refrescando, error, refrescar } = useComparacionProducto(productoId);
  const { resumenes, error: errorResumen, refrescar: refrescarResumen } = useResumenesProducto(productoId);
  const { promos } = usePromocionesVigentes({ productoId });

  const encabezado = <EncabezadoVolver titulo={producto?.nombre ?? titulo} onVolver={onVolver} />;

  if (cargando)
    return (
      <Screen>
        {encabezado}
        <EstadoCarga />
      </Screen>
    );
  if (error && !producto)
    return (
      <Screen>
        {encabezado}
        <EstadoError mensaje={error} onReintentar={refrescar} />
      </Screen>
    );
  if (!producto)
    return (
      <Screen>
        {encabezado}
        <EstadoVacio emoji="🤷" titulo="No encontramos este producto" descripcion="Puede que alguien del hogar ya lo haya eliminado.">
          <Button title="Volver al buscador" variant="secondary" onPress={onVolver} />
        </EstadoVacio>
      </Screen>
    );

  const propias = ofertasGrupo.filter((o) => o.producto_id === producto.id);
  const ordenadas = ordenarPorPrecioUnidad(propias);
  const sustitucion = buscarSustitucion(ofertasGrupo, producto.id);
  const variaciones = new Map(resumenes.map((r) => [r.tienda_id, r.variacion_pct]));
  const detalle = [producto.marca, formatearPresentacion(producto.cantidad, producto.unidad)]
    .filter(Boolean)
    .join(' · ');
  const verHistorial = () => router.push({ pathname: '/productos/[id]/historial', params: { id: producto.id } });

  let lista: React.ReactNode;
  if (propias.length === 0) {
    lista = (
      <EstadoVacio
        emoji="🏷️"
        titulo="Aún no hay precios"
        descripcion="Sé el primero en registrar el precio de este producto en una tienda."
      >
        <Button title="Registrar precio" onPress={() => router.push(rutas.registrarPrecio({ productoId: producto.id }))} />
      </EstadoVacio>
    );
  } else if (ordenadas.length === 0) {
    lista = (
      <EstadoVacio
        emoji="🏪"
        titulo="Activa al menos una tienda para comparar"
        descripcion="Este producto solo tiene precios en tiendas desactivadas."
      />
    );
  } else {
    lista = (
      <View className="gap-3">
        {ordenadas.map((o, i) => {
          const variacion = o.tienda_id ? (variaciones.get(o.tienda_id) ?? null) : null;
          return (
            <TarjetaOferta
              key={o.tienda_id}
              titulo={o.tiendas?.nombre ?? 'Tienda'}
              fecha={o.fecha ? `Actualizado el ${formatearFecha(o.fecha)}` : undefined}
              valor={o.valor}
              precioUnidad={o.precio_unidad_base}
              unidadBase={o.unidad_base}
              mejor={i === 0 && ordenadas.length > 1}
              variacion={textoVariacion(variacion)}
              baja={(variacion ?? 0) < 0}
              promo={promoDe(promos, o.producto_id, o.tienda_id)}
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
        {!error && errorResumen ? <AvisoRecarga mensaje={errorResumen} onReintentar={refrescarResumen} /> : null}
        <View className="gap-1 rounded-2xl border-2 border-border bg-surface p-4">
          <Text className="text-lg font-semibold text-ink">{producto.nombre}</Text>
          <Text className="font-normal text-sm text-ink-muted">{detalle}</Text>
          <Text className="font-normal mt-1 text-sm text-primary">Grupo: {producto.grupos_equivalencia.nombre}</Text>
        </View>
        {sustitucion ? <SugerenciaSustitucion sustitucion={sustitucion} onVer={onElegirProducto} /> : null}
        <Text className="text-base font-semibold text-ink">Precios por tienda{refrescando ? '...' : ''}</Text>
        {lista}
        {propias.length > 0 ? <Button title="Ver historial" variant="secondary" onPress={verHistorial} /> : null}
        <Button title="Ver promociones" variant="ghost" onPress={() => router.push(rutas.promociones)} />
        <AgregarALista
          grupo={{ id: producto.grupo_id, nombre: producto.grupos_equivalencia.nombre, tipo: producto.grupos_equivalencia.tipo_medida }}
          productoId={producto.id}
        />
      </ScrollView>
    </Screen>
  );
}
