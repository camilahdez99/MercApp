import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BurbujaMerqui, Merqui } from '@/components/marca/Merqui';

/** Pantalla de cuenta u onboarding: encabezado con Merqui y el formulario debajo. */
export function PantallaMerqui({
  burbuja,
  titulo,
  subtitulo,
  children,
}: {
  burbuja: string;
  titulo: React.ReactNode;
  subtitulo: React.ReactNode;
  children: React.ReactNode;
}) {
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      className="flex-1 bg-background"
    >
      <ScrollView
        contentContainerStyle={{ flexGrow: 1, paddingBottom: 32 + insets.bottom }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View
          className="items-center gap-1.5 rounded-b-[44px] bg-marca-hero px-6 pb-6"
          style={{ paddingTop: Math.max(48, insets.top + 16) }}
        >
          <BurbujaMerqui texto={burbuja} />
          <Merqui tamano={104} />
          <Text className="mt-1 text-center font-nunito-extrabold text-[26px] tracking-[-0.5px] text-marca-bosque">
            {titulo}
          </Text>
          <Text className="max-w-[300px] text-center font-nunito-semibold text-[15px] leading-[22px] text-marca-musgo">
            {subtitulo}
          </Text>
        </View>
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
