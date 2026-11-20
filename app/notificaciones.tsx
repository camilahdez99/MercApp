import { useState } from 'react';
import { FlatList, Pressable, RefreshControl, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { EncabezadoSecundario } from '@/components/EncabezadoSecundario';
import { FilaNotificacion } from '@/components/alertas/FilaNotificacion';
import { Button, EstadoCarga, EstadoError, EstadoVacio, Screen } from '@/components/ui';
import { useNotificaciones, type Notificacion } from '@/hooks/useNotificaciones';
import { rutas } from '@/lib/rutas';
import { useToast } from '@/providers/ToastProvider';

export default function Notificaciones() {
  const router = useRouter();
  const toast = useToast();
  const { notificaciones, noLeidas, cargando, error, refrescar, marcarLeida, marcarTodasLeidas } =
    useNotificaciones();
  const [refrescando, setRefrescando] = useState(false);

  async function abrir(n: Notificacion) {
    if (!n.leida) void marcarLeida(n.id);
    if (n.producto_id) router.push(rutas.detalleProducto(n.producto_id));
  }

  async function todasLeidas() {
    const ok = await marcarTodasLeidas();
    if (!ok) toast.error('No pudimos marcarlas. Intenta de nuevo.');
  }

  async function recargar() {
    setRefrescando(true);
    await refrescar();
    setRefrescando(false);
  }

  const encabezado = <EncabezadoSecundario titulo="Alertas" />;

  if (cargando && notificaciones.length === 0) {
    return (
      <Screen>
        {encabezado}
        <EstadoCarga />
      </Screen>
    );
  }

  if (error && notificaciones.length === 0) {
    return (
      <Screen>
        {encabezado}
        <EstadoError mensaje={error} onReintentar={refrescar} />
      </Screen>
    );
  }

  return (
    <Screen>
      {encabezado}
      {notificaciones.length === 0 ? (
        <View className="flex-1">
          <EstadoVacio
            emoji="🔔"
            titulo="Todo tranquilo por ahora"
            descripcion="Cuando haya precios más bajos o promociones para ti, te avisamos aquí."
          >
            <Button title="Configurar alertas" variant="secondary" onPress={() => router.push(rutas.alertas)} />
          </EstadoVacio>
        </View>
      ) : (
        <FlatList
          data={notificaciones}
          keyExtractor={(n) => n.id}
          renderItem={({ item }) => <FilaNotificacion item={item} onPress={() => void abrir(item)} />}
          ItemSeparatorComponent={() => <View className="h-2" />}
          refreshControl={<RefreshControl refreshing={refrescando} onRefresh={() => void recargar()} />}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 32 }}
          ListHeaderComponent={
            <View className="mb-3 flex-row items-center justify-between">
              <Text className="font-normal text-sm text-ink-muted">
                {noLeidas === 0 ? 'Estás al día' : noLeidas === 1 ? '1 sin leer' : `${noLeidas} sin leer`}
              </Text>
              {noLeidas > 0 ? (
                <Pressable
                  onPress={() => void todasLeidas()}
                  accessibilityRole="button"
                  hitSlop={8}
                  className="active:opacity-70"
                >
                  <Text className="text-sm font-bold text-primary">Marcar todas como leídas</Text>
                </Pressable>
              ) : null}
            </View>
          }
          ListFooterComponent={
            <Pressable
              onPress={() => router.push(rutas.alertas)}
              accessibilityRole="link"
              className="mt-4 items-center py-2 active:opacity-70"
            >
              <Text className="text-sm font-bold text-primary">Configurar alertas</Text>
            </Pressable>
          }
        />
      )}
    </Screen>
  );
}
