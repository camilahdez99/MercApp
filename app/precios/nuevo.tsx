import { useLocalSearchParams, useRouter } from 'expo-router';

import { EncabezadoSecundario } from '@/components/EncabezadoSecundario';
import { FormularioPrecio, type DatosPrecio } from '@/components/precios/FormularioPrecio';
import { Button, EstadoCarga, EstadoError, EstadoVacio, Screen } from '@/components/ui';
import { registrarPrecioManual } from '@/hooks/usePrecios';
import { useProducto } from '@/hooks/useProductos';
import { useTiendas } from '@/hooks/useTiendas';
import type { Resultado } from '@/lib/errores';
import { rutas } from '@/lib/rutas';
import { useToast } from '@/providers/ToastProvider';

const TITULO = 'Registrar precio';

export default function NuevoPrecio() {
  const { tiendaId, productoId } = useLocalSearchParams<{ tiendaId?: string; productoId?: string }>();
  const router = useRouter();
  const toast = useToast();
  const tiendas = useTiendas({ soloActivas: true });
  const producto = useProducto(productoId || undefined);

  async function guardar(datos: DatosPrecio): Promise<Resultado<unknown>> {
    const r = await registrarPrecioManual(datos);
    if (r.ok) {
      toast.success('¡Precio guardado!');
      if (router.canGoBack()) router.back();
      else router.replace(rutas.detalleProducto(datos.productoId));
    }
    return r;
  }

  if (tiendas.cargando || (productoId && producto.cargando))
    return (
      <Screen>
        <EncabezadoSecundario titulo={TITULO} />
        <EstadoCarga />
      </Screen>
    );

  if (tiendas.error && tiendas.tiendas.length === 0)
    return (
      <Screen>
        <EncabezadoSecundario titulo={TITULO} />
        <EstadoError mensaje={tiendas.error} onReintentar={tiendas.refrescar} />
      </Screen>
    );

  if (productoId && producto.error && !producto.data)
    return (
      <Screen>
        <EncabezadoSecundario titulo={TITULO} />
        <EstadoError mensaje={producto.error} onReintentar={producto.refrescar} />
      </Screen>
    );

  if (tiendas.tiendas.length === 0)
    return (
      <Screen>
        <EncabezadoSecundario titulo={TITULO} />
        <EstadoVacio
          emoji="🏪"
          titulo="Necesitas una tienda activa"
          descripcion="Para registrar un precio, primero agrega una tienda o activa una que tengas guardada."
        >
          <Button title="Agregar una tienda" onPress={() => router.push('/tiendas/nueva')} />
        </EstadoVacio>
      </Screen>
    );

  const tiendaInicial = tiendas.tiendas.find((t) => t.id === tiendaId)?.id ?? null;

  return (
    <Screen>
      <EncabezadoSecundario titulo={TITULO} />
      <FormularioPrecio
        tiendas={tiendas.tiendas}
        tiendaInicialId={tiendaInicial}
        productoInicial={producto.data}
        onGuardar={guardar}
      />
    </Screen>
  );
}
