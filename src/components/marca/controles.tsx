// Controles del rediseño con Merqui. Reutilizables al migrar las demás pantallas.
import { type ComponentProps, type ComponentRef, forwardRef, useState } from 'react';
import { Pressable, Text, TextInput, View, type PressableProps, type TextInputProps } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { colors } from '@/theme/colors';

type CampoProps = TextInputProps & {
  label: string;
  icono: ComponentProps<typeof Ionicons>['name'];
  error?: string | null;
  /** Control a la derecha del texto, p. ej. el botón de mostrar contraseña. */
  accion?: React.ReactNode;
};

export const CampoMarca = forwardRef<ComponentRef<typeof TextInput>, CampoProps>(function CampoMarca(
  { label, icono, error, accion, onFocus, onBlur, ...rest },
  ref
) {
  const [enfocado, setEnfocado] = useState(false);
  const borde = error ? 'border-error' : enfocado ? 'border-marca-menta' : 'border-marca-arena';

  return (
    <View className="gap-1.5">
      <Text className="font-nunito-bold text-sm text-marca-pizarra">{label}</Text>
      <View
        className={`h-[52px] flex-row items-center gap-2.5 rounded-2xl border-2 bg-surface ${borde} ${
          accion ? 'pl-3.5 pr-1.5' : 'px-3.5'
        }`}
      >
        <Ionicons name={icono} size={20} color={colors.marca.placeholder} />
        <TextInput
          ref={ref}
          accessibilityLabel={label}
          placeholderTextColor={colors.marca.placeholder}
          className="h-full min-w-0 flex-1 font-nunito text-[16px] text-marca-pizarra outline-none"
          onFocus={(e) => {
            setEnfocado(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setEnfocado(false);
            onBlur?.(e);
          }}
          {...rest}
        />
        {accion}
      </View>
      {error ? <Text className="font-nunito-semibold text-xs text-error">{error}</Text> : null}
    </View>
  );
});

type BotonProps = PressableProps & { title: string; cargando?: boolean; tituloCargando?: string };

export function BotonMarca({ title, cargando, tituloCargando, disabled, style, ...rest }: BotonProps) {
  const apagado = disabled || cargando;
  return (
    <Pressable
      disabled={apagado}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!apagado, busy: !!cargando }}
      className={`mt-1 h-[54px] items-center justify-center rounded-[18px] bg-marca-menta ${
        apagado ? 'opacity-80' : 'active:opacity-80'
      }`}
      style={[{ boxShadow: `0 6px 0 ${colors.marca.sombraBoton}` }, style as object]}
      {...rest}
    >
      <Text className="font-nunito-extrabold text-[17px] text-marca-bosque">
        {cargando ? (tituloCargando ?? title) : title}
      </Text>
    </Pressable>
  );
}
