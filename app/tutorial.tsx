import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Animated, {
  FadeIn,
  ZoomIn,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BotonMarca } from '@/components/marca/controles';
import { BurbujaMerqui } from '@/components/marca/Merqui';
import { Confeti } from '@/components/tutorial/Confeti';
import { Demo, type TipoDemo } from '@/components/tutorial/Demos';
import { MerquiAnimado } from '@/components/tutorial/MerquiAnimado';
import { useAuth } from '@/providers/AuthProvider';
import { colors } from '@/theme/colors';

const PASOS: { burbuja: string; titulo: string; descripcion: string; demo: TipoDemo }[] = [
  {
    burbuja: '¡Hola! Soy Merqui',
    titulo: 'Yo te ayudo a ahorrar',
    descripcion: 'En un momento te muestro cómo gastar menos en tu mercado.',
    demo: 'bienvenida',
  },
  {
    burbuja: 'Primero, ¿dónde compras?',
    titulo: 'Agrega tus tiendas',
    descripcion: 'Registra los lugares donde haces mercado y marca tu favorita.',
    demo: 'tiendas',
  },
  {
    burbuja: 'Yo me acuerdo por ti',
    titulo: 'Anota los precios',
    descripcion: 'Cada precio que guardes queda en el historial del producto.',
    demo: 'precios',
  },
  {
    burbuja: '¡Mira esa diferencia!',
    titulo: 'Compara antes de comprar',
    descripcion: 'Busca un producto y mira en qué tienda te sale más barato.',
    demo: 'comparar',
  },
  {
    burbuja: '¡A ahorrar se dijo!',
    titulo: 'Arma tu lista',
    descripcion: 'Anota lo que necesitas y te digo dónde comprar para gastar menos.',
    demo: 'lista',
  },
];

export default function Tutorial() {
  const { marcarTutorialVisto } = useAuth();
  const insets = useSafeAreaInsets();
  const [paso, setPaso] = useState(0);
  const actual = PASOS[paso];
  const esUltimo = paso === PASOS.length - 1;

  const progreso = useSharedValue(1 / PASOS.length);
  useEffect(() => {
    progreso.value = withTiming((paso + 1) / PASOS.length, { duration: 350 });
  }, [paso, progreso]);
  const estiloProgreso = useAnimatedStyle(() => ({ width: `${progreso.value * 100}%` }));

  return (
    <View className="flex-1 bg-marca-crema">
      <View
        className="items-center gap-1.5 rounded-b-[44px] bg-marca-hero px-6 pb-5"
        style={{ paddingTop: Math.max(44, insets.top + 12) }}
      >
        <View className="mb-2 w-full flex-row items-center gap-2">
          <Pressable
            onPress={() => setPaso((p) => p - 1)}
            disabled={paso === 0}
            accessibilityRole="button"
            accessibilityLabel="Paso anterior"
            className={`h-11 w-11 items-center justify-center rounded-xl active:opacity-60 ${
              paso === 0 ? 'opacity-0' : ''
            }`}
          >
            <Ionicons name="chevron-back" size={24} color={colors.marca.bosque} />
          </Pressable>
          <View
            className="h-3 flex-1 overflow-hidden rounded-full bg-surface"
            accessibilityRole="progressbar"
            accessibilityLabel={`Paso ${paso + 1} de ${PASOS.length}`}
          >
            <Animated.View
              style={[{ height: '100%', borderRadius: 999, backgroundColor: colors.marca.menta }, estiloProgreso]}
            />
          </View>
          <Pressable
            onPress={marcarTutorialVisto}
            accessibilityRole="button"
            className="h-11 items-center justify-center px-2 active:opacity-60"
          >
            <Text className="font-nunito-bold text-sm text-marca-enlace">Saltar</Text>
          </Pressable>
        </View>

        <Animated.View
          key={`burbuja-${paso}`}
          entering={ZoomIn.springify().damping(13)}
        >
          <BurbujaMerqui texto={actual.burbuja} />
        </Animated.View>

        <MerquiAnimado paso={paso} alegre={esUltimo} tamano={132} />
      </View>

      <ScrollView className="flex-1" contentContainerClassName="px-6 pt-6" showsVerticalScrollIndicator={false}>
        <Animated.View key={`texto-${paso}`} entering={FadeIn.duration(280)} style={{ marginBottom: 20, gap: 4 }}>
          <Text className="font-nunito-extrabold text-[24px] tracking-[-0.3px] text-marca-bosque">
            {actual.titulo}
          </Text>
          <Text className="font-nunito-semibold text-base text-marca-gris">{actual.descripcion}</Text>
        </Animated.View>
        <Demo key={actual.demo} tipo={actual.demo} />
      </ScrollView>

      <View className="px-6 pt-3" style={{ paddingBottom: 24 + insets.bottom }}>
        <BotonMarca
          title={esUltimo ? '¡A ahorrar!' : 'Siguiente'}
          onPress={esUltimo ? marcarTutorialVisto : () => setPaso((p) => p + 1)}
        />
      </View>

      {esUltimo ? <Confeti /> : null}
    </View>
  );
}
