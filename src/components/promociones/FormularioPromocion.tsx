import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';

import { formatearEntradaFecha, formatearEntradaPrecio } from '@/components/precios/entrada';
import { SelectorProducto } from '@/components/precios/SelectorProducto';
import { SelectorTienda } from '@/components/precios/SelectorTienda';
import { Opcion } from '@/components/productos/Opcion';
import { Button, Field } from '@/components/ui';
import type { Resultado } from '@/lib/errores';
import {
  hoyBogota,
  isoADma,
  TIPOS_PROMO,
  validarPromo,
  type DatosPromo,
  type ErroresPromo,
  type TipoPromo,
} from '@/lib/promociones';
import { filtrarCantidad, LIMITES } from '@/lib/validacion';
import { useToast } from '@/providers/ToastProvider';
import type { Producto, Tienda } from '@/types/dominio';

type Props = {
  tiendas: Tienda[];
  tiendaInicialId: string | null;
  productoInicial: Producto | null;
  onGuardar: (datos: DatosPromo) => Promise<Resultado<unknown>>;
};

export function FormularioPromocion({ tiendas, tiendaInicialId, productoInicial, onGuardar }: Props) {
  const toast = useToast();
  const [tiendaId, setTiendaId] = useState<string | null>(tiendaInicialId);
  const [producto, setProducto] = useState<Producto | null>(productoInicial);
  const [tipo, setTipo] = useState<TipoPromo | null>(null);
  const [valor, setValor] = useState('');
  const [cantidad, setCantidad] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [inicio, setInicio] = useState(() => isoADma(hoyBogota()));
  const [fin, setFin] = useState('');
  const [errores, setErrores] = useState<ErroresPromo>({});
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  function limpiar(campo: keyof ErroresPromo) {
    setErrores((e) => ({ ...e, [campo]: undefined }));
  }

  async function guardar() {
    const r = validarPromo({
      tiendaId,
      productoId: producto?.id ?? null,
      tipo,
      valor,
      cantidad,
      descripcion,
      inicio,
      fin,
    });
    setErrorGeneral(null);
    if (!r.ok) {
      setErrores(r.errores);
      return;
    }
    setErrores({});
    setGuardando(true);
    const res = await onGuardar(r.datos);
    setGuardando(false);
    // Si falla, todo lo escrito se queda en pantalla para reintentar.
    if (!res.ok) {
      setErrorGeneral(res.error);
      toast.error(res.error);
    }
  }

  const ayuda = TIPOS_PROMO.find((t) => t.tipo === tipo)?.ayuda;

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
            limpiar('tienda');
          }}
          error={errores.tienda}
        />
        <SelectorProducto
          valor={producto}
          onChange={(p) => {
            setProducto(p);
            limpiar('producto');
          }}
          error={errores.producto}
        />

        <View className="gap-2">
          <Text className="text-sm font-medium text-ink">¿Qué promoción es?</Text>
          <View className="flex-row flex-wrap gap-2">
            {TIPOS_PROMO.map((t) => (
              <Opcion
                key={t.tipo}
                texto={t.etiqueta}
                activa={t.tipo === tipo}
                onPress={() => {
                  setTipo(t.tipo);
                  setErrores((e) => ({ ...e, tipo: undefined, valor: undefined, cantidad: undefined }));
                }}
              />
            ))}
          </View>
          {ayuda ? <Text className="font-normal text-xs text-ink-muted">{ayuda}</Text> : null}
          {errores.tipo ? <Text className="font-normal text-xs text-error">{errores.tipo}</Text> : null}
        </View>

        {tipo === 'n_por_valor' ? (
          <Field
            label="¿Cuántas unidades hay que llevar?"
            value={cantidad}
            onChangeText={(t) => setCantidad(filtrarCantidad(t, { decimales: false }))}
            placeholder="Ej. 3"
            keyboardType="number-pad"
            maxLength={LIMITES.cantidadCaracteres}
            error={errores.cantidad}
          />
        ) : null}
        {tipo === 'descuento_pct' ? (
          <Field
            label="Porcentaje de descuento"
            value={valor}
            onChangeText={(t) => setValor(t.replace(/[^\d,]/g, '').slice(0, 5))}
            placeholder="Ej. 15"
            keyboardType="decimal-pad"
            maxLength={5}
            error={errores.valor}
          />
        ) : null}
        {tipo === 'precio_fijo' || tipo === 'n_por_valor' ? (
          <Field
            label={tipo === 'precio_fijo' ? 'Precio por unidad (en pesos)' : 'Precio total (en pesos)'}
            value={valor}
            onChangeText={(t) => setValor(formatearEntradaPrecio(t))}
            placeholder="Ej. 4.500"
            keyboardType="decimal-pad"
            maxLength={14}
            error={errores.valor}
          />
        ) : null}

        <Field
          label="Desde"
          value={inicio}
          onChangeText={(t) => {
            setInicio(formatearEntradaFecha(t));
            limpiar('inicio');
          }}
          placeholder="día/mes/año"
          keyboardType="number-pad"
          maxLength={10}
          error={errores.inicio}
        />
        <Field
          label="Hasta"
          value={fin}
          onChangeText={(t) => {
            setFin(formatearEntradaFecha(t));
            limpiar('fin');
          }}
          placeholder="día/mes/año"
          keyboardType="number-pad"
          maxLength={10}
          error={errores.fin}
        />
        <Field
          label="Detalle (opcional)"
          value={descripcion}
          onChangeText={setDescripcion}
          placeholder="Ej. Solo con tarjeta de la tienda"
          maxLength={LIMITES.descripcionPromo}
          error={errores.descripcion}
        />

        {errorGeneral ? <Text className="font-normal text-sm text-error">{errorGeneral}</Text> : null}
        <Button title="Guardar promoción" loading={guardando} onPress={guardar} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
