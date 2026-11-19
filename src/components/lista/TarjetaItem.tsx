import { useState } from 'react';
import { Text, View } from 'react-native';

import { SugerenciaPreferido } from '@/components/lista/SugerenciaPreferido';
import { formatearPresentacion } from '@/components/productos/unidades';
import { Button } from '@/components/ui';
import type { ItemLista } from '@/hooks/useLista';
import { formatearPrecio } from '@/lib/formato';

function textoCantidad(item: ItemLista): string {
  if (item.unidad) return formatearPresentacion(item.cantidad, item.unidad);
  const n = String(item.cantidad).replace('.', ',');
  return `${n} ${item.cantidad === 1 ? 'empaque' : 'empaques'}`;
}

type Props = {
  item: ItemLista;
  ocupado: boolean;
  onEditar: () => void;
  onEliminar: () => void;
  /** Cambia el producto preferido por una alternativa más barata del mismo grupo. */
  onUsarSustituto?: (productoId: string) => Promise<void>;
};

/** Una necesidad de la lista. Quitarla se confirma aquí mismo, en dos pasos (sin Alert). */
export function TarjetaItem({ item, ocupado, onEditar, onEliminar, onUsarSustituto }: Props) {
  const [confirmando, setConfirmando] = useState(false);
  const p = item.producto_preferido;
  const preferido = p
    ? [p.marca, p.nombre, formatearPresentacion(p.cantidad, p.unidad)].filter(Boolean).join(' · ')
    : null;

  const a = item.producto_asignado;
  const asignado =
    item.tienda_asignada_id !== null && a
      ? [a.marca, a.nombre, formatearPresentacion(a.cantidad, a.unidad)].filter(Boolean).join(' · ')
      : null;
  const unidades = item.unidades_a_comprar;

  return (
    <View className="gap-3 rounded-2xl border-2 border-border bg-surface p-4">
      <View className="gap-0.5">
        <Text className="text-base font-semibold text-ink">{item.grupos_equivalencia?.nombre ?? 'Grupo sin nombre'}</Text>
        <Text className="font-normal text-sm text-ink-muted">{textoCantidad(item)}</Text>
        {preferido ? <Text className="font-normal text-xs text-primary">Preferido: {preferido}</Text> : null}
      </View>

      {asignado ? (
        <View className="flex-row items-start justify-between gap-3 rounded-xl bg-primary-tint px-3 py-2">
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

      {onUsarSustituto && item.producto_preferido_id && !confirmando ? (
        <SugerenciaPreferido item={item} onUsar={onUsarSustituto} />
      ) : null}

      {confirmando ? (
        <View className="gap-2">
          <Text className="font-normal text-sm text-ink">¿Quitar esto de tu lista?</Text>
          <Button title="Sí, quitar" onPress={onEliminar} loading={ocupado} />
          <Button title="Cancelar" variant="ghost" disabled={ocupado} onPress={() => setConfirmando(false)} />
        </View>
      ) : (
        <View className="flex-row gap-2">
          <View className="flex-1">
            <Button title="Editar" variant="secondary" disabled={ocupado} onPress={onEditar} />
          </View>
          <View className="flex-1">
            <Button title="Quitar" variant="ghost" disabled={ocupado} onPress={() => setConfirmando(true)} />
          </View>
        </View>
      )}
    </View>
  );
}
