import { useState } from 'react';
import { View } from 'react-native';

import { FormularioItem } from '@/components/lista/FormularioItem';
import { AvisoRecarga, Button } from '@/components/ui';
import { agregarItem, useLista, type DatosItemLista } from '@/hooks/useLista';
import { ERROR_GENERAL, type Resultado } from '@/lib/errores';
import { useAuth } from '@/providers/AuthProvider';
import { useToast } from '@/providers/ToastProvider';

type Props = {
  grupo: { id: string; nombre: string; tipo: string };
  /** Si se viene de un producto, queda como preferido (se puede quitar en el formulario). */
  productoId?: string;
};

/** "Agregar a mi lista" desde el comparador (APP_FLOW 4.5): abre el formulario de la lista con el grupo ya elegido. */
export function AgregarALista({ grupo, productoId }: Props) {
  const toast = useToast();
  const { hogarActivo } = useAuth();
  const { lista, items, cargando, error, refrescar } = useLista();
  const [abierto, setAbierto] = useState(false);

  // Sin saber si ya hay lista activa, agregar podría crear una repetida.
  if (error && !lista) return <AvisoRecarga mensaje={error} onReintentar={refrescar} />;

  async function agregar(datos: DatosItemLista): Promise<Resultado<unknown>> {
    if (!hogarActivo?.id) return { ok: false, error: ERROR_GENERAL };
    const r = await agregarItem(hogarActivo.id, lista?.id ?? null, datos);
    if (!r.ok) {
      toast.error(r.error);
      return r;
    }
    toast.success('¡Agregado a tu lista!');
    setAbierto(false);
    await refrescar();
    return r;
  }

  if (!abierto)
    return <Button title="Agregar a mi lista" disabled={cargando} onPress={() => setAbierto(true)} />;

  return (
    <View>
      <FormularioItem
        key={`${hogarActivo?.id ?? 'sin-hogar'}:${grupo.id}:${productoId ?? ''}`}
        valoresIniciales={{ grupo, productoId: productoId ?? null }}
        existentes={items}
        textoBoton="Agregar a mi lista"
        onGuardar={agregar}
        onCancelar={() => setAbierto(false)}
      />
    </View>
  );
}
