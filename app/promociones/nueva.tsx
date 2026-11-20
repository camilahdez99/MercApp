import { useLocalSearchParams, useRouter } from 'expo-router';

import { EncabezadoSecundario } from '@/components/EncabezadoSecundario';
import { FormularioPromocion } from '@/components/promociones/FormularioPromocion';
import { Button, EstadoCarga, EstadoError, EstadoVacio, Screen } from '@/components/ui';
import { crearPromocion } from '@/hooks/usePromociones';
import { useProducto } from '@/hooks/useProductos';
import { useTiendas } from '@/hooks/useTiendas';
import type { Resultado } from '@/lib/errores';
import type { DatosPromo } from '@/lib/promociones';
import { rutas } from '@/lib/rutas';
import { useToast } from '@/providers/ToastProvider';

const TITULO = 'Registrar promoción';

export default function NuevaPromocion() {
  const { tiendaId, productoId } = useLocalSearchParams<{ tiendaId?: string; productoId?: string }>();
  const router = useRouter();
  const toast = useToast();
  const tiendas = useTiendas({ soloActivas: true });
  const producto = useProducto(productoId || undefined);

  async function guardar(datos: DatosPromo): Promise<Resultado<unknown>> {
    const r = await crearPromocion(datos);
    if (r.ok) {
      toast.success('¡Promoción guardada!');
      if (router.canGoBack()) router.back();
      else router.replace(rutas.promociones);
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
          descripcion="Para registrar una promoción, primero agrega una tienda o activa una que tengas guardada."
        >
          <Button title="Agregar una tienda" onPress={() => router.push('/tiendas/nueva')} />
        </EstadoVacio>
      </Screen>
    );

  const tiendaInicial = tiendas.tiendas.find((t) => t.id === tiendaId)?.id ?? null;

  return (
    <Screen>
      <EncabezadoSecundario titulo={TITULO} />
      <FormularioPromocion
        tiendas={tiendas.tiendas}
        tiendaInicialId={tiendaInicial}
        productoInicial={producto.data}
        onGuardar={guardar}
      />
    </Screen>
  );
}
