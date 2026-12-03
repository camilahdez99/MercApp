import { useState } from 'react';
import { Text, View } from 'react-native';

import { Opcion } from '@/components/productos/Opcion';
import { SelectorGrupo } from '@/components/productos/SelectorGrupo';
import {
  esTipoMedida,
  formatearPresentacion,
  leerCantidad,
  UNIDADES_POR_TIPO,
} from '@/components/productos/unidades';
import { Button, Field } from '@/components/ui';
import type { DatosItemLista, ItemLista } from '@/hooks/useLista';
import { useProductos } from '@/hooks/useProductos';
import type { Resultado } from '@/lib/errores';
import { filtrarCantidad, LIMITES, validarCantidadLista } from '@/lib/validacion';
import type { Unidad } from '@/types/database.types';
import type { Grupo } from '@/types/dominio';

type Props = {
  /** Ítem que se edita; sin él, es una necesidad nueva. */
  inicial?: ItemLista;
  /** Para una necesidad nueva que ya trae grupo (y, si se sabe, producto preferido), como al venir del comparador. */
  valoresIniciales?: { grupo: { id: string; nombre: string; tipo: string }; productoId: string | null };
  /** Ítems que ya están en la lista, para avisar si el grupo se repite. */
  existentes: ItemLista[];
  textoBoton: string;
  onGuardar: (datos: DatosItemLista) => Promise<Resultado<unknown>>;
  onCancelar: () => void;
};

function textoCantidad(n: number): string {
  return String(n).replace('.', ',');
}

