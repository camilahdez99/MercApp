import { useState } from 'react';
import { Text, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Line, Polyline, Text as SvgText } from 'react-native-svg';

import { formatearFecha } from '@/components/productos/unidades';
import { formatearPrecio } from '@/lib/formato';
import { colors } from '@/theme/colors';

export type PuntoGrafica = { valor: number; fecha: string };

const ALTO = 190;
const MARGEN = { izq: 62, der: 14, arriba: 14, abajo: 30 };
const TAM_TEXTO = 11;

/** Línea de precios en el tiempo, con puntos y ejes mínimos. Sirve en web y en nativo. */
export function GraficaHistorial({ puntos }: { puntos: PuntoGrafica[] }) {
  const [ancho, setAncho] = useState(0);
  const alAcomodar = (e: LayoutChangeEvent) => setAncho(Math.floor(e.nativeEvent.layout.width));

  const datos = puntos
    .map((p) => ({ valor: p.valor, tiempo: new Date(p.fecha).getTime(), fecha: p.fecha }))
    .filter((p) => Number.isFinite(p.valor) && Number.isFinite(p.tiempo))
    .sort((a, b) => a.tiempo - b.tiempo);

  if (datos.length === 0) {
    return (
      <View className="items-center rounded-2xl border-2 border-border bg-surface p-5">
        <Text className="font-normal text-sm text-ink-muted">Aún no hay precios para graficar.</Text>
      </View>
    );
  }

  const unico = datos.length === 1;
  const minimo = Math.min(...datos.map((d) => d.valor));
  const maximo = Math.max(...datos.map((d) => d.valor));
  // Si todos los precios son iguales, se deja aire para que la línea quede al centro.
  const holgura = maximo === minimo ? Math.max(maximo * 0.1, 1) : 0;
  const bajo = minimo - holgura;
  const alto = maximo + holgura;
  const t0 = datos[0].tiempo;
  const t1 = datos[datos.length - 1].tiempo;

  const x0 = MARGEN.izq;
  const x1 = Math.max(ancho - MARGEN.der, x0 + 1);
  const yArriba = MARGEN.arriba;
  const yAbajo = ALTO - MARGEN.abajo;

  const posX = (i: number, tiempo: number) => {
    if (unico) return (x0 + x1) / 2;
    // Con fechas distintas se respeta el tiempo real; si todas coinciden, se reparten parejo.
    return t1 === t0 ? x0 + ((x1 - x0) * i) / (datos.length - 1) : x0 + ((x1 - x0) * (tiempo - t0)) / (t1 - t0);
  };
  const posY = (valor: number) => yAbajo - ((yAbajo - yArriba) * (valor - bajo)) / (alto - bajo);

  const coords = datos.map((d, i) => ({ x: posX(i, d.tiempo), y: posY(d.valor) }));
  const linea = coords.map((c) => `${c.x},${c.y}`).join(' ');

  const resumen = unico
    ? `Un solo precio registrado: ${formatearPrecio(datos[0].valor)}`
    : `Evolución del precio, de ${formatearPrecio(datos[0].valor)} a ${formatearPrecio(datos[datos.length - 1].valor)}`;

  return (
    <View className="gap-2 rounded-2xl border-2 border-border bg-surface p-3">
      <View onLayout={alAcomodar} accessible accessibilityLabel={resumen}>
        {ancho > 0 ? (
          <Svg width={ancho} height={ALTO}>
            <Line x1={x0} y1={yArriba} x2={x1} y2={yArriba} stroke={colors.border} strokeWidth={1} />
            <Line x1={x0} y1={yAbajo} x2={x1} y2={yAbajo} stroke={colors.border} strokeWidth={1} />
            <SvgText x={x0 - 6} y={yArriba + 4} fontFamily="Nunito_600SemiBold" fontSize={TAM_TEXTO} fill={colors.inkMuted} textAnchor="end">
              {formatearPrecio(maximo)}
            </SvgText>
            {maximo !== minimo ? (
              <SvgText x={x0 - 6} y={yAbajo + 4} fontFamily="Nunito_600SemiBold" fontSize={TAM_TEXTO} fill={colors.inkMuted} textAnchor="end">
                {formatearPrecio(minimo)}
              </SvgText>
            ) : null}
            {!unico ? (
              <Polyline points={linea} fill="none" stroke={colors.primary} strokeWidth={2.5} strokeLinejoin="round" />
            ) : null}
            {coords.map((c, i) => (
              <Circle
                key={`${datos[i].tiempo}-${i}`}
                cx={c.x}
                cy={c.y}
                r={i === coords.length - 1 ? 5 : 3.5}
                fill={i === coords.length - 1 ? colors.primary : colors.surface}
                stroke={colors.primary}
                strokeWidth={2}
              />
            ))}
            {unico ? (
              <SvgText x={x0} y={yAbajo + 18} fontFamily="Nunito_600SemiBold" fontSize={TAM_TEXTO} fill={colors.inkMuted} textAnchor="start">
                {formatearFecha(datos[0].fecha)}
              </SvgText>
            ) : (
              <>
                <SvgText x={x0} y={yAbajo + 18} fontFamily="Nunito_600SemiBold" fontSize={TAM_TEXTO} fill={colors.inkMuted} textAnchor="start">
                  {formatearFecha(datos[0].fecha)}
                </SvgText>
                <SvgText x={x1} y={yAbajo + 18} fontFamily="Nunito_600SemiBold" fontSize={TAM_TEXTO} fill={colors.inkMuted} textAnchor="end">
                  {formatearFecha(datos[datos.length - 1].fecha)}
                </SvgText>
              </>
            )}
          </Svg>
        ) : (
          <View style={{ height: ALTO }} />
        )}
      </View>
      {unico ? (
        <Text className="font-normal text-center text-xs text-ink-muted">
          Solo hay un precio registrado. Cuando cambie, verás cómo evoluciona.
        </Text>
      ) : null}
    </View>
  );
}
