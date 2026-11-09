import { useRouter } from 'expo-router';

import { EncabezadoSecundario } from '@/components/EncabezadoSecundario';
import { FormularioTienda } from '@/components/tiendas/FormularioTienda';
import { Screen } from '@/components/ui';
import { crearTienda } from '@/hooks/useTiendas';
import type { Resultado } from '@/lib/errores';
import { useAuth } from '@/providers/AuthProvider';
import { useToast } from '@/providers/ToastProvider';
import type { DatosTienda } from '@/types/dominio';

export default function NuevaTienda() {
  const router = useRouter();
  const toast = useToast();
  const { hogarActivo } = useAuth();

  async function guardar(datos: DatosTienda): Promise<Resultado<unknown>> {
    if (!hogarActivo) {
      const sinHogar: Resultado<unknown> = { ok: false, error: 'Primero elige o crea un hogar.' };
      toast.error(sinHogar.error);
      return sinHogar;
    }
    const r = await crearTienda(hogarActivo.id, datos);
    if (!r.ok) {
      toast.error(r.error);
      return r;
    }
    toast.success('¡Tienda agregada!');
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)/tiendas');
    return r;
  }

  return (
    <Screen>
      <EncabezadoSecundario titulo="Nueva tienda" />
      <FormularioTienda key={hogarActivo?.id} textoBoton="Guardar tienda" onGuardar={guardar} />
    </Screen>
  );
}
