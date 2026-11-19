import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text } from 'react-native';

import { formatearEntradaFecha, formatearEntradaPrecio, leerFecha, leerPrecio } from '@/components/precios/entrada';
import { SelectorProducto } from '@/components/precios/SelectorProducto';
import { SelectorTienda } from '@/components/precios/SelectorTienda';
import { Button, Field } from '@/components/ui';
import type { Resultado } from '@/lib/errores';
import { useToast } from '@/providers/ToastProvider';
import type { Producto, Tienda } from '@/types/dominio';

export type DatosPrecio = { productoId: string; tiendaId: string; valor: number; fecha?: string };

type Props = {
  tiendas: Tienda[];
  tiendaInicialId: string | null;
  productoInicial: Producto | null;
  onGuardar: (datos: DatosPrecio) => Promise<Resultado<unknown>>;
};

export function FormularioPrecio({ tiendas, tiendaInicialId, productoInicial, onGuardar }: Props) {
  const toast = useToast();
  const [tiendaId, setTiendaId] = useState<string | null>(tiendaInicialId);
  const [producto, setProducto] = useState<Producto | null>(productoInicial);
  const [precio, setPrecio] = useState('');
  const [fecha, setFecha] = useState('');
  const [errores, setErrores] = useState<{ tienda?: string; producto?: string; precio?: string; fecha?: string }>({});
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  async function guardar() {
    const nuevos: typeof errores = {};
    const valor = leerPrecio(precio);
    const f = leerFecha(fecha);
    if (!tiendaId) nuevos.tienda = 'Elige la tienda donde viste el precio.';
    if (!producto) nuevos.producto = 'Busca y elige el producto.';
    if (valor === null) nuevos.precio = 'Escribe un precio mayor que cero.';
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
        <SelectorTienda
          tiendas={tiendas}
          valorId={tiendaId}
          onChange={(id) => {
            setTiendaId(id);
            setErrores((e) => ({ ...e, tienda: undefined }));
          }}
          error={errores.tienda}
        />
        <SelectorProducto
          valor={producto}
          onChange={(p) => {
            setProducto(p);
            setErrores((e) => ({ ...e, producto: undefined }));
          }}
          error={errores.producto}
        />
        <Field
          label="Precio (en pesos)"
          value={precio}
          onChangeText={(t) => setPrecio(formatearEntradaPrecio(t))}
          placeholder="Ej. 8.500"
          keyboardType="decimal-pad"
          error={errores.precio}
        />
        <Field
          label="Fecha (opcional)"
          value={fecha}
          onChangeText={(t) => setFecha(formatearEntradaFecha(t))}
          placeholder="día/mes/año. Si la dejas vacía, usamos hoy"
          keyboardType="number-pad"
          error={errores.fecha}
        />
        {errorGeneral ? <Text className="font-normal text-sm text-error">{errorGeneral}</Text> : null}
        <Button title="Guardar precio" loading={guardando} onPress={guardar} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
