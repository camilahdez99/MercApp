import { useLocalSearchParams, useRouter } from 'expo-router';

import { EncabezadoSecundario } from '@/components/EncabezadoSecundario';
import { FormularioProducto } from '@/components/productos/FormularioProducto';
import { Button, EstadoCarga, EstadoError, EstadoVacio, Screen } from '@/components/ui';
import { actualizarProducto, useProducto } from '@/hooks/useProductos';
import type { Resultado } from '@/lib/errores';
import { useToast } from '@/providers/ToastProvider';
import type { DatosProducto } from '@/types/dominio';

export default function EditarProducto() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();
  const { data: producto, cargando, error, refrescar } = useProducto(id);

  async function guardar(datos: DatosProducto): Promise<Resultado<unknown>> {
    const r = await actualizarProducto(id, datos);
    if (r.ok) {
      toast.success('¡Cambios guardados!');
      router.back();
    }
    return r;
  }

  let contenido: React.ReactNode;
  if (cargando) {
    contenido = <EstadoCarga />;
  } else if (error && !producto) {
    contenido = <EstadoError mensaje={error} onReintentar={refrescar} />;
  } else if (!producto) {
    contenido = (
      <EstadoVacio emoji="🤷" titulo="No encontramos este producto" descripcion="Puede que alguien del hogar ya lo haya eliminado.">
        <Button title="Volver" variant="secondary" onPress={() => router.back()} />
      </EstadoVacio>
    );
  } else {
    contenido = (
      <FormularioProducto
        textoBoton="Guardar cambios"
        onGuardar={guardar}
        inicial={{
          nombre: producto.nombre,
          marca: producto.marca,
          cantidad: producto.cantidad,
          unidad: producto.unidad,
          grupoId: producto.grupo_id,
          tipoMedida: producto.grupos_equivalencia?.tipo_medida ?? '',
          categoriaId: producto.grupos_equivalencia?.categoria_id ?? null,
        }}
      />
    );
  }

  return (
    <Screen>
      <EncabezadoSecundario titulo="Editar producto" />
      {contenido}
    </Screen>
  );
}
