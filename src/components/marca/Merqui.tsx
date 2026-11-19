import { Text, View } from 'react-native';
import Svg, { Circle, Ellipse, Path } from 'react-native-svg';

import { colors } from '@/theme/colors';

const CASCARA = '#9CCB95';
const BORDE = '#5E8F5A';
const OSCURO = '#2F3E46';
const MEJILLA = '#FFB4A2';

/** Globo de diálogo de Merqui, con la punta hacia abajo. */
export function BurbujaMerqui({ texto }: { texto: string }) {
  return (
    <View className="items-center">
      <View
        className="rounded-[18px] bg-surface px-3.5 py-2"
        style={{ boxShadow: '0 4px 12px rgba(47,62,70,0.08)' }}
      >
        <Text className="font-nunito-bold text-sm text-marca-pizarra">{texto}</Text>
      </View>
      <View
        className="-mt-px"
        style={{
          borderLeftWidth: 8,
          borderRightWidth: 8,
          borderTopWidth: 8,
          borderLeftColor: 'transparent',
          borderRightColor: 'transparent',
          borderTopColor: colors.surface,
        }}
      />
    </View>
  );
}

/** Merqui, la mascota aguacate. Con `ojosTapados` se cubre la cara con las manos. */
export function Merqui({
  ojosTapados = false,
  parpadeando = false,
  alegre = false,
  tamano = 150,
}: {
  ojosTapados?: boolean;
  parpadeando?: boolean;
  alegre?: boolean;
  tamano?: number;
}) {
  return (
    <Svg
      width={tamano}
      height={tamano}
      viewBox="0 0 160 160"
      accessibilityRole="image"
      accessibilityLabel={
        ojosTapados
          ? 'Merqui tapándose los ojos mientras escribes la contraseña'
          : 'Merqui, la mascota aguacate de MercApp, sonriendo'
      }
    >
      <Path d="M84 16 C90 6 102 4 108 8 C100 12 94 18 88 22 Z" fill="#7BC8A4" />
      <Path
        d="M80 18 C112 18 132 58 134 94 C136 128 112 150 80 150 C48 150 24 128 26 94 C28 58 48 18 80 18 Z"
        fill={CASCARA}
        stroke={BORDE}
        strokeWidth={4}
      />
      <Path
        d="M80 32 C104 32 120 64 121 94 C122 122 104 138 80 138 C56 138 38 122 39 94 C40 64 56 32 80 32 Z"
        fill="#EAF4CC"
      />
      <Circle cx={80} cy={112} r={20} fill="#C99A6E" />
      <Circle cx={74} cy={106} r={5} fill="#DDB892" />
      <Ellipse cx={54} cy={84} rx={6} ry={3.5} fill={MEJILLA} />
      <Ellipse cx={106} cy={84} rx={6} ry={3.5} fill={MEJILLA} />

      {ojosTapados ? (
        <>
          <Path d="M74 88 Q80 84 86 88" fill="none" stroke={OSCURO} strokeWidth={3} strokeLinecap="round" />
          <Ellipse cx={63} cy={71} rx={15} ry={11} fill={CASCARA} stroke={BORDE} strokeWidth={3.5} />
          <Ellipse cx={97} cy={71} rx={15} ry={11} fill={CASCARA} stroke={BORDE} strokeWidth={3.5} />
          <Path
            d="M56 66 L56 74 M62 64 L62 74 M68 66 L68 74 M92 66 L92 74 M98 64 L98 74 M104 66 L104 74"
            stroke={BORDE}
            strokeWidth={2}
            strokeLinecap="round"
          />
        </>
      ) : alegre ? (
        <>
          <Path d="M57 74 Q64 64 71 74 M89 74 Q96 64 103 74" fill="none" stroke={OSCURO} strokeWidth={3.5} strokeLinecap="round" />
          <Path d="M69 83 Q80 102 91 83 Z" fill={OSCURO} stroke={OSCURO} strokeWidth={2} strokeLinejoin="round" />
        </>
      ) : parpadeando ? (
        <>
          <Path d="M58 72 L70 72 M90 72 L102 72" stroke={OSCURO} strokeWidth={3.5} strokeLinecap="round" />
          <Path d="M71 84 Q80 93 89 84" fill="none" stroke={OSCURO} strokeWidth={3} strokeLinecap="round" />
        </>
      ) : (
        <>
          <Circle cx={64} cy={72} r={5.5} fill={OSCURO} />
          <Circle cx={96} cy={72} r={5.5} fill={OSCURO} />
          <Circle cx={66} cy={70} r={1.8} fill="#FFFFFF" />
          <Circle cx={98} cy={70} r={1.8} fill="#FFFFFF" />
          <Path d="M71 84 Q80 93 89 84" fill="none" stroke={OSCURO} strokeWidth={3} strokeLinecap="round" />
        </>
      )}
    </Svg>
  );
}
