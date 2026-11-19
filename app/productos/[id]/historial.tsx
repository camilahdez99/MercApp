import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';

import { esActiva } from '@/components/comparar/calculos';
import { GraficaHistorial } from '@/components/comparar/GraficaHistorial';
import { ResumenHistorial } from '@/components/comparar/ResumenHistorial';
import { EncabezadoSecundario } from '@/components/EncabezadoSecundario';
import { AvisoRecarga, Button, EstadoCarga, EstadoError, EstadoVacio, Screen } from '@/components/ui';
import { useResumenesProducto, useSerieHistorial } from '@/hooks/useHistorial';
import { usePreciosProducto } from '@/hooks/usePrecios';
import { useProducto } from '@/hooks/useProductos';
import { rutas } from '@/lib/rutas';

export default function HistorialProducto() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const producto = useProducto(id);
  const precios = usePreciosProducto(id);
  const resumenes = useResumenesProducto(id);
  const [elegida, setElegida] = useState<string | null>(null);

  // Solo tiendas activas; la primera (la más barata) es la que se ve al entrar.
  const tiendas = precios.precios.filter(esActiva).filter((p) => p.tienda_id != null);
  const tiendaId = tiendas.find((p) => p.tienda_id === elegida)?.tienda_id ?? tiendas[0]?.tienda_id ?? undefined;
  const serie = useSerieHistorial(id, tiendaId);

  const titulo = producto.data ? `Historial de ${producto.data.nombre}` : 'Historial';
  const encabezado = <EncabezadoSecundario titulo={titulo} />;

  function reintentar() {
    void producto.refrescar();
    void precios.refrescar();
    void resumenes.refrescar();
    void serie.refrescar();
  }

  if (producto.cargando || precios.cargando || resumenes.cargando)
    return (
      <Screen>
        {encabezado}
        <EstadoCarga />
      </Screen>
    );
  const errorGeneral = producto.error ?? precios.error ?? resumenes.error;
  if (errorGeneral && (!producto.data || (precios.precios.length === 0 && resumenes.resumenes.length === 0)))
    return (
      <Screen>
        {encabezado}
        <EstadoError mensaje={errorGeneral} onReintentar={reintentar} />
      </Screen>
    );
  if (!producto.data)
    return (
      <Screen>
        {encabezado}
        <EstadoVacio emoji="🤷" titulo="No encontramos este producto" descripcion="Puede que alguien del hogar ya lo haya eliminado.">
          <Button title="Volver" variant="secondary" onPress={() => router.back()} />
        </EstadoVacio>
      </Screen>
    );

  if (precios.precios.length === 0)
    return (
      <Screen>
        {encabezado}
        <EstadoVacio
          emoji="🏷️"
          titulo="Aún no hay historial"
          descripcion="Registra el precio de este producto en una tienda y aquí verás cómo cambia con el tiempo."
        >
          <Button title="Registrar precio" onPress={() => router.push(rutas.registrarPrecio({ productoId: producto.data!.id }))} />
        </EstadoVacio>
      </Screen>
    );

  if (tiendas.length === 0)
    return (
      <Screen>
        {encabezado}
        <EstadoVacio
          emoji="🏪"
          titulo="Activa al menos una tienda"
          descripcion="Los precios de este producto están en tiendas desactivadas."
        />
      </Screen>
    );

  const resumen = resumenes.resumenes.find((r) => r.tienda_id === tiendaId);

  return (
    <Screen>
      {encabezado}
      <ScrollView contentContainerClassName="gap-4 pb-10" showsVerticalScrollIndicator={false}>
        {errorGeneral ? <AvisoRecarga mensaje={errorGeneral} onReintentar={reintentar} /> : null}

        <View className="gap-2">
          <Text className="text-base font-semibold text-ink">Tienda</Text>
          <View className="flex-row flex-wrap gap-2">
            {tiendas.map((p) => {
              const activa = p.tienda_id === tiendaId;
              return (
                <Pressable
                  key={p.tienda_id}
                  onPress={() => setElegida(p.tienda_id)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: activa }}
                  className={`rounded-full border-2 px-4 py-2 active:opacity-80 ${
                    activa ? 'border-marca-menta bg-marca-menta' : 'border-border bg-surface'
                  }`}
                >
                  <Text className={`text-sm font-semibold ${activa ? 'text-marca-bosque' : 'text-ink'}`}>
                    {p.tiendas?.nombre ?? 'Tienda'}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {serie.error && serie.serie.length === 0 ? (
          <EstadoError mensaje={serie.error} onReintentar={serie.refrescar} />
        ) : (
          <>
            {serie.error ? <AvisoRecarga mensaje={serie.error} onReintentar={serie.refrescar} /> : null}
            {serie.cargando ? <EstadoCarga /> : <GraficaHistorial puntos={serie.serie} />}
          </>
        )}

        {resumen ? <ResumenHistorial resumen={resumen} /> : null}
      </ScrollView>
    </Screen>
  );
}
