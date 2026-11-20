import { type ComponentRef, useRef, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { EncabezadoHogar } from '@/components/EncabezadoHogar';
import { FormularioItem } from '@/components/lista/FormularioItem';
import { TarjetaItem } from '@/components/lista/TarjetaItem';
import { esDeCompra } from '@/components/lista/terminarCompra';
import { AvisoRecarga, Button, EstadoCarga, EstadoError, EstadoVacio, Screen } from '@/components/ui';
import { exportarLista, textoCantidadItem, type DatosLista } from '@/lib/exportarLista';
import { formatearPrecio } from '@/lib/formato';
import { esUnidad, formatearPresentacion } from '@/components/productos/unidades';
import { useGrupos } from '@/hooks/useGrupos';
import {
  actualizarItem,
  agregarItem,
  cambiarEstadoItem,
  cerrarListaActiva,
  eliminarItem,
  useLista,
  type DatosItemLista,
  type EstadoItem,
  type ItemLista,
} from '@/hooks/useLista';
import { ERROR_GENERAL, type Resultado } from '@/lib/errores';
import { rutas } from '@/lib/rutas';
import { useAuth } from '@/providers/AuthProvider';
import { useToast } from '@/providers/ToastProvider';

type Seccion = { clave: string; titulo: string | null; subtotal: number | null; items: ItemLista[] };

/**
 * Sin escenario aplicado: una sola sección sin título (la lista se ve como siempre).
 * Con escenario: una sección por tienda asignada (con su subtotal) y, al final, lo que aún no tiene tienda.
 */
function armarSecciones(items: ItemLista[]): Seccion[] {
  const porTienda = new Map<string, Seccion>();
  const sinAsignar: ItemLista[] = [];
  for (const i of items) {
    if (i.tienda_asignada_id === null) {
      sinAsignar.push(i);
      continue;
    }
    const sec = porTienda.get(i.tienda_asignada_id) ?? {
      clave: i.tienda_asignada_id,
      titulo: i.tienda_asignada?.nombre ?? 'Tienda',
      subtotal: 0,
      items: [],
    };
    sec.items.push(i);
    sec.subtotal = (sec.subtotal ?? 0) + (i.precio_estimado ?? 0);
    porTienda.set(i.tienda_asignada_id, sec);
  }
  if (porTienda.size === 0) return [{ clave: 'todos', titulo: null, subtotal: null, items: sinAsignar }];
  const secciones = [...porTienda.values()].sort((a, b) => (a.titulo ?? '').localeCompare(b.titulo ?? '', 'es'));
  if (sinAsignar.length > 0) secciones.push({ clave: 'sin-asignar', titulo: 'Sin tienda asignada', subtotal: null, items: sinAsignar });
  return secciones;
}

export default function MiLista() {
  const router = useRouter();
  const toast = useToast();
  const { hogarActivo, session } = useAuth();
  const { lista, items, cargando, error, refrescar } = useLista();
  const { grupos, cargando: cargandoGrupos } = useGrupos();

  const [agregando, setAgregando] = useState(false);
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [quitandoId, setQuitandoId] = useState<string | null>(null);
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const [confirmandoNueva, setConfirmandoNueva] = useState(false);
  const [empezandoNueva, setEmpezandoNueva] = useState(false);
  const [exportando, setExportando] = useState(false);

  async function agregar(datos: DatosItemLista): Promise<Resultado<unknown>> {
    if (!hogarActivo?.id) return { ok: false, error: ERROR_GENERAL };
    const r = await agregarItem(hogarActivo.id, lista?.id ?? null, datos);
    if (!r.ok) {
      toast.error(r.error);
      return r;
    }
    toast.success('¡Agregado a tu lista!');
    setAgregando(false);
    await refrescar();
    return r;
  }

  async function editar(item: ItemLista, datos: DatosItemLista): Promise<Resultado<unknown>> {
    const r = await actualizarItem(item, datos);
    if (!r.ok) {
      toast.error(r.error);
      return r;
    }
    toast.success('¡Cambios guardados!');
    setEditandoId(null);
    await refrescar();
    return r;
  }

  async function quitar(id: string) {
    setQuitandoId(id);
    const r = await eliminarItem(id);
    setQuitandoId(null);
    if (!r.ok) {
      toast.error(r.error);
      return;
    }
    toast.success('Quitado de tu lista');
    await refrescar();
  }

  async function empezarListaNueva() {
    if (!hogarActivo?.id) return;
    setEmpezandoNueva(true);
    const r = await cerrarListaActiva(hogarActivo.id);
    setEmpezandoNueva(false);
    if (!r.ok) {
      toast.error(r.error);
      return;
    }
    setConfirmandoNueva(false);
    setAgregando(false);
    setEditandoId(null);
    toast.success('¡Listo! Ya tienes una lista nueva.');
    await refrescar();
  }

  async function compartirLista(secciones: Seccion[], total: number | null) {
    const datos: DatosLista = {
      hogar: hogarActivo?.nombre ?? '',
      fecha: new Date(),
      total,
      secciones: secciones.map((s) => ({
        titulo: s.titulo,
        subtotal: s.subtotal,
        items: s.items.map((i) => {
          const a = i.producto_asignado;
          const asignado = i.tienda_asignada_id !== null;
          return {
            nombre: i.grupos_equivalencia?.nombre ?? 'Grupo sin nombre',
            cantidad: textoCantidadItem(i.cantidad, i.unidad),
            comprar:
              asignado && a
                ? [a.marca, a.nombre, formatearPresentacion(a.cantidad, a.unidad)].filter(Boolean).join(' · ')
                : null,
            precio: asignado ? i.precio_estimado : null,
          };
        }),
      })),
    };
    setExportando(true);
    const error = await exportarLista(datos);
    setExportando(false);
    if (error) toast.error(error);
  }

  async function usarSustituto(item: ItemLista, productoId: string) {
    const r = await actualizarItem(item, {
      grupo_id: item.grupo_id,
      cantidad: item.cantidad,
      unidad: item.unidad !== null && esUnidad(item.unidad) ? item.unidad : null,
      producto_preferido_id: productoId,
    });
    if (!r.ok) {
      toast.error(r.error);
      return;
    }
    toast.success('¡Listo! Cambiamos tu producto preferido.');
    await refrescar();
  }

  async function marcar(item: ItemLista, estado: EstadoItem, sustitutoId?: string) {
    const r = await cambiarEstadoItem(item.id, estado, sustitutoId ?? null);
    if (!r.ok) {
      toast.error(r.error);
      return;
    }
    await refrescar();
  }

  if (cargando) {
    return (
      <Screen>
        <EncabezadoHogar titulo="Mi lista" />
        <EstadoCarga />
      </Screen>
    );
  }
  if (error && items.length === 0 && !lista) {
    return (
      <Screen>
        <EncabezadoHogar titulo="Mi lista" />
        <EstadoError mensaje={error} onReintentar={refrescar} />
      </Screen>
    );
  }

  const formularioClave = hogarActivo?.id ?? 'sin-hogar';
  const sinItems = items.length === 0;
  const asignados = items.filter((i) => i.tienda_asignada_id !== null);
  const hayAsignados = asignados.length > 0;
  const totalEstimado = asignados.reduce((n, i) => n + (i.precio_estimado ?? 0), 0);
  const secciones = armarSecciones(items);
  const comprados = items.filter(esDeCompra).length;

  const renderItem = (item: ItemLista) =>
    editandoId === item.id ? (
      <FormularioItem
        key={`${formularioClave}:${item.id}`}
        inicial={item}
        existentes={items}
        textoBoton="Guardar cambios"
        onGuardar={(datos) => editar(item, datos)}
        onCancelar={() => setEditandoId(null)}
      />
    ) : (
      <TarjetaItem
        key={item.id}
        item={item}
        usuarioId={session?.user.id ?? null}
        ocupado={quitandoId === item.id}
        onEditar={() => {
          setAgregando(false);
          setEditandoId(item.id);
        }}
        onEliminar={() => quitar(item.id)}
        onUsarSustituto={(productoId) => usarSustituto(item, productoId)}
        onCambiarEstado={(estado, sustitutoId) => marcar(item, estado, sustitutoId)}
      />
    );

  return (
    <Screen>
      <EncabezadoHogar titulo="Mi lista" />

      {sinItems && !agregando ? (
        <EstadoVacio
          emoji="🧺"
          titulo="Tu lista está vacía"
          descripcion={
            !cargandoGrupos && grupos.length === 0
              ? 'Para empezar, crea un grupo como "Arroz blanco". Con él dices qué necesitas, sin escoger una marca.'
              : 'Agrega lo que necesitas, como "Arroz blanco – 2 kg", y más adelante te ayudamos a comprarlo al mejor precio.'
          }
        >
          <View className="gap-2">
            <Button
              title={!cargandoGrupos && grupos.length === 0 ? 'Crear mi primer grupo' : 'Agregar a mi lista'}
              onPress={() => setAgregando(true)}
            />
            {!cargandoGrupos && grupos.length === 0 ? (
              <Button title="Registrar un producto" variant="secondary" onPress={() => router.push('/productos/nuevo')} />
            ) : null}
          </View>
        </EstadoVacio>
      ) : (
        <ScrollView
          ref={scrollRef}
          // La confirmación de lista nueva sale al final: se baja para que se vea.
          onContentSizeChange={() => {
            if (confirmandoNueva) scrollRef.current?.scrollToEnd({ animated: true });
          }}
          className="flex-1"
          contentContainerStyle={{ gap: 12, paddingBottom: 24 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {error ? <AvisoRecarga mensaje={error} onReintentar={refrescar} /> : null}

          {!sinItems && comprados > 0 ? (
            <Text className="font-normal text-sm text-ink-muted">
              {comprados} de {items.length} {items.length === 1 ? 'listo' : 'listos'}. Lo que marque cualquiera de tu hogar se ve aquí al instante.
            </Text>
          ) : null}

          {hayAsignados ? (
            <View className="gap-0.5 rounded-2xl bg-primary-tint p-4">
              <Text className="font-normal text-sm text-primary-dark">Total estimado de tu compra</Text>
              <Text className="text-[24px] font-bold text-primary-dark">{formatearPrecio(totalEstimado)}</Text>
            </View>
          ) : null}

          {secciones.map((sec) => (
            <View key={sec.clave} className="gap-3">
              {sec.titulo ? (
                <View className="flex-row items-center justify-between gap-2 pt-2">
                  <Text className="flex-1 text-base font-bold text-primary-dark" numberOfLines={1}>
                    {sec.titulo}
                  </Text>
                  {sec.subtotal !== null ? (
                    <Text className="text-sm font-bold text-ink">{formatearPrecio(sec.subtotal)}</Text>
                  ) : null}
                </View>
              ) : null}
              {sec.items.map(renderItem)}
            </View>
          ))}

          {agregando ? (
            <FormularioItem
              key={`${formularioClave}:nuevo`}
              existentes={items}
              textoBoton="Agregar a mi lista"
              onGuardar={agregar}
              onCancelar={() => setAgregando(false)}
            />
          ) : (
            <Button
              title="+ Agregar a mi lista"
              variant="secondary"
              onPress={() => {
                setEditandoId(null);
                setAgregando(true);
              }}
            />
          )}

          {lista && comprados > 0 ? (
            <View className="mt-2">
              <Button title="Terminar compra" onPress={() => router.push(rutas.terminarCompra(lista.id))} />
            </View>
          ) : null}

          {!sinItems ? (
            <View className={lista && comprados > 0 ? '' : 'mt-2'}>
              <Button
                title="Optimizar mi lista"
                variant={comprados > 0 ? 'secondary' : 'primary'}
                onPress={() => router.push('/optimizar')}
              />
            </View>
          ) : null}

          {!sinItems ? (
            <Button
              title="Compartir o imprimir lista"
              variant="secondary"
              loading={exportando}
              onPress={() => compartirLista(secciones, hayAsignados ? totalEstimado : null)}
            />
          ) : null}

          {!sinItems && confirmandoNueva ? (
            <View className="gap-2 rounded-2xl border-2 border-border bg-surface p-4">
              <Text className="text-base font-bold text-primary-dark">¿Empezar una lista nueva?</Text>
              <Text className="font-normal text-sm text-ink-muted">
                Tu lista actual se cierra y quedas con una vacía. Tus tiendas, productos y precios no cambian.
              </Text>
              <Button title="Sí, empezar de nuevo" onPress={empezarListaNueva} loading={empezandoNueva} />
              <Button
                title="Cancelar"
                variant="ghost"
                disabled={empezandoNueva}
                onPress={() => setConfirmandoNueva(false)}
              />
            </View>
          ) : !sinItems ? (
            <Button title="Empezar una lista nueva" variant="ghost" onPress={() => setConfirmandoNueva(true)} />
          ) : null}
        </ScrollView>
      )}
    </Screen>
  );
}
