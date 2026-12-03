import { useMemo, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';

import { EncabezadoSecundario } from '@/components/EncabezadoSecundario';
import {
  armarFila,
  armarItemsRpc,
  esDeCompra,
  leerResultadoCompra,
  mensajeErrorTerminar,
  numeroATexto,
  problemaFila,
  textoAhorro,
  totalCompra,
  totalesPorTienda,
  type Edicion,
  type FilaCompra,
  type ResultadoCompra,
} from '@/components/lista/terminarCompra';
import { SelectorTienda } from '@/components/precios/SelectorTienda';
import { Button, EstadoCarga, EstadoError, EstadoVacio, Field, Screen } from '@/components/ui';
import { useConsulta } from '@/hooks/useConsulta';
import { useLista, type ItemLista } from '@/hooks/useLista';
import { useTiendas } from '@/hooks/useTiendas';
import { ERROR_GENERAL, mensajeError } from '@/lib/errores';
import { formatearPrecio } from '@/lib/formato';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/providers/AuthProvider';
import { useToast } from '@/providers/ToastProvider';
import { filtrarCantidad, LIMITES } from '@/lib/validacion';

const SIN_TIENDA = 'sin-tienda';

/** Precio normal vigente de cada producto en cada tienda: la clave del mapa es "producto:tienda". */
function usePreciosNormales(productoIds: string[]) {
  const { hogarActivo } = useAuth();
  const hogarId = hogarActivo?.id ?? null;
  const ids = [...new Set(productoIds)].sort();
  const consulta = useConsulta(hogarId && ids.length > 0 ? `precios-compra:${hogarId}:${ids.join(',')}` : null, () =>
    supabase.from('v_precio_actual').select('producto_id, tienda_id, valor').eq('hogar_id', hogarId!).in('producto_id', ids)
  );
  const precios = useMemo(() => {
    const m = new Map<string, number>();
    for (const r of consulta.data ?? []) {
      if (r.producto_id && r.tienda_id && r.valor !== null) m.set(`${r.producto_id}:${r.tienda_id}`, r.valor);
    }
    return m;
  }, [consulta.data]);
  return { ...consulta, precios };
}

function nombreProducto(i: ItemLista): string | null {
  const p = i.estado === 'sustituido' ? i.sustituto : (i.producto_asignado ?? i.producto_preferido);
  return p ? [p.marca, p.nombre, `${String(p.cantidad).replace('.', ',')} ${p.unidad}`].filter(Boolean).join(' · ') : null;
}

export default function TerminarCompra() {
  const { listaId } = useLocalSearchParams<{ listaId?: string }>();
  const router = useRouter();
  const toast = useToast();
  const { lista, items: todos, cargando, error, refrescar } = useLista();
  const { tiendas } = useTiendas();
  const items = useMemo(() => todos.filter(esDeCompra), [todos]);
  const productoIds = items.flatMap((i) => [i.estado === 'sustituido' ? i.sustituto_id : (i.producto_asignado_id ?? i.producto_preferido_id)]).filter((x): x is string => !!x);
  const normales = usePreciosNormales(productoIds);

  const [ediciones, setEdiciones] = useState<Record<string, Edicion>>({});
  const [enviando, setEnviando] = useState(false);
  const [errorEnvio, setErrorEnvio] = useState<string | null>(null);
  const [resultado, setResultado] = useState<ResultadoCompra | 'sin-datos' | null>(null);

  const nombreTienda = (id: string) => tiendas.find((t) => t.id === id)?.nombre ?? 'Tienda';
  const volver = () => router.replace('/(tabs)/lista');

  function editar(id: string, cambio: Edicion) {
    setErrorEnvio(null);
    setEdiciones((e) => ({ ...e, [id]: { ...e[id], ...cambio } }));
  }

  // Tras el éxito la lista pasa a "cerrada": se muestra el resumen sin mirar la lista.
  if (resultado) {
    const r = resultado === 'sin-datos' ? null : resultado;
    return (
      <Screen>
        <EncabezadoSecundario titulo="Compra registrada" />
        <ScrollView contentContainerStyle={{ gap: 12, paddingBottom: 24 }} showsVerticalScrollIndicator={false}>
          <View className="gap-1 rounded-2xl bg-primary-tint p-5">
            <Text className="text-lg font-extrabold text-primary-dark">¡Listo, compra registrada!</Text>
            {r ? (
              <>
                <Text className="font-normal text-sm text-primary-dark">Total pagado</Text>
                <Text className="text-[28px] font-bold text-primary-dark">{formatearPrecio(r.total)}</Text>
                <Text className="font-normal text-sm text-primary-dark">
                  {r.compras === 1 ? 'En 1 tienda.' : `En ${r.compras} tiendas.`}
                </Text>
              </>
            ) : (
              <Text className="font-normal text-sm text-primary-dark">Tu compra quedó guardada.</Text>
            )}
          </View>
          {r ? (
            <View className="gap-1 rounded-2xl border-2 border-border bg-surface p-4">
              <Text className="text-base font-semibold text-ink">¿Y el ahorro?</Text>
              <Text className="font-normal text-sm text-ink">{textoAhorro(r.ahorro, r.tienda_referencia_id !== null)}</Text>
            </View>
          ) : null}
          <Text className="font-normal text-sm text-ink-muted">
            Tu lista quedó cerrada. Al agregar algo nuevo en Mi lista empiezas una lista nueva.
          </Text>
          <Button title="Volver a Mi lista" onPress={volver} />
        </ScrollView>
      </Screen>
    );
  }

  if (cargando) {
    return (
      <Screen>
        <EncabezadoSecundario titulo="Terminar compra" />
        <EstadoCarga />
      </Screen>
    );
  }
  if (error && !lista) {
    return (
      <Screen>
        <EncabezadoSecundario titulo="Terminar compra" />
        <EstadoError mensaje={error} onReintentar={refrescar} />
      </Screen>
    );
  }
  if (!lista || lista.id !== listaId) {
    return (
      <Screen>
        <EncabezadoSecundario titulo="Terminar compra" />
        <EstadoVacio
          emoji="✅"
          titulo="Esta lista ya no está abierta"
          descripcion="Puede que otra persona de tu hogar ya la haya terminado."
        >
          <Button title="Volver a Mi lista" onPress={volver} />
        </EstadoVacio>
      </Screen>
    );
  }
  if (items.length === 0) {
    return (
      <Screen>
        <EncabezadoSecundario titulo="Terminar compra" />
        <EstadoVacio
          emoji="🛒"
          titulo="Aún no marcas nada como comprado"
          descripcion="Marca lo que ya metiste al carrito y vuelve aquí para registrar la compra."
        >
          <Button title="Volver a Mi lista" onPress={volver} />
        </EstadoVacio>
      </Screen>
    );
  }

  const filas: { item: ItemLista; fila: FilaCompra; ed: Edicion }[] = items.map((item) => {
    const ed = ediciones[item.id] ?? {};
    const productoId = item.estado === 'sustituido' ? item.sustituto_id : (item.producto_asignado_id ?? item.producto_preferido_id);
    const tiendaId = ed.tiendaId ?? item.tienda_asignada_id;
    const normal = productoId && tiendaId ? (normales.precios.get(`${productoId}:${tiendaId}`) ?? null) : null;
    return { item, fila: armarFila(item, normal, ed), ed };
  });
  const soloFilas = filas.map((f) => f.fila);
  const { items: paraEnviar, fuera } = armarItemsRpc(soloFilas);
  const porTienda = totalesPorTienda(soloFilas);
  const total = totalCompra(soloFilas);

  // Secciones por tienda; lo que no tiene tienda va aparte, al final.
  const claves = [...new Set(filas.map((f) => f.fila.tiendaId ?? SIN_TIENDA))].sort((a, b) =>
    a === SIN_TIENDA ? 1 : b === SIN_TIENDA ? -1 : nombreTienda(a).localeCompare(nombreTienda(b), 'es')
  );

  async function confirmar() {
    if (!lista || enviando || paraEnviar.length === 0) return;
    setEnviando(true);
    setErrorEnvio(null);
    try {
      const { data, error: e } = await supabase.rpc('terminar_compra', { p_lista_id: lista.id, p_items: paraEnviar });
      if (e) {
        setErrorEnvio(mensajeErrorTerminar(e.message) ?? mensajeError(e));
        return;
      }
      const r = leerResultadoCompra(data);
      toast.success('¡Compra registrada!');
      setResultado(r ?? 'sin-datos');
    } catch (e) {
      setErrorEnvio(mensajeError(e, ERROR_GENERAL));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Screen>
      <EncabezadoSecundario titulo="Terminar compra" />
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ gap: 12, paddingBottom: 24 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Text className="font-normal text-sm text-ink-muted">
          Revisa lo que compraste. Si pagaste otro precio, cámbialo y el subtotal se ajusta.
        </Text>

        {claves.map((clave) => {
          const delaTienda = filas.filter((f) => (f.fila.tiendaId ?? SIN_TIENDA) === clave);
          const subtotal = porTienda.find((t) => t.tiendaId === clave)?.subtotal ?? null;
          return (
            <View key={clave} className="gap-3">
              <View className="flex-row items-center justify-between gap-2 pt-2">
                <Text className="flex-1 text-base font-bold text-primary-dark" numberOfLines={1}>
                  {clave === SIN_TIENDA ? 'Falta elegir la tienda' : nombreTienda(clave)}
                </Text>
                {subtotal !== null ? <Text className="text-sm font-bold text-ink">{formatearPrecio(subtotal)}</Text> : null}
              </View>

              {delaTienda.map(({ item, fila, ed }) => {
                const problema = problemaFila(fila);
                const producto = nombreProducto(item);
                return (
                  <View key={item.id} className="gap-3 rounded-2xl border-2 border-border bg-surface p-4">
                    <View className="gap-0.5">
                      <Text className="text-base font-semibold text-ink">{item.grupos_equivalencia?.nombre ?? 'Grupo sin nombre'}</Text>
                      <Text className="font-normal text-sm text-ink-muted">
                        {producto ?? 'Sin producto asignado'}
                        {fila.sustituido ? ' (sustituto)' : ''}
                      </Text>
                    </View>

                    {item.tienda_asignada_id === null ? (
                      <SelectorTienda
                        tiendas={tiendas.filter((t) => t.activa)}
                        valorId={ed.tiendaId ?? null}
                        onChange={(id) => editar(item.id, { tiendaId: id })}
                      />
                    ) : null}

                    <View className="flex-row gap-2">
                      <View className="flex-1">
                        <Field
                          label="Unidades"
                          keyboardType="number-pad"
                          maxLength={LIMITES.cantidadCaracteres}
                          value={ed.unidades ?? String(item.unidades_a_comprar ?? 1)}
                          onChangeText={(t) => editar(item.id, { unidades: filtrarCantidad(t, { decimales: false }) })}
                        />
                      </View>
                      <View className="flex-[1.4]">
                        <Field
                          label="Precio por unidad"
                          keyboardType="decimal-pad"
                          value={ed.precio ?? (fila.precioUnitario !== null ? numeroATexto(fila.precioUnitario) : '')}
                          placeholder="$"
                          maxLength={14}
                          onChangeText={(t) => editar(item.id, { precio: t.replace(/[^\d.,]/g, '') })}
                        />
                      </View>
                    </View>
                    <Field
                      label="Subtotal pagado"
                      keyboardType="decimal-pad"
                      value={ed.subtotal ?? (fila.subtotal !== null ? numeroATexto(fila.subtotal) : '')}
                      placeholder="$"
                      maxLength={14}
                      onChangeText={(t) => editar(item.id, { subtotal: t.replace(/[^\d.,]/g, '') })}
                    />
                    {fila.promocionId && ed.subtotal === undefined && ed.unidades === undefined && ed.precio === undefined ? (
                      <Text className="font-normal text-xs text-ink-muted">El subtotal ya trae la promoción.</Text>
                    ) : null}
                    {problema ? <Text className="font-normal text-xs text-error">{problema} Este producto no se registrará.</Text> : null}
                  </View>
                );
              })}
            </View>
          );
        })}

        {fuera.length > 0 ? (
          <View className="rounded-2xl border-2 border-accent bg-surface p-4">
            <Text className="font-normal text-sm text-ink">
              {fuera.length === 1
                ? '1 producto queda fuera de la compra porque le falta información.'
                : `${fuera.length} productos quedan fuera de la compra porque les falta información.`}{' '}
              Complétalos arriba si quieres registrarlos.
            </Text>
          </View>
        ) : null}

        <View className="gap-1 rounded-2xl bg-primary-tint p-4">
          {porTienda.length > 1
            ? porTienda.map((t) => (
                <View key={t.tiendaId} className="flex-row justify-between gap-2">
                  <Text className="flex-1 font-normal text-sm text-primary-dark" numberOfLines={1}>
                    {nombreTienda(t.tiendaId)}
                  </Text>
                  <Text className="text-sm font-semibold text-primary-dark">{formatearPrecio(t.subtotal)}</Text>
                </View>
              ))
            : null}
          <Text className="font-normal text-sm text-primary-dark">Total de tu compra</Text>
          <Text className="text-[24px] font-bold text-primary-dark">{formatearPrecio(total)}</Text>
        </View>

        {errorEnvio ? <Text className="font-normal text-sm text-error">{errorEnvio}</Text> : null}

        <Button
          title="Confirmar compra"
          onPress={confirmar}
          loading={enviando}
          disabled={paraEnviar.length === 0}
        />
        <Button title="Volver sin terminar" variant="ghost" disabled={enviando} onPress={volver} />
      </ScrollView>
    </Screen>
  );
}
