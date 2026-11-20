import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { formatearPrecio } from '@/lib/formato';
import { estadoPresupuesto, textoPresupuesto, textoRestante, type NivelPresupuesto } from '@/lib/estadisticas';
import { colors } from '@/theme/colors';

export const COLOR_NIVEL: Record<NivelPresupuesto, string> = {
  ok: colors.primary,
  atencion: colors.accent,
  excedido: colors.error,
};

type Props = {
  /** Gasto del mes actual. */
  gasto: number;
  /** Compras del mes actual. */
  compras: number;
  presupuesto: number | null;
  onPress: () => void;
};

/** Tarjeta de Inicio: gasto del mes frente al presupuesto. Toda la tarjeta lleva a Estadísticas. */
export function BarraPresupuesto({ gasto, compras, presupuesto, onPress }: Props) {
  let contenido: React.ReactNode;
  let etiqueta: string;

  if (presupuesto === null) {
    etiqueta = 'Define un presupuesto mensual para seguir tu gasto';
    contenido = (
      <>
        <Text className="text-base font-semibold text-ink">Define tu presupuesto del mes</Text>
        <Text className="font-normal mt-1 text-sm text-ink-muted">
          {compras > 0
            ? `Este mes llevas ${formatearPrecio(gasto)}. Ponle un tope y te avisamos cómo vas.`
            : 'Dinos cuánto quieres gastar y te mostramos cómo vas.'}
        </Text>
      </>
    );
  } else {
    const e = estadoPresupuesto(gasto, presupuesto);
    const color = COLOR_NIVEL[e.nivel];
    etiqueta = compras === 0 ? `Presupuesto del mes: ${formatearPrecio(presupuesto)}` : textoPresupuesto(gasto, presupuesto);
    contenido = (
      <>
        <Text className="text-base font-semibold text-ink">
          {compras === 0
            ? `Tienes ${formatearPrecio(presupuesto)} para este mes`
            : textoPresupuesto(gasto, presupuesto)}
        </Text>
        <View className="mt-3 h-3 overflow-hidden rounded-full bg-border">
          <View style={{ width: `${e.relleno}%`, height: '100%', backgroundColor: color, borderRadius: 999 }} />
        </View>
        <Text className="font-normal mt-2 text-sm" style={{ color: e.nivel === 'ok' ? colors.inkMuted : color }}>
          {compras === 0 ? 'Aún no has registrado compras este mes.' : textoRestante(gasto, presupuesto)}
        </Text>
      </>
    );
  }

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={etiqueta}
      className="flex-row items-center gap-3 rounded-2xl border-2 border-border bg-surface p-5 active:opacity-80"
    >
      <View className="flex-1">{contenido}</View>
      <Ionicons name="chevron-forward" size={20} color={colors.inkMuted} />
    </Pressable>
  );
}
