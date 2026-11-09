import { FlatList, View } from 'react-native';
import { useRouter } from 'expo-router';

import { EncabezadoHogar } from '@/components/EncabezadoHogar';
import { TarjetaTienda } from '@/components/tiendas/TarjetaTienda';
import { AvisoRecarga, Button, EstadoCarga, EstadoError, EstadoVacio, Screen } from '@/components/ui';
import { useTiendas } from '@/hooks/useTiendas';
import { rutas } from '@/lib/rutas';

export default function Tiendas() {
  const router = useRouter();
  const { tiendas, cargando, refrescando, error, refrescar } = useTiendas();

  if (cargando)
    return (
      <Screen>
        <EncabezadoHogar titulo="Tiendas" />
        <EstadoCarga />
      </Screen>
    );

  if (error && tiendas.length === 0)
    return (
      <Screen>
        <EncabezadoHogar titulo="Tiendas" />
        <EstadoError mensaje={error} onReintentar={refrescar} />
      </Screen>
    );

  return (
    <Screen>
      <EncabezadoHogar titulo="Tiendas" />
      {tiendas.length === 0 ? (
        <EstadoVacio
          emoji="🏪"
          titulo="Agrega tu primera tienda"
          descripcion="Registra los supermercados y tiendas de barrio donde haces tu mercado."
        >
          <Button title="Agregar tienda" onPress={() => router.push('/tiendas/nueva')} />
        </EstadoVacio>
      ) : (
        <FlatList
          data={tiendas}
          keyExtractor={(t) => t.id}
          renderItem={({ item }) => (
            <TarjetaTienda tienda={item} onPress={() => router.push(rutas.detalleTienda(item.id))} />
          )}
          ItemSeparatorComponent={() => <View className="h-3" />}
          contentContainerClassName="pb-4"
          refreshing={refrescando}
          onRefresh={refrescar}
          ListHeaderComponent={error ? <View className="mb-3"><AvisoRecarga mensaje={error} onReintentar={refrescar} /></View> : undefined}
          ListFooterComponent={
            <View className="mt-4">
              <Button title="Agregar tienda" onPress={() => router.push('/tiendas/nueva')} />
            </View>
          }
        />
      )}
    </Screen>
  );
}
