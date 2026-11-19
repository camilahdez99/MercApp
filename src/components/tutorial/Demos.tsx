// Ejemplos ilustrativos de cada paso del tutorial: los datos son fijos, no del usuario.
import type { ComponentProps } from 'react';
import { Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { colors } from '@/theme/colors';

export type TipoDemo = 'bienvenida' | 'tiendas' | 'precios' | 'comparar' | 'lista';

const entrada = (i: number) => FadeInDown.delay(140 + i * 130).springify().damping(14);

function Fila({
  i,
  icono,
  titulo,
  detalle,
  derecha,
  destacada,
}: {
  i: number;
  icono: ComponentProps<typeof Ionicons>['name'];
  titulo: string;
  detalle?: string;
  derecha?: React.ReactNode;
  destacada?: boolean;
}) {
  return (
    <Animated.View entering={entrada(i)}>
      <View
        className={`flex-row items-center gap-3 rounded-2xl border-2 bg-surface px-3.5 py-2.5 ${
          destacada ? 'border-marca-menta' : 'border-marca-arena'
        }`}
      >
        <View className="h-10 w-10 items-center justify-center rounded-xl bg-marca-hero">
          <Ionicons name={icono} size={20} color={colors.marca.bosque} />
        </View>
        <View className="min-w-0 flex-1">
          <Text className="font-nunito-bold text-[15px] text-marca-pizarra">{titulo}</Text>
          {detalle ? <Text className="font-nunito text-[13px] text-marca-gris">{detalle}</Text> : null}
        </View>
        {derecha}
      </View>
    </Animated.View>
  );
}

function Precio({ valor }: { valor: string }) {
  return <Text className="font-nunito-extrabold text-[17px] text-marca-bosque">{valor}</Text>;
}

function Escenario({ i, titulo, total, ganador }: { i: number; titulo: string; total: string; ganador?: boolean }) {
  return (
    <Animated.View entering={entrada(i)} style={{ flex: 1 }}>
      <View
        className={`gap-1 rounded-2xl border-2 bg-surface p-3.5 ${
          ganador ? 'border-marca-menta' : 'border-marca-arena'
        }`}
      >
        <Text className="font-nunito-bold text-sm text-marca-pizarra">{titulo}</Text>
        <Text className="font-nunito-extrabold text-[22px] text-marca-bosque">{total}</Text>
        <View className={`self-start rounded-full px-2 py-0.5 ${ganador ? 'bg-marca-hero' : ''}`}>
          <Text className="font-nunito-bold text-xs text-marca-bosque">{ganador ? 'Más barato' : ' '}</Text>
        </View>
      </View>
    </Animated.View>
  );
}

export function Demo({ tipo }: { tipo: TipoDemo }) {
  if (tipo === 'bienvenida') {
    return (
      <View className="gap-2.5">
        <Fila i={0} icono="storefront-outline" titulo="Guarda tus tiendas" />
        <Fila i={1} icono="pricetag-outline" titulo="Anota los precios" />
        <Fila i={2} icono="wallet-outline" titulo="Gasta menos cada semana" />
      </View>
    );
  }
  if (tipo === 'tiendas') {
    return (
      <View className="gap-2.5">
        <Fila
          i={0}
          icono="storefront-outline"
          titulo="Tienda del barrio"
          detalle="Tu favorita"
          destacada
          derecha={<Ionicons name="heart" size={20} color="#FFB4A2" />}
        />
        <Fila i={1} icono="cart-outline" titulo="Supermercado" detalle="Centro comercial" />
        <Fila i={2} icono="basket-outline" titulo="Plaza de mercado" detalle="Los sábados" />
      </View>
    );
  }
  if (tipo === 'precios') {
    return (
      <View className="gap-2.5">
        <Fila i={0} icono="nutrition-outline" titulo="Arroz 1 kg" detalle="Tienda del barrio · hoy" derecha={<Precio valor="$4.500" />} />
        <Fila i={1} icono="water-outline" titulo="Aceite 900 ml" detalle="Supermercado · ayer" derecha={<Precio valor="$12.900" />} />
      </View>
    );
  }
  if (tipo === 'comparar') {
    return (
      <View className="gap-2.5">
        <Fila
          i={0}
          icono="storefront-outline"
          titulo="Tienda del barrio"
          detalle="Más barato"
          destacada
          derecha={<Precio valor="$4.500" />}
        />
        <Fila i={1} icono="cart-outline" titulo="Supermercado" derecha={<Precio valor="$5.200" />} />
        <Fila i={2} icono="basket-outline" titulo="Plaza de mercado" derecha={<Precio valor="$5.600" />} />
      </View>
    );
  }
  return (
    <View className="gap-3">
      <View className="flex-row gap-2.5">
        <Escenario i={0} titulo="Una tienda" total="$52.300" />
        <Escenario i={1} titulo="Varias tiendas" total="$47.800" ganador />
      </View>
      <Animated.View entering={entrada(2)}>
        <Text className="text-center font-nunito-extrabold text-lg text-marca-enlace">Ahorras $4.500</Text>
      </Animated.View>
    </View>
  );
}
