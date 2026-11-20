import { Text, View } from 'react-native';

import { Opcion } from '@/components/productos/Opcion';
import { formatearPresentacion } from '@/components/productos/unidades';
import { Button } from '@/components/ui';
import { useProductos } from '@/hooks/useProductos';

type Props = {
  grupoId: string;
  /** Productos que no tiene sentido ofrecer (el que se iba a comprar). */
  excluirIds?: (string | null)[];
  ocupado?: boolean;
  onElegir: (productoId: string) => void;
  onCancelar: () => void;
};

/** "Compré otro": productos del mismo grupo de equivalencia para sustituir el de la lista. */
export function SelectorSustituto({ grupoId, excluirIds = [], ocupado, onElegir, onCancelar }: Props) {
  const { productos, cargando, error } = useProductos({ grupoId });
  const opciones = productos.filter((p) => !excluirIds.includes(p.id));

  return (
    <View className="gap-2 rounded-xl border-2 border-border bg-surface p-3">
      <Text className="text-sm font-semibold text-ink">¿Qué compraste en su lugar?</Text>
      {cargando ? (
        <Text className="font-normal text-sm text-ink-muted">Buscando productos del mismo grupo...</Text>
      ) : error ? (
        <Text className="font-normal text-sm text-error">{error}</Text>
      ) : opciones.length === 0 ? (
        <Text className="font-normal text-sm text-ink-muted">
          No tienes otros productos en este grupo. Registra el que compraste y vuelve a intentarlo.
        </Text>
      ) : (
        <View className="flex-row flex-wrap gap-2">
          {opciones.map((p) => (
            <Opcion
              key={p.id}
              texto={[p.marca, p.nombre, formatearPresentacion(p.cantidad, p.unidad)].filter(Boolean).join(' · ')}
              activa={false}
              disabled={ocupado}
              onPress={() => onElegir(p.id)}
            />
          ))}
        </View>
      )}
      <Button title="Cancelar" variant="ghost" disabled={ocupado} onPress={onCancelar} />
    </View>
  );
}
