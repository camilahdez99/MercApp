import { useState } from 'react';
import { Switch, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { metaDeTipo, validarUmbral, type ConfigAlerta } from '@/lib/notificaciones';
import { colors } from '@/theme/colors';

/** Interruptor de un tipo de alerta, con el umbral en % cuando aplica. */
export function FilaConfigAlerta({
  config,
  guardando,
  onCambiar,
}: {
  config: ConfigAlerta;
  guardando: boolean;
  onCambiar: (cambio: { activa?: boolean; umbral?: number }) => void;
}) {
  const meta = metaDeTipo(config.tipo);
  const [texto, setTexto] = useState(String(config.umbral));
  const [error, setError] = useState<string | null>(null);

  function confirmarUmbral() {
    const r = validarUmbral(texto);
    if (!r.ok) {
      setError(r.error);
      return;
    }
    setError(null);
    setTexto(String(r.valor));
    if (r.valor !== config.umbral) onCambiar({ umbral: r.valor });
  }

  return (
    <View className="gap-2 rounded-2xl border-2 border-border bg-surface px-3.5 py-3">
      <View className="flex-row items-center gap-3">
        <View className="h-10 w-10 items-center justify-center rounded-full" style={{ backgroundColor: meta.fondo }}>
          <Ionicons name={meta.icono} size={20} color={meta.color} />
        </View>
        <View className="flex-1">
          <Text className="text-[15px] font-bold text-ink">{meta.titulo}</Text>
          <Text className="font-normal text-xs text-ink-muted">{meta.explicacion}</Text>
        </View>
        <Switch
          value={config.activa}
          disabled={guardando}
          onValueChange={(v) => onCambiar({ activa: v })}
          accessibilityLabel={`${meta.titulo}: ${config.activa ? 'activada' : 'desactivada'}`}
          trackColor={{ false: colors.border, true: colors.marca.menta }}
          thumbColor={colors.surface}
        />
      </View>
      {meta.conUmbral && config.activa ? (
        <View className="gap-1 pl-[52px]">
          <View className="flex-row items-center gap-2">
            <Text className="font-normal text-sm text-ink">Avisar a partir de</Text>
            <TextInput
              value={texto}
              onChangeText={(t) => {
                setTexto(t.replace(/[^\d]/g, '').slice(0, 2));
                setError(null);
              }}
              onBlur={confirmarUmbral}
              onSubmitEditing={confirmarUmbral}
              keyboardType="number-pad"
              maxLength={2}
              accessibilityLabel={`Porcentaje para ${meta.titulo}`}
              className={`h-10 w-14 rounded-xl border-2 bg-background px-2 text-center text-[16px] font-bold text-ink outline-none ${
                error ? 'border-error' : 'border-border'
              }`}
            />
            <Text className="font-normal text-sm text-ink">%</Text>
          </View>
          {error ? <Text className="font-normal text-xs text-error">{error}</Text> : null}
        </View>
      ) : null}
    </View>
  );
}
