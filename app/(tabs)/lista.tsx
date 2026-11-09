import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { EncabezadoHogar } from '@/components/EncabezadoHogar';
import { FormularioItem } from '@/components/lista/FormularioItem';
import { TarjetaItem } from '@/components/lista/TarjetaItem';
import { AvisoRecarga, Button, EstadoCarga, EstadoError, EstadoVacio, Screen } from '@/components/ui';
import { esUnidad } from '@/components/productos/unidades';
import { useGrupos } from '@/hooks/useGrupos';
import { actualizarItem, agregarItem, eliminarItem, useLista, type DatosItemLista, type ItemLista } from '@/hooks/useLista';
import { ERROR_GENERAL, type Resultado } from '@/lib/errores';
import { useAuth } from '@/providers/AuthProvider';
import { useToast } from '@/providers/ToastProvider';

export default function MiLista() {
  const router = useRouter();
  const toast = useToast();
  const { hogarActivo } = useAuth();
  const { lista, items, cargando, error, refrescar } = useLista();
  const { grupos, cargando: cargandoGrupos } = useGrupos();

  const [agregando, setAgregando] = useState(false);
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [quitandoId, setQuitandoId] = useState<string | null>(null);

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

  async function editar(id: string, datos: DatosItemLista): Promise<Resultado<unknown>> {
    const r = await actualizarItem(id, datos);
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

  async function usarSustituto(item: ItemLista, productoId: string) {
    const r = await actualizarItem(item.id, {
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

  const sinItems = items.length === 0;
  const formularioClave = hogarActivo?.id ?? 'sin-hogar';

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
          className="flex-1"
          contentContainerStyle={{ gap: 12, paddingBottom: 24 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {error ? <AvisoRecarga mensaje={error} onReintentar={refrescar} /> : null}

          {items.map((item) =>
            editandoId === item.id ? (
              <FormularioItem
                key={`${formularioClave}:${item.id}`}
                inicial={item}
                existentes={items}
                textoBoton="Guardar cambios"
                onGuardar={(datos) => editar(item.id, datos)}
                onCancelar={() => setEditandoId(null)}
              />
            ) : (
              <TarjetaItem
                key={item.id}
                item={item}
                ocupado={quitandoId === item.id}
                onEditar={() => {
                  setAgregando(false);
                  setEditandoId(item.id);
                }}
                onEliminar={() => quitar(item.id)}
                onUsarSustituto={(productoId) => usarSustituto(item, productoId)}
              />
            )
          )}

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

          {!sinItems ? (
            <View className="mt-2">
              <Button title="Optimizar mi lista" onPress={() => router.push('/optimizar')} />
            </View>
          ) : null}
        </ScrollView>
      )}
    </Screen>
  );
}
