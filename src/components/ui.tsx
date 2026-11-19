// Componentes base de MercApp, con el estilo Merqui.
import { type ComponentRef, forwardRef, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  Text,
  TextInput,
  View,
  type PressableProps,
  type TextInputProps,
  type ViewProps,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Merqui } from '@/components/marca/Merqui';
import { colors } from '@/theme/colors';

type ScreenProps = ViewProps & { scroll?: boolean };

/** Fondo general + área segura. */
export function Screen({ children, className, ...rest }: ScreenProps) {
  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top', 'left', 'right']}>
      {/* En web la app va dentro del marco de celular: se libra la muesca. */}
      <View className={`flex-1 px-5 ${Platform.OS === 'web' ? 'pt-6' : ''} ${className ?? ''}`} {...rest}>
        {children}
      </View>
    </SafeAreaView>
  );
}

export function Titulo({ children, className }: { children: React.ReactNode; className?: string }) {
  return <Text className={`text-[24px] font-extrabold text-primary-dark ${className ?? ''}`}>{children}</Text>;
}

export function Subtitulo({ children, className }: { children: React.ReactNode; className?: string }) {
  return <Text className={`font-normal text-sm text-ink-muted ${className ?? ''}`}>{children}</Text>;
}

type ButtonProps = PressableProps & {
  title: string;
  loading?: boolean;
  variant?: 'primary' | 'secondary' | 'ghost';
};

export function Button({ title, loading, variant = 'primary', disabled, style, ...rest }: ButtonProps) {
  const base = 'items-center justify-center flex-row';
  const styles = {
    primary: 'h-[54px] rounded-[18px] bg-marca-menta',
    secondary: 'h-[50px] rounded-2xl border-2 border-marca-arena bg-surface',
    ghost: 'h-12 rounded-2xl bg-transparent',
  }[variant];
  const textStyles = {
    primary: 'text-[17px] font-extrabold text-marca-bosque',
    secondary: 'text-[15px] font-bold text-ink',
    ghost: 'text-[15px] font-bold text-primary',
  }[variant];
  const isOff = disabled || loading;
  return (
    <Pressable
      disabled={isOff}
      accessibilityRole="button"
      className={`${base} ${styles} ${isOff ? 'opacity-50' : 'active:opacity-80'}`}
      style={
        variant === 'primary'
          ? [{ boxShadow: `0 6px 0 ${colors.marca.sombraBoton}` }, style as object]
          : style
      }
      {...rest}
    >
      {loading ? (
        <ActivityIndicator color={variant === 'primary' ? colors.marca.bosque : colors.primary} />
      ) : (
        <Text className={textStyles}>{title}</Text>
      )}
    </Pressable>
  );
}

type FieldProps = TextInputProps & { label?: string; error?: string | null };

export const Field = forwardRef<ComponentRef<typeof TextInput>, FieldProps>(function Field(
  { label, error, className, onFocus, onBlur, ...rest },
  ref
) {
  const [enfocado, setEnfocado] = useState(false);
  return (
    <View className="gap-1.5">
      {label ? <Text className="text-sm font-bold text-ink">{label}</Text> : null}
      <TextInput
        ref={ref}
        placeholderTextColor={colors.marca.placeholder}
        className={`h-[52px] rounded-2xl border-2 bg-surface px-3.5 font-normal text-[16px] text-ink outline-none ${
          error ? 'border-error' : enfocado ? 'border-marca-menta' : 'border-border'
        } ${className ?? ''}`}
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
      {error ? <Text className="font-normal text-xs text-error">{error}</Text> : null}
    </View>
  );
});

/** Estado vacío con llamado a la acción (Design Brief / App Flow §9). */
export function EstadoVacio({
  emoji,
  titulo,
  descripcion,
  children,
}: {
  emoji: string;
  titulo: string;
  descripcion?: string;
  children?: React.ReactNode;
}) {
  return (
    <View className="flex-1 items-center justify-center gap-3 px-6">
      <View>
        <Merqui tamano={110} />
        <View className="absolute -right-2 bottom-0 h-11 w-11 items-center justify-center rounded-full border-2 border-border bg-surface">
          <Text className="font-normal text-xl">{emoji}</Text>
        </View>
      </View>
      <Text className="text-center text-lg font-extrabold text-primary-dark">{titulo}</Text>
      {descripcion ? (
        <Text className="font-normal text-center text-sm text-ink-muted">{descripcion}</Text>
      ) : null}
      {children ? <View className="mt-2 w-full max-w-xs">{children}</View> : null}
    </View>
  );
}

export function EstadoCarga({ mensaje }: { mensaje?: string }) {
  return (
    <View className="flex-1 items-center justify-center gap-3">
      <ActivityIndicator size="large" color={colors.primary} />
      {mensaje ? <Text className="font-normal text-sm text-ink-muted">{mensaje}</Text> : null}
    </View>
  );
}

/** Aviso breve cuando falla una recarga pero ya hay datos en pantalla. */
export function AvisoRecarga({ mensaje, onReintentar }: { mensaje: string; onReintentar: () => void }) {
  return (
    <View className="flex-row items-center gap-3 rounded-2xl border-2 border-error bg-surface px-4 py-3">
      <Text className="font-normal flex-1 text-sm text-error">{mensaje}</Text>
      <Pressable onPress={onReintentar} accessibilityRole="button" className="active:opacity-70">
        <Text className="text-sm font-semibold text-primary">Reintentar</Text>
      </Pressable>
    </View>
  );
}

export function EstadoError({ mensaje, onReintentar }: { mensaje: string; onReintentar: () => void }) {
  return (
    <View className="flex-1 items-center justify-center gap-3 px-6">
      <Ionicons name="cloud-offline-outline" size={48} color={colors.inkMuted} />
      <Text className="text-center text-lg font-semibold text-ink">No pudimos cargar esto</Text>
      <Text className="font-normal text-center text-sm text-ink-muted">{mensaje}</Text>
      <View className="mt-2 w-full max-w-xs">
        <Button title="Reintentar" variant="secondary" onPress={onReintentar} />
      </View>
    </View>
  );
}
