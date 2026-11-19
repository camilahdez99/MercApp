import { useEffect, useState } from 'react';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { Merqui } from '@/components/marca/Merqui';

/** Merqui flota y parpadea siempre; salta y se mueve cada vez que cambia `paso`. */
export function MerquiAnimado({ paso, alegre, tamano }: { paso: number; alegre: boolean; tamano: number }) {
  const flotar = useSharedValue(0);
  const salto = useSharedValue(0);
  const giro = useSharedValue(0);
  const [parpadeando, setParpadeando] = useState(false);

  useEffect(() => {
    const suave = { duration: 1100, easing: Easing.inOut(Easing.sin) };
    flotar.value = withRepeat(withSequence(withTiming(-6, suave), withTiming(0, suave)), -1);
    return () => cancelAnimation(flotar);
  }, [flotar]);

  useEffect(() => {
    salto.value = withSequence(
      withTiming(-34, { duration: 170, easing: Easing.out(Easing.quad) }),
      withSpring(0, { damping: 7, stiffness: 190 })
    );
    giro.value = withSequence(
      withTiming(-8, { duration: 110 }),
      withTiming(8, { duration: 170 }),
      withSpring(0, { damping: 8, stiffness: 180 })
    );
  }, [paso, salto, giro]);

  useEffect(() => {
    let temporizador: ReturnType<typeof setTimeout>;
    const ciclo = () => {
      temporizador = setTimeout(() => {
        setParpadeando(true);
        temporizador = setTimeout(() => {
          setParpadeando(false);
          ciclo();
        }, 140);
      }, 2600);
    };
    ciclo();
    return () => clearTimeout(temporizador);
  }, []);

  const estilo = useAnimatedStyle(() => ({
    transform: [{ translateY: flotar.value + salto.value }, { rotate: `${giro.value}deg` }],
  }));

  return (
    <Animated.View style={estilo}>
      <Merqui parpadeando={parpadeando} alegre={alegre} tamano={tamano} />
    </Animated.View>
  );
}
