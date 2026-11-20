import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';

import { EncabezadoSecundario } from '@/components/EncabezadoSecundario';
import { formatearFecha, formatearPresentacion } from '@/components/productos/unidades';
import { AvisoRecarga, Button, EstadoCarga, EstadoError, EstadoVacio, Screen } from '@/components/ui';
import { useCategorias } from '@/hooks/useGrupos';
import { usePreciosProducto } from '@/hooks/usePrecios';
import { usePromocionesVigentes } from '@/hooks/usePromociones';
import { ChipPromo } from '@/components/promociones/ChipPromo';
import { textoVigencia, hoyBogota } from '@/lib/promociones';
import { eliminarProducto, useProducto } from '@/hooks/useProductos';
import { formatearPrecio, formatearPrecioUnidad } from '@/lib/formato';
import { rutas } from '@/lib/rutas';
import { useToast } from '@/providers/ToastProvider';

function estaActiva(p: { tiendas: { activa: boolean } | null }): boolean {
  return p.tiendas?.activa ?? true;
}

export default function DetalleProducto() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();
  const { data: producto, cargando, error, refrescar } = useProducto(id);
  const { categorias } = useCategorias();
  const { precios, cargando: cargandoPrecios, error: errorPrecios, refrescar: refrescarPrecios } =
    usePreciosProducto(id);
  const { promos } = usePromocionesVigentes({ productoId: id });

  const [confirmando, setConfirmando] = useState(false);
  const [eliminando, setEliminando] = useState(false);
  const [errorEliminar, setErrorEliminar] = useState<string | null>(null);

  function volver() {
    if (router.canGoBack()) router.back();
    else router.replace('/productos');
  }

  async function eliminar() {
    setEliminando(true);
    setErrorEliminar(null);
    const r = await eliminarProducto(id);
    setEliminando(false);
    if (!r.ok) {
      setErrorEliminar(r.error);
      toast.error(r.error);
      return;
    }
    toast.success('Producto eliminado');
    volver();
  }

  if (cargando) {
    return (
      <Screen>
        <EncabezadoSecundario titulo="Producto" />
        <EstadoCarga />
      </Screen>
    );
  }
  if (error && !producto) {
    return (
      <Screen>
        <EncabezadoSecundario titulo="Producto" />
        <EstadoError mensaje={error} onReintentar={refrescar} />
      </Screen>
    );
  }
  if (!producto) {
    return (
      <Screen>
        <EncabezadoSecundario titulo="Producto" />
        <EstadoVacio emoji="🤷" titulo="No encontramos este producto" descripcion="Puede que alguien del hogar ya lo haya eliminado.">
          <Button title="Volver" variant="secondary" onPress={volver} />
        </EstadoVacio>
      </Screen>
    );
  }

  // El mejor precio se calcula solo entre tiendas activas; las inactivas van al final.
  const activas = precios.filter(estaActiva);
  const ordenados = [...activas, ...precios.filter((p) => !estaActiva(p))];
  const grupo = producto.grupos_equivalencia;
  const categoria = categorias.find((c) => c.id === grupo?.categoria_id)?.nombre ?? null;
  const detalle = [producto.marca, formatearPresentacion(producto.cantidad, producto.unidad)]
    .filter(Boolean)
    .join(' · ');
  const registrarPrecio = () => router.push(rutas.registrarPrecio({ productoId: producto.id }));

  return (
    <Screen>
      <EncabezadoSecundario titulo={producto.nombre} />
      <ScrollView contentContainerClassName="gap-5 pb-10" showsVerticalScrollIndicator={false}>
        {error ? <AvisoRecarga mensaje={error} onReintentar={refrescar} /> : null}
        <View className="gap-1 rounded-2xl border-2 border-border bg-surface p-4">
          <Text className="text-lg font-semibold text-ink">{producto.nombre}</Text>
          <Text className="font-normal text-sm text-ink-muted">{detalle}</Text>
          {grupo ? <Text className="font-normal mt-1 text-sm text-primary">Grupo: {grupo.nombre}</Text> : null}
          {categoria ? <Text className="font-normal text-sm text-ink-muted">Categoría: {categoria}</Text> : null}
        </View>

        <View className="gap-3">
          <Text className="text-base font-semibold text-ink">Precios actuales</Text>
          {errorPrecios && precios.length > 0 ? (
            <AvisoRecarga mensaje={errorPrecios} onReintentar={refrescarPrecios} />
          ) : null}
          {cargandoPrecios ? (
            <Text className="font-normal text-sm text-ink-muted">Cargando precios...</Text>
          ) : errorPrecios && precios.length === 0 ? (
            <View className="gap-2">
              <Text className="font-normal text-sm text-error">{errorPrecios}</Text>
              <Button title="Reintentar" variant="secondary" onPress={refrescarPrecios} />
            </View>
          ) : precios.length === 0 ? (
            <View className="items-center gap-2 rounded-2xl border-2 border-border bg-surface p-5">
              <Text className="font-normal text-3xl">🏷️</Text>
              <Text className="text-center text-base font-semibold text-ink">Aún no hay precios</Text>
              <Text className="font-normal text-center text-sm text-ink-muted">
                Sé el primero en registrar el precio de este producto en una tienda.
              </Text>
            </View>
          ) : (
            ordenados.map((p) => (
              <View
                key={`${p.tienda_id}`}
                className="flex-row items-center gap-3 rounded-2xl border-2 border-border bg-surface p-4"
              >
                <View className="flex-1 gap-0.5">
                  <Text className="text-base font-semibold text-ink" numberOfLines={1}>
                    {p.tiendas?.nombre ?? 'Tienda'}
                    {estaActiva(p) ? '' : ' (inactiva)'}
                  </Text>
                  <Text className="font-normal text-xs text-ink-muted">
                    {p.fecha ? `Actualizado el ${formatearFecha(p.fecha)}` : ''}
                  </Text>
                  {p.precio_unidad_base != null && p.unidad_base ? (
                    <Text className="font-normal text-xs text-ink-muted">
                      {formatearPrecioUnidad(p.precio_unidad_base, p.unidad_base)}
                    </Text>
                  ) : null}
                </View>
                <View className="items-end gap-1">
                  <Text className="text-lg font-bold text-ink">{p.valor != null ? formatearPrecio(p.valor) : ''}</Text>
                  {p === ordenados[0] && estaActiva(p) && activas.length > 1 ? (
                    <View className="rounded-full bg-primary-tint px-2 py-0.5">
                      <Text className="text-xs font-semibold text-primary-dark">Mejor precio</Text>
                    </View>
                  ) : null}
                </View>
              </View>
            ))
          )}
          <Button title="Registrar precio" onPress={registrarPrecio} />
          {precios.length > 0 ? (
            <Button
              title="Ver historial"
              variant="secondary"
              onPress={() => router.push({ pathname: '/productos/[id]/historial', params: { id: producto.id } })}
            />
          ) : null}
        </View>

        <View className="gap-3">
          <Text className="text-base font-semibold text-ink">Promociones vigentes</Text>
          {promos.length === 0 ? (
            <Text className="font-normal text-sm text-ink-muted">Ahora no hay promociones para este producto.</Text>
          ) : (
            promos.map((pr) => (
              <View
                key={pr.id}
                className="flex-row items-center gap-3 rounded-2xl border-2 border-border bg-surface p-4"
              >
                <View className="flex-1 gap-0.5">
                  <Text className="text-base font-semibold text-ink" numberOfLines={1}>
                    {pr.tiendas?.nombre ?? 'Tienda'}
                  </Text>
                  <Text className="font-normal text-xs text-ink-muted">{textoVigencia(pr, hoyBogota())}</Text>
                </View>
                <ChipPromo promo={pr} />
              </View>
            ))
          )}
          <Button
            title="Registrar promoción"
            variant="secondary"
            onPress={() => router.push(rutas.nuevaPromocion({ productoId: producto.id }))}
          />
        </View>

        <View className="gap-3">
          <Button
            title="Editar producto"
            variant="secondary"
            onPress={() => router.push({ pathname: '/productos/[id]/editar', params: { id: producto.id } })}
          />

          {confirmando ? (
            <View className="gap-3 rounded-2xl border-2 border-error bg-surface p-4">
              <Text className="text-base font-semibold text-ink">¿Eliminar este producto?</Text>
              <Text className="font-normal text-sm text-ink-muted">
                También se borrarán sus precios registrados. Esto no se puede deshacer.
              </Text>
              {errorEliminar ? <Text className="font-normal text-sm text-error">{errorEliminar}</Text> : null}
              <Button title="Sí, eliminar" loading={eliminando} onPress={eliminar} />
              <Button
                title="Cancelar"
                variant="ghost"
                disabled={eliminando}
                onPress={() => {
                  setConfirmando(false);
                  setErrorEliminar(null);
                }}
              />
            </View>
          ) : (
            <Button title="Eliminar producto" variant="ghost" onPress={() => setConfirmando(true)} />
          )}
        </View>
      </ScrollView>
    </Screen>
  );
}
