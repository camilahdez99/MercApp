import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

import { colors } from '@/theme/colors';

// Encabezado de pantallas internas: flecha atrás + título.
export function EncabezadoSecundario({ titulo }: { titulo: string }) {
  const router = useRouter();

  function volver() {
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)');
  }

  return (
    <View className="mb-4 mt-2 flex-row items-center gap-2">
      <Pressable
        onPress={volver}
        accessibilityRole="button"
        accessibilityLabel="Volver"
        hitSlop={8}
        className="-ml-1 h-10 w-10 items-center justify-center active:opacity-70"
      >
        <Ionicons name="arrow-back" size={24} color={colors.ink} />
      </Pressable>
      <Text className="flex-1 text-[22px] font-bold text-primary-dark" numberOfLines={1}>
        {titulo}
      </Text>
    </View>
  );
}
