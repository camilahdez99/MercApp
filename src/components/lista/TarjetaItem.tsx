import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { SelectorSustituto } from '@/components/lista/SelectorSustituto';
import { SugerenciaPreferido } from '@/components/lista/SugerenciaPreferido';
import { textoPromo } from '@/components/lista/promo';
import { Opcion } from '@/components/productos/Opcion';
import { formatearPresentacion } from '@/components/productos/unidades';
import { Button } from '@/components/ui';
import type { EstadoItem, ItemLista } from '@/hooks/useLista';
import { formatearPrecio } from '@/lib/formato';
import { colors } from '@/theme/colors';

function textoCantidad(item: ItemLista): string {
  if (item.unidad) return formatearPresentacion(item.cantidad, item.unidad);
  const n = String(item.cantidad).replace('.', ',');
  return `${n} ${item.cantidad === 1 ? 'empaque' : 'empaques'}`;
}

function describir(p: { nombre: string; marca: string | null; cantidad: number; unidad: string }): string {
  return [p.marca, p.nombre, formatearPresentacion(p.cantidad, p.unidad)].filter(Boolean).join(' · ');
}

type Props = {
  item: ItemLista;
  ocupado: boolean;
  /** Usuario que está viendo la lista, para decir "tú" en vez de su nombre. */
  usuarioId?: string | null;
  onEditar: () => void;
  onEliminar: () => void;
  /** Cambia el producto preferido por una alternativa más barata del mismo grupo. */
  onUsarSustituto?: (productoId: string) => Promise<void>;
  /** Marca el ítem (comprado, no disponible, sustituido...). La pantalla muestra el aviso y recarga. */
  onCambiarEstado?: (estado: EstadoItem, sustitutoId?: string) => Promise<void>;
};

const ETIQUETA_ESTADO: Record<EstadoItem, string> = {
  pendiente: 'Pendiente',
  comprado: 'Comprado',
  no_disponible: 'No estaba disponible',
  sustituido: 'Sustituido',
};

function IconoEstado({ estado }: { estado: EstadoItem }) {
  if (estado === 'comprado') return <Ionicons name="checkmark-circle" size={30} color={colors.primary} />;
  if (estado === 'sustituido') return <Ionicons name="swap-horizontal-outline" size={28} color={colors.accent} />;
  if (estado === 'no_disponible') return <Ionicons name="close-circle-outline" size={30} color={colors.error} />;
  return <Ionicons name="ellipse-outline" size={30} color={colors.inkMuted} />;
}

