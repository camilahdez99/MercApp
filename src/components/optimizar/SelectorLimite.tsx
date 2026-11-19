import { Pressable, Text, View } from 'react-native';

const OPCIONES: { valor: number | null; etiqueta: string }[] = [
  { valor: null, etiqueta: 'Todas' },
  { valor: 2, etiqueta: '2' },
  { valor: 3, etiqueta: '3' },
  { valor: 4, etiqueta: '4' },
];

type Props = { limite: number | null; onCambiar: (limite: number | null) => void; deshabilitado?: boolean };

/** "Comprar en máximo N tiendas": solo cambia el escenario de varias tiendas. */
export function SelectorLimite({ limite, onCambiar, deshabilitado }: Props) {
  return (
    <View className="gap-2 rounded-2xl border-2 border-border bg-surface p-4">
      <Text className="text-sm font-semibold text-ink">¿En cuántas tiendas quieres comprar?</Text>
      <View className="flex-row flex-wrap gap-2">
        {OPCIONES.map((o) => {
          const activo = o.valor === limite;
          return (
            <Pressable
              key={o.etiqueta}
              disabled={deshabilitado}
              onPress={() => onCambiar(o.valor)}
              accessibilityRole="button"
              accessibilityState={{ selected: activo }}
              accessibilityLabel={o.valor === null ? 'Sin límite de tiendas' : `Máximo ${o.valor} tiendas`}
              className={`h-10 min-w-[56px] items-center justify-center rounded-full border-2 px-4 ${
                activo ? 'border-marca-menta bg-marca-menta' : 'border-border bg-surface'
              } ${deshabilitado ? 'opacity-50' : 'active:opacity-80'}`}
            >
              <Text className={`text-sm font-semibold ${activo ? 'text-marca-bosque' : 'text-ink'}`}>{o.etiqueta}</Text>
            </Pressable>
          );
        })}
      </View>
      <Text className="font-normal text-xs text-ink-muted">
        {limite === null
          ? 'Cada cosa se compra donde sale más barata, en las tiendas que sean.'
          : `Buscamos la mejor combinación de máximo ${limite} tiendas.`}
      </Text>
    </View>
  );
}
