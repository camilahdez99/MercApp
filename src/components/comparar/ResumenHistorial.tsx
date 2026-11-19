import { Text, View } from 'react-native';

import { formatearPorcentaje } from '@/components/comparar/calculos';
import { formatearFecha } from '@/components/productos/unidades';
import type { ResumenHistorial as Resumen } from '@/hooks/useHistorial';
import { formatearPrecio } from '@/lib/formato';

function Dato({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <View className="w-1/2 gap-0.5 p-3">
      <Text className="font-normal text-xs text-ink-muted">{etiqueta}</Text>
      <Text className="text-base font-semibold text-ink">{valor}</Text>
    </View>
  );
}

function precio(valor: number | null): string {
  return valor != null ? formatearPrecio(valor) : 'Sin dato';
}

/** Actual, anterior, mínimo, máximo, promedio, último cambio y variación de un producto en una tienda. */
export function ResumenHistorial({ resumen }: { resumen: Resumen }) {
  const variacion = resumen.variacion_pct;
  let textoVariacion = 'Sin cambios';
  if (variacion != null && variacion !== 0) {
    textoVariacion = `${variacion > 0 ? 'Subió' : 'Bajó'} ${formatearPorcentaje(variacion)}`;
  } else if (resumen.anterior == null) {
    textoVariacion = 'Aún sin cambios';
  }
  return (
    <View className="flex-row flex-wrap rounded-2xl border-2 border-border bg-surface">
      <Dato etiqueta="Precio actual" valor={precio(resumen.actual)} />
      <Dato etiqueta="Precio anterior" valor={precio(resumen.anterior)} />
      <Dato etiqueta="Más bajo" valor={precio(resumen.minimo)} />
      <Dato etiqueta="Más alto" valor={precio(resumen.maximo)} />
      <Dato etiqueta="Promedio" valor={precio(resumen.promedio)} />
      <Dato
        etiqueta="Último cambio"
        valor={resumen.fecha_ultimo_cambio ? formatearFecha(resumen.fecha_ultimo_cambio) : 'Sin cambios'}
      />
      <Dato etiqueta="Variación" valor={textoVariacion} />
    </View>
  );
}