/** Una necesidad de la lista. Quitarla se confirma aquí mismo, en dos pasos (sin Alert). */
export function TarjetaItem({ item, ocupado, usuarioId, onEditar, onEliminar, onUsarSustituto, onCambiarEstado }: Props) {
  const [confirmando, setConfirmando] = useState(false);
  const [sustituyendo, setSustituyendo] = useState(false);
  const [cambiando, setCambiando] = useState(false);
  const estado = item.estado as EstadoItem;
  const pendiente = estado === 'pendiente';
  const hecho = estado === 'comprado' || estado === 'sustituido';
  const bloqueado = ocupado || cambiando;

  const p = item.producto_preferido;
  const preferido = p ? describir(p) : null;

  const a = item.producto_asignado;
  const asignado = item.tienda_asignada_id !== null && a ? describir(a) : null;
  const unidades = item.unidades_a_comprar;
  const promo = item.promocion_id !== null ? textoPromo(item.promocion) : null;

  const quien = item.actualizado_por
    ? item.actualizado_por === usuarioId
      ? 'tú'
      : (item.actualizador?.nombre ?? null)
    : null;

  async function cambiar(nuevo: EstadoItem, sustitutoId?: string) {
    if (!onCambiarEstado) return;
    setCambiando(true);
    await onCambiarEstado(nuevo, sustitutoId);
    setCambiando(false);
    setSustituyendo(false);
  }

  return (
    <View className="gap-3 rounded-2xl border-2 border-border bg-surface p-4">
      <View className="flex-row items-start gap-3">
        {onCambiarEstado ? (
          <Pressable
            onPress={() => cambiar(pendiente ? 'comprado' : 'pendiente')}
            disabled={bloqueado}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={pendiente ? 'Marcar como comprado' : 'Deshacer: volver a pendiente'}
            className={`mt-0.5 ${bloqueado ? 'opacity-50' : 'active:opacity-70'}`}
          >
            <IconoEstado estado={estado} />
          </Pressable>
        ) : null}

        <View className={`flex-1 gap-0.5 ${pendiente ? '' : 'opacity-60'}`}>
          <Text className={`text-base font-semibold text-ink ${hecho ? 'line-through' : ''}`}>
            {item.grupos_equivalencia?.nombre ?? 'Grupo sin nombre'}
          </Text>
          <Text className="font-normal text-sm text-ink-muted">{textoCantidad(item)}</Text>
          {preferido ? <Text className="font-normal text-xs text-primary">Preferido: {preferido}</Text> : null}
          {estado === 'sustituido' && item.sustituto ? (
            <Text className="text-xs font-semibold text-ink">Compraste en su lugar: {describir(item.sustituto)}</Text>
          ) : null}
          {!pendiente ? (
            <Text className="font-normal text-xs text-ink-muted">
              {ETIQUETA_ESTADO[estado]}
              {quien ? (quien === 'tú' ? ' · lo marcaste tú' : ` · lo marcó ${quien}`) : ''}
            </Text>
          ) : null}
        </View>
      </View>

      {promo ? (
        <View className="flex-row">
          <View className="flex-row items-center gap-1 rounded-full bg-accent px-3 py-1">
            <Ionicons name="pricetag" size={13} color={colors.ink} />
            <Text className="text-xs font-bold text-ink">{promo}</Text>
          </View>
        </View>
      ) : null}

      {asignado ? (
        <View
          className={`flex-row items-start justify-between gap-3 rounded-xl bg-primary-tint px-3 py-2 ${
            pendiente ? '' : 'opacity-60'
          }`}
        >
          <View className="flex-1 gap-0.5">
            <Text className="text-sm font-semibold text-primary-dark">Comprar: {asignado}</Text>
            {unidades !== null ? (
              <Text className="font-normal text-xs text-primary-dark">{unidades === 1 ? '1 paquete' : `${unidades} paquetes`}</Text>
            ) : null}
          </View>
          {item.precio_estimado !== null ? (
            <Text className="text-sm font-bold text-primary-dark">{formatearPrecio(item.precio_estimado)}</Text>
          ) : null}
        </View>
      ) : null}

      {pendiente && onUsarSustituto && item.producto_preferido_id && !confirmando ? (
        <SugerenciaPreferido item={item} onUsar={onUsarSustituto} />
      ) : null}

      {onCambiarEstado && pendiente && !confirmando && !sustituyendo ? (
        <View className="flex-row flex-wrap gap-2">
          <Opcion texto="No estaba disponible" activa={false} disabled={bloqueado} onPress={() => cambiar('no_disponible')} />
          <Opcion texto="Compré otro" activa={false} disabled={bloqueado} onPress={() => setSustituyendo(true)} />
        </View>
      ) : null}

      {sustituyendo ? (
        <SelectorSustituto
          grupoId={item.grupo_id}
          excluirIds={[item.producto_asignado_id, item.producto_preferido_id]}
          ocupado={bloqueado}
          onElegir={(id) => cambiar('sustituido', id)}
          onCancelar={() => setSustituyendo(false)}
        />
      ) : null}

      {confirmando ? (
        <View className="gap-2">
          <Text className="font-normal text-sm text-ink">¿Quitar esto de tu lista?</Text>
          <Button title="Sí, quitar" onPress={onEliminar} loading={ocupado} />
          <Button title="Cancelar" variant="ghost" disabled={ocupado} onPress={() => setConfirmando(false)} />
        </View>
      ) : sustituyendo ? null : (
        <View className="flex-row gap-2">
          {pendiente ? (
            <View className="flex-1">
              <Button title="Editar" variant="secondary" disabled={bloqueado} onPress={onEditar} />
            </View>
          ) : onCambiarEstado ? (
            <View className="flex-1">
              <Button title="Deshacer" variant="secondary" disabled={bloqueado} onPress={() => cambiar('pendiente')} />
            </View>
          ) : null}
          <View className="flex-1">
            <Button title="Quitar" variant="ghost" disabled={bloqueado} onPress={() => setConfirmando(true)} />
          </View>
        </View>
      )}
    </View>
  );
}
