import { useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text } from 'react-native';

import { CampoConfianza } from '@/components/precios/CampoConfianza';
import { formatearEntradaFecha, formatearEntradaPrecio, leerFecha, leerPrecio } from '@/components/precios/entrada';
import { SelectorProducto } from '@/components/precios/SelectorProducto';
import { SelectorTienda } from '@/components/precios/SelectorTienda';
import { Button, Field } from '@/components/ui';
import type { Resultado } from '@/lib/errores';
import { validarPrecio } from '@/lib/validacion';
import { useToast } from '@/providers/ToastProvider';
import type { Producto, Tienda } from '@/types/dominio';

export type DatosPrecio = { productoId: string; tiendaId: string; valor: number; fecha?: string };

type Props = {
  tiendas: Tienda[];
  tiendaInicialId: string | null;
  productoInicial: Producto | null;
  onGuardar: (datos: DatosPrecio) => Promise<Resultado<unknown>>;
  // Opcionales: los usa el flujo de foto. Sin ellos el formulario es el manual de siempre.
  precioInicial?: number | null;
  /** Fecha ya escrita como dd/mm/aaaa. */
  fechaInicial?: string;
  /** Confianza de la IA por campo (0 a 1); si falta, no se dibuja el punto. */
  confianza?: { tienda?: number | null; producto?: number | null; precio?: number | null; fecha?: number | null };
  textoBoton?: string;
  /** Contenido al inicio del formulario (vista previa de la foto, avisos). */
  encabezado?: ReactNode;
  /** Reemplaza al selector de producto (p. ej. sugeridos y crear con datos de la foto). */
  renderProducto?: (p: { valor: Producto | null; onChange: (p: Producto | null) => void; error?: string }) => ReactNode;
};

export function FormularioPrecio({
  tiendas,
  tiendaInicialId,
  productoInicial,
  onGuardar,
  precioInicial,
  fechaInicial,
  confianza,
  textoBoton = 'Guardar precio',
  encabezado,
  renderProducto,
}: Props) {
  const toast = useToast();
  const [tiendaId, setTiendaId] = useState<string | null>(tiendaInicialId);
  const [producto, setProducto] = useState<Producto | null>(productoInicial);
  const [precio, setPrecio] = useState(precioInicial ? formatearEntradaPrecio(String(precioInicial).replace('.', ',')) : '');
  const [fecha, setFecha] = useState(fechaInicial ?? '');
  const [errores, setErrores] = useState<{ tienda?: string; producto?: string; precio?: string; fecha?: string }>({});
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  function cambiarProducto(p: Producto | null) {
    setProducto(p);
    setErrores((e) => ({ ...e, producto: undefined }));
  }

  async function guardar() {
    const nuevos: typeof errores = {};
    const valor = leerPrecio(precio);
    const f = leerFecha(fecha);
    if (!tiendaId) nuevos.tienda = 'Elige la tienda donde viste el precio.';
    if (!producto) nuevos.producto = 'Busca y elige el producto.';
    if (valor === null) nuevos.precio = 'Escribe un precio mayor que cero.';
    else {
      const errPrecio = validarPrecio(valor);
      if (errPrecio) nuevos.precio = errPrecio;
    }
    if (f.tipo === 'invalida') nuevos.fecha = f.error;
    setErrores(nuevos);
    setErrorGeneral(null);
    if (Object.keys(nuevos).length > 0 || !tiendaId || !producto || valor === null) return;

    setGuardando(true);
    const r = await onGuardar({
      productoId: producto.id,
      tiendaId,
      valor,
      ...(f.tipo === 'ok' ? { fecha: f.iso } : {}),
    });
    setGuardando(false);
    // Si falla, todo lo escrito se queda en pantalla para reintentar (TRD §7).
    if (!r.ok) {
      setErrorGeneral(r.error);
      toast.error(r.error);
    }
  }

  return (
    <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        className="flex-1"
        contentContainerClassName="gap-5 pb-10"
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {encabezado}
        <CampoConfianza confianza={confianza?.tienda}>
          <SelectorTienda
            tiendas={tiendas}
            valorId={tiendaId}
            onChange={(id) => {
              setTiendaId(id);
              setErrores((e) => ({ ...e, tienda: undefined }));
            }}
            error={errores.tienda}
          />
        </CampoConfianza>
        <CampoConfianza confianza={confianza?.producto}>
          {renderProducto ? (
            renderProducto({ valor: producto, onChange: cambiarProducto, error: errores.producto })
          ) : (
            <SelectorProducto valor={producto} onChange={cambiarProducto} error={errores.producto} />
          )}
        </CampoConfianza>
        <CampoConfianza confianza={confianza?.precio}>
          <Field
            label="Precio (en pesos)"
            value={precio}
            onChangeText={(t) => setPrecio(formatearEntradaPrecio(t))}
            placeholder="Ej. 8.500"
            maxLength={14}
            keyboardType="decimal-pad"
            error={errores.precio}
          />
        </CampoConfianza>
        <CampoConfianza confianza={confianza?.fecha}>
          <Field
            label="Fecha (opcional)"
            value={fecha}
            onChangeText={(t) => setFecha(formatearEntradaFecha(t))}
            placeholder="día/mes/año. Si la dejas vacía, usamos hoy"
            keyboardType="number-pad"
            maxLength={10}
            error={errores.fecha}
          />
        </CampoConfianza>
        {errorGeneral ? <Text className="font-normal text-sm text-error">{errorGeneral}</Text> : null}
        <Button title={textoBoton} loading={guardando} onPress={guardar} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
