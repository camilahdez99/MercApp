import { useRouter } from 'expo-router';

import { EncabezadoSecundario } from '@/components/EncabezadoSecundario';
import { FormularioProducto } from '@/components/productos/FormularioProducto';
import { Screen } from '@/components/ui';
import { crearProducto } from '@/hooks/useProductos';
import { ERROR_GENERAL, type Resultado } from '@/lib/errores';
import { useAuth } from '@/providers/AuthProvider';
import { useToast } from '@/providers/ToastProvider';
import type { DatosProducto } from '@/types/dominio';

export default function NuevoProducto() {
  const router = useRouter();
  const toast = useToast();
  const { hogarActivo } = useAuth();

  async function guardar(datos: DatosProducto): Promise<Resultado<unknown>> {
    if (!hogarActivo?.id) return { ok: false, error: ERROR_GENERAL };
    const r = await crearProducto(hogarActivo.id, datos);
    if (r.ok) {
      toast.success('¡Producto agregado!');
      if (router.canGoBack()) router.back();
      else router.replace('/productos');
    }
    return r;
  }

  return (
    <Screen>
      <EncabezadoSecundario titulo="Nuevo producto" />
      <FormularioProducto key={hogarActivo?.id} textoBoton="Guardar producto" onGuardar={guardar} />
    </Screen>
  );
}
