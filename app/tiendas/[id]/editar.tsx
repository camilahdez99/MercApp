import { useLocalSearchParams, useRouter } from 'expo-router';

import { EncabezadoSecundario } from '@/components/EncabezadoSecundario';
import { FormularioTienda } from '@/components/tiendas/FormularioTienda';
import { EstadoCarga, EstadoError, EstadoVacio, Screen } from '@/components/ui';
import { actualizarTienda, useTienda } from '@/hooks/useTiendas';
import type { Resultado } from '@/lib/errores';
import { rutas } from '@/lib/rutas';
import { useToast } from '@/providers/ToastProvider';
import type { DatosTienda } from '@/types/dominio';

export default function EditarTienda() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();
  const { data: tienda, cargando, error, refrescar } = useTienda(id);

  async function guardar(datos: DatosTienda): Promise<Resultado<unknown>> {
    const r = await actualizarTienda(id, datos);
    if (!r.ok) {
      toast.error(r.error);
      return r;
    }
    toast.success('Cambios guardados.');
    if (router.canGoBack()) router.back();
    else router.replace(rutas.detalleTienda(id));
    return r;
  }

  let cuerpo;
  if (cargando) cuerpo = <EstadoCarga />;
  else if (error && !tienda) cuerpo = <EstadoError mensaje={error} onReintentar={refrescar} />;
  else if (!tienda)
    cuerpo = (
      <EstadoVacio
        emoji="🤷"
        titulo="Esta tienda ya no existe"
        descripcion="Puede que alguien del hogar la haya eliminado."
      />
    );
  else cuerpo = <FormularioTienda inicial={tienda} textoBoton="Guardar cambios" onGuardar={guardar} />;

  return (
    <Screen>
      <EncabezadoSecundario titulo="Editar tienda" />
      {cuerpo}
    </Screen>
  );
}