/** Agregar o editar una necesidad: grupo, cantidad y unidad opcionales, producto preferido opcional. */
export function FormularioItem({ inicial, valoresIniciales, existentes, textoBoton, onGuardar, onCancelar }: Props) {
  const [grupo, setGrupo] = useState<{ id: string; nombre: string; tipo: string } | null>(
    inicial?.grupos_equivalencia
      ? { id: inicial.grupo_id, nombre: inicial.grupos_equivalencia.nombre, tipo: inicial.grupos_equivalencia.tipo_medida }
      : (valoresIniciales?.grupo ?? null)
  );
  const [cantidad, setCantidad] = useState(inicial ? textoCantidad(inicial.cantidad) : '');
  const [unidad, setUnidad] = useState<Unidad | null>((inicial?.unidad as Unidad | null) ?? null);
  const [productoId, setProductoId] = useState<string | null>(inicial?.producto_preferido_id ?? valoresIniciales?.productoId ?? null);
  const [guardando, setGuardando] = useState(false);
  const [errorGrupo, setErrorGrupo] = useState<string | null>(null);
  const [errorCantidad, setErrorCantidad] = useState<string | null>(null);
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);

  const { productos, cargando: cargandoProductos, error: errorProductos, refrescar: refrescarProductos } = useProductos({
    grupoId: grupo?.id,
  });

  const unidades = grupo && esTipoMedida(grupo.tipo) ? UNIDADES_POR_TIPO[grupo.tipo] : [];
  const repetido = grupo ? existentes.some((i) => i.grupo_id === grupo.id && i.id !== inicial?.id) : false;

  function elegirGrupo(g: Grupo) {
    if (g.id !== grupo?.id) {
      // La unidad y el producto dependen del grupo: se limpian al cambiarlo.
      setUnidad(null);
      setProductoId(null);
    }
    setGrupo({ id: g.id, nombre: g.nombre, tipo: g.tipo_medida });
    setErrorGrupo(null);
  }

  async function guardar() {
    setErrorGeneral(null);
    if (!grupo) return setErrorGrupo('Elige qué necesitas, por ejemplo "Arroz blanco".');

    const texto = cantidad.trim();
    let valor = 1;
    if (texto) {
      const leida = leerCantidad(texto);
      if (leida === null) return setErrorCantidad('Escribe una cantidad mayor que cero, por ejemplo 2 o 1,5.');
      const errLista = validarCantidadLista(leida);
      if (errLista) return setErrorCantidad(errLista);
      valor = leida;
    } else if (unidad) {
      return setErrorCantidad(`Escribe cuántos ${unidad} necesitas, o quita la unidad.`);
    }
    if (!unidad && !Number.isInteger(valor)) {
      return setErrorCantidad('Sin unidad se cuentan empaques: escribe un número entero, o elige una unidad.');
    }
    setErrorCantidad(null);

    setGuardando(true);
    const r = await onGuardar({
      grupo_id: grupo.id,
      cantidad: valor,
      unidad,
      producto_preferido_id: productoId,
    });
    setGuardando(false);
    // Si falla, se queda todo lo escrito para reintentar (TRD §7).
    if (!r.ok) setErrorGeneral(r.error);
  }

  return (
    <View className="gap-4 rounded-2xl border-2 border-border bg-surface p-4">
      <Text className="text-base font-semibold text-ink">{inicial ? 'Editar necesidad' : 'Agregar a tu lista'}</Text>

      <SelectorGrupo valorId={grupo?.id ?? null} onChange={elegirGrupo} error={errorGrupo} />
      {repetido ? (
        <Text className="font-normal text-xs text-accent">
          Ya tienes "{grupo?.nombre}" en tu lista. Puedes agregarlo otra vez, o editar el que ya está.
        </Text>
      ) : null}

      <View className="gap-1.5">
        <Field
          label="Cantidad (opcional)"
          value={cantidad}
          onChangeText={(t) => {
            setCantidad(filtrarCantidad(t));
            setErrorCantidad(null);
          }}
          placeholder="Ej. 2"
          keyboardType="decimal-pad"
          maxLength={LIMITES.cantidadCaracteres}
          error={errorCantidad}
        />
        <Text className="font-normal text-xs text-ink-muted">Si la dejas vacía, contamos 1 empaque.</Text>
      </View>

      <View className="gap-1.5">
        <Text className="text-sm font-medium text-ink">Unidad (opcional)</Text>
        {grupo ? (
          <View className="flex-row flex-wrap gap-2">
            <Opcion texto="Empaques" activa={unidad === null} onPress={() => setUnidad(null)} />
            {unidades.map((u) => (
              <Opcion key={u} texto={u} activa={unidad === u} onPress={() => setUnidad(u)} />
            ))}
          </View>
        ) : (
          <Text className="font-normal text-sm text-ink-muted">Primero elige qué necesitas.</Text>
        )}
      </View>

      <View className="gap-1.5">
        <Text className="text-sm font-medium text-ink">Producto preferido (opcional)</Text>
        {!grupo ? (
          <Text className="font-normal text-sm text-ink-muted">Primero elige qué necesitas.</Text>
        ) : cargandoProductos ? (
          <Text className="font-normal text-sm text-ink-muted">Cargando productos...</Text>
        ) : errorProductos && productos.length === 0 ? (
          <View className="gap-2">
            <Text className="font-normal text-sm text-error">{errorProductos}</Text>
            <Button title="Reintentar" variant="secondary" onPress={refrescarProductos} />
          </View>
        ) : productos.length === 0 ? (
          <Text className="font-normal text-sm text-ink-muted">Este grupo aún no tiene productos. Así elegimos el mejor por ti.</Text>
        ) : (
          <View className="flex-row flex-wrap gap-2">
            <Opcion texto="Cualquiera" activa={productoId === null} onPress={() => setProductoId(null)} />
            {productos.map((p) => (
              <Opcion
                key={p.id}
                texto={[p.marca, p.nombre, formatearPresentacion(p.cantidad, p.unidad)].filter(Boolean).join(' · ')}
                activa={productoId === p.id}
                onPress={() => setProductoId(p.id)}
              />
            ))}
          </View>
        )}
      </View>

      {errorGeneral ? <Text className="font-normal text-sm text-error">{errorGeneral}</Text> : null}
      <Button title={textoBoton} loading={guardando} onPress={guardar} />
      <Button title="Cancelar" variant="ghost" disabled={guardando} onPress={onCancelar} />
    </View>
  );
}
