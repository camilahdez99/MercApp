import { useState } from 'react';
import { Text, View } from 'react-native';

import { Button } from '@/components/ui';

type Props = {
  activa: boolean;
  ocupado: boolean;
  onEliminar: () => void;
  onDesactivar: () => void;
};

/** Eliminar en dos pasos, dentro de la pantalla (sin Alert). */
export function EliminarTienda({ activa, ocupado, onEliminar, onDesactivar }: Props) {
  const [confirmando, setConfirmando] = useState(false);

  if (!confirmando) {
    return <Button title="Eliminar tienda" variant="ghost" onPress={() => setConfirmando(true)} />;
  }

  return (
    <View className="gap-3 rounded-2xl border-2 border-error bg-surface p-4">
      <Text className="text-base font-semibold text-ink">¿Eliminar esta tienda?</Text>
      <Text className="font-normal text-sm text-ink-muted">
        Se borrarán también todos sus precios y promociones. Esto no se puede deshacer.
      </Text>
      {activa ? (
        <>
          <Text className="font-normal text-sm text-ink-muted">
            Si solo quieres dejar de verla en las comparaciones, puedes desactivarla y conservar sus datos.
          </Text>
          <Button title="Mejor desactivarla" variant="secondary" onPress={onDesactivar} disabled={ocupado} />
        </>
      ) : null}
      <Button title="Sí, eliminar" onPress={onEliminar} loading={ocupado} />
      <Button title="Cancelar" variant="ghost" onPress={() => setConfirmando(false)} disabled={ocupado} />
    </View>
  );
}
