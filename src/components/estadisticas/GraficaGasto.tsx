import { useState } from 'react';
import { Text, View, type LayoutChangeEvent } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';

import { etiquetaMes, nombreMes, precioCorto, type DatoMes } from '@/lib/estadisticas';
import { formatearPrecio } from '@/lib/formato';
import { colors } from '@/theme/colors';

const ALTO = 200;
const MARGEN = { izq: 8, der: 8, arriba: 22, abajo: 26 };
const TAM_TEXTO = 11;

/** Gasto de los últimos meses en barras, con línea del presupuesto si existe. */
export function GraficaGasto({ meses, presupuesto }: { meses: DatoMes[]; presupuesto: number | null }) {
  const [ancho, setAncho] = useState(0);
  const alAcomodar = (e: LayoutChangeEvent) => setAncho(Math.floor(e.nativeEvent.layout.width));

  const hayGasto = meses.some((m) => m.gasto > 0);
  const tope = Math.max(...meses.map((m) => m.gasto), presupuesto ?? 0, 1) * 1.1;

  const x0 = MARGEN.izq;
  const x1 = Math.max(ancho - MARGEN.der, x0 + 1);
  const yArriba = MARGEN.arriba;
  const yAbajo = ALTO - MARGEN.abajo;
  const paso = (x1 - x0) / meses.length;
  const anchoBarra = Math.min(paso * 0.6, 40);
  const posY = (v: number) => yAbajo - ((yAbajo - yArriba) * v) / tope;

  const resumen =
    `Gasto de los últimos ${meses.length} meses: ` +
    meses.map((m) => `${nombreMes(m.mes)} ${formatearPrecio(m.gasto)}`).join(', ') +
    (presupuesto ? `. Presupuesto mensual ${formatearPrecio(presupuesto)}.` : '.');

  return (
    <View className="gap-2 rounded-2xl border-2 border-border bg-surface p-3">
      <View onLayout={alAcomodar} accessible accessibilityLabel={resumen}>
        {ancho > 0 ? (
          <Svg width={ancho} height={ALTO}>
            <Line x1={x0} y1={yAbajo} x2={x1} y2={yAbajo} stroke={colors.border} strokeWidth={1} />
            {meses.map((m, i) => {
              const cx = x0 + paso * i + paso / 2;
              const y = posY(m.gasto);
              const ultimo = i === meses.length - 1;
              return (
                <G key={m.mes}>
                  {m.gasto > 0 ? (
                    <>
                      <Rect
                        x={cx - anchoBarra / 2}
                        y={y}
                        width={anchoBarra}
                        height={Math.max(yAbajo - y, 2)}
                        rx={4}
                        fill={ultimo ? colors.primary : colors.marca.menta}
                      />
                      <SvgText
                        x={cx}
                        y={y - 5}
                        fontFamily="Nunito_600SemiBold"
                        fontSize={10}
                        fill={colors.ink}
                        textAnchor="middle"
                      >
                        {precioCorto(m.gasto)}
                      </SvgText>
                    </>
                  ) : null}
                  <SvgText
                    x={cx}
                    y={yAbajo + 17}
                    fontFamily="Nunito_600SemiBold"
                    fontSize={TAM_TEXTO}
                    fill={ultimo ? colors.ink : colors.inkMuted}
                    textAnchor="middle"
                  >
                    {etiquetaMes(m.mes)}
                  </SvgText>
                </G>
              );
            })}
            {presupuesto ? (
              <>
                <Line
                  x1={x0}
                  y1={posY(presupuesto)}
                  x2={x1}
                  y2={posY(presupuesto)}
                  stroke={colors.accent}
                  strokeWidth={2}
                  strokeDasharray="6 4"
                />
                <SvgText
                  x={x1}
                  y={posY(presupuesto) - 4}
                  fontFamily="Nunito_600SemiBold"
                  fontSize={10}
                  fill={colors.accent}
                  textAnchor="end"
                >
                  Presupuesto
                </SvgText>
              </>
            ) : null}
          </Svg>
        ) : (
          <View style={{ height: ALTO }} />
        )}
      </View>
      {!hayGasto ? (
        <Text className="font-normal text-center text-xs text-ink-muted">
          Aún no hay compras registradas. Cuando termines una, verás aquí tu gasto.
        </Text>
      ) : null}
    </View>
  );
}
