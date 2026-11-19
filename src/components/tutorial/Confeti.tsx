import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

const COLORES = ['#7BC8A4', '#FFB4A2', '#E8872E', '#C3B1E1', '#A7C7E7', '#9CCB95'];

// Posiciones fijas: se reparten por el ancho sin depender de valores al azar en cada render.
const PIEZAS = Array.from({ length: 28 }, (_, i) => ({
  izquierda: `${(i * 37 + 4) % 100}%` as const,
  color: COLORES[i % COLORES.length],
  retraso: (i * 83) % 650,
  vueltas: (i % 2 === 0 ? 1 : -1) * (360 + ((i * 47) % 360)),
  ancho: 7 + (i % 3) * 2,
}));

function Pieza({ izquierda, color, retraso, vueltas, ancho }: (typeof PIEZAS)[number]) {
  const avance = useSharedValue(0);

  useEffect(() => {
    avance.value = withDelay(retraso, withTiming(1, { duration: 2000, easing: Easing.in(Easing.quad) }));
  }, [avance, retraso]);

  const estilo = useAnimatedStyle(() => ({
    opacity: avance.value === 0 || avance.value > 0.92 ? 0 : 1,
    transform: [{ translateY: avance.value * 900 }, { rotate: `${avance.value * vueltas}deg` }],
  }));

  return (
    <Animated.View
      style={[
        { position: 'absolute', top: -20, left: izquierda, width: ancho, height: ancho * 1.6, backgroundColor: color, borderRadius: 2 },
        estilo,
      ]}
    />
  );
}

/** Lluvia de papelitos de una sola pasada, para el paso final. */
export function Confeti() {
  return (
    <View style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, overflow: 'hidden', pointerEvents: 'none' }}>
      {PIEZAS.map((p) => (
        <Pieza key={`${p.izquierda}-${p.retraso}`} {...p} />
      ))}
    </View>
  );
}
