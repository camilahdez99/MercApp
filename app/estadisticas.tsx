import { Pressable, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { EncabezadoSecundario } from '@/components/EncabezadoSecundario';
import { BarraPresupuesto } from '@/components/estadisticas/BarraPresupuesto';
import { GraficaGasto } from '@/components/estadisticas/GraficaGasto';
import { formatearFecha } from '@/components/productos/unidades';
import { AvisoRecarga, EstadoCarga, EstadoError, Screen } from '@/components/ui';
import { useComprasRecientes, useEstadisticas } from '@/hooks/useEstadisticas';
import { nombreMes, textoAhorro } from '@/lib/estadisticas';
import { formatearPrecio } from '@/lib/formato';
import { rutas } from '@/lib/rutas';
import { colors } from '@/theme/colors';

const TITULO = 'Estadísticas';
const PRESUPUESTO = rutas.presupuesto;

function Dato({ etiqueta, valor, color }: { etiqueta: string; valor: string; color?: string }) {
  return (
    <View className="min-w-[44%] flex-1 gap-1 rounded-2xl border-2 border-border bg-surface p-4">
      <Text className="font-normal text-xs text-ink-muted">{etiqueta}</Text>
      <Text className="text-[22px] font-extrabold text-ink" style={color ? { color } : undefined} numberOfLines={1}>
        {valor}
      </Text>
    </View>
  );
}

export default function Estadisticas() {
  const router = useRouter();
  const est = useEstadisticas();
  const recientes = useComprasRecientes();

  if (est.cargando)
    return (
      <Screen>
        <EncabezadoSecundario titulo={TITULO} />
        <EstadoCarga />
      </Screen>
    );

  if (est.error && !est.data)
    return (
      <Screen>
        <EncabezadoSecundario titulo={TITULO} />
        <EstadoError mensaje={est.error} onReintentar={est.refrescar} />
      </Screen>
    );

  const { actual, presupuesto } = est;
  const ahorroColor = actual.compras === 0 ? undefined : actual.ahorro > 0 ? colors.primary : actual.ahorro < 0 ? colors.error : undefined;

  return (
    <Screen>
      <EncabezadoSecundario titulo={TITULO} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 16, paddingBottom: 24 }}>
        {est.error ? <AvisoRecarga mensaje={est.error} onReintentar={est.refrescar} /> : null}

        <Text className="text-base font-bold capitalize text-ink">{nombreMes(est.mesActual)}</Text>

        <View className="flex-row flex-wrap gap-3">
          <Dato etiqueta="Gasto del mes" valor={formatearPrecio(actual.gasto)} />
          <Dato
            etiqueta="Ahorro del mes"
            valor={actual.compras === 0 ? '—' : formatearPrecio(actual.ahorro)}
            color={ahorroColor}
          />
          <Dato etiqueta="Compras" valor={String(actual.compras)} />
          <Dato etiqueta="Presupuesto" valor={presupuesto === null ? 'Sin definir' : formatearPrecio(presupuesto)} />
        </View>
        <Text className="font-normal -mt-2 text-xs text-ink-muted">{textoAhorro(actual.ahorro, actual.compras)}</Text>

        <BarraPresupuesto
          gasto={actual.gasto}
          compras={actual.compras}
          presupuesto={presupuesto}
          onPress={() => router.push(PRESUPUESTO)}
        />
        <Text className="font-normal -mt-2 text-xs text-ink-muted">
          Toca el presupuesto para {presupuesto === null ? 'definirlo' : 'cambiarlo'}.
        </Text>

        <Text className="text-base font-bold text-ink">Gasto de los últimos 6 meses</Text>
        <GraficaGasto meses={est.meses} presupuesto={presupuesto} />

        <Text className="text-base font-bold text-ink">Compras recientes</Text>
        {recientes.cargando ? (
          <EstadoCarga />
        ) : recientes.error && recientes.compras.length === 0 ? (
          <AvisoRecarga mensaje={recientes.error} onReintentar={recientes.refrescar} />
        ) : recientes.compras.length === 0 ? (
          <View className="items-center rounded-2xl border-2 border-border bg-surface p-5">
            <Text className="font-normal text-center text-sm text-ink-muted">
              Todavía no hay compras. Termina una lista y aparecerá aquí.
            </Text>
          </View>
        ) : (
          <View className="gap-2">
            {recientes.compras.map((c) => {
              const ahorro = Number(c.ahorro);
              return (
                <View key={c.id} className="flex-row items-center gap-3 rounded-2xl border-2 border-border bg-surface p-4">
                  <View className="flex-1">
                    <Text className="text-base font-semibold text-ink" numberOfLines={1}>
                      {c.tiendas?.nombre ?? 'Tienda eliminada'}
                    </Text>
                    <Text className="font-normal text-xs text-ink-muted">{formatearFecha(c.fecha)}</Text>
                  </View>
                  <View className="items-end">
                    <Text className="text-base font-bold text-ink">{formatearPrecio(Number(c.total))}</Text>
                    {Math.round(ahorro) !== 0 ? (
                      <Text
                        className="font-normal text-xs"
                        style={{ color: ahorro > 0 ? colors.primary : colors.error }}
                      >
                        {ahorro > 0 ? `Ahorro ${formatearPrecio(ahorro)}` : `${formatearPrecio(-ahorro)} más`}
                      </Text>
                    ) : null}
                  </View>
                </View>
              );
            })}
          </View>
        )}
        <Pressable onPress={() => router.push(PRESUPUESTO)} accessibilityRole="button" className="self-center py-2 active:opacity-70">
          <Text className="text-sm font-semibold text-primary">
            {presupuesto === null ? 'Definir presupuesto mensual' : 'Cambiar presupuesto mensual'}
          </Text>
        </Pressable>
      </ScrollView>
    </Screen>
  );
}
