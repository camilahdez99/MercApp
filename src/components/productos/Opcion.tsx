import { Pressable, Text } from 'react-native';

/** Chip seleccionable (grupo, unidad, tipo de medida, categoría). */
export function Opcion({
  texto,
  activa,
  onPress,
  disabled,
}: {
  texto: string;
  activa: boolean;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ selected: activa, disabled }}
      className={`rounded-full border px-4 py-2 ${
        activa ? 'border-primary bg-primary-tint' : 'border-border bg-surface'
      } ${disabled ? 'opacity-50' : 'active:opacity-80'}`}
    >
      <Text className={`text-sm ${activa ? 'font-semibold text-primary-dark' : 'text-ink'}`}>{texto}</Text>
    </Pressable>
  );
}
