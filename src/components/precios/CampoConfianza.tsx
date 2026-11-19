import { Text, View } from 'react-native';

import { COLOR_CONFIANZA, nivelConfianza, TEXTO_CONFIANZA } from '@/components/precios/foto';

/** Punto de color según la confianza de la IA (verde, naranja o rojo) con su texto. */
export function PuntoConfianza({ valor }: { valor: number }) {
  const nivel = nivelConfianza(valor);
  return (
    <View
      accessible
      accessibilityLabel={TEXTO_CONFIANZA[nivel]}
      className="flex-row items-center gap-1.5"
      pointerEvents="none"
    >
      <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: COLOR_CONFIANZA[nivel] }} />
      {nivel !== 'alta' ? (
        <Text className="text-xs font-semibold" style={{ color: COLOR_CONFIANZA[nivel] }}>
          {TEXTO_CONFIANZA[nivel]}
        </Text>
      ) : null}
    </View>
  );
}

/** Envuelve un campo y le pone el indicador de confianza arriba a la derecha. */
export function CampoConfianza({ confianza, children }: { confianza?: number | null; children: React.ReactNode }) {
  if (confianza === undefined || confianza === null) return <>{children}</>;
  return (
    <View>
      {children}
      <View style={{ position: 'absolute', right: 0, top: 0 }}>
        <PuntoConfianza valor={confianza} />
      </View>
    </View>
  );
}
