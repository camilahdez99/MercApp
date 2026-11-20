import { useState } from 'react';
import { ScrollView, Switch, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';

import { EncabezadoSecundario } from '@/components/EncabezadoSecundario';
import { EliminarTienda } from '@/components/tiendas/EliminarTienda';
import { PreciosDeTienda } from '@/components/tiendas/PreciosDeTienda';
import { Chip, Iniciales } from '@/components/tiendas/TarjetaTienda';
import { etiquetaTipo } from '@/components/tiendas/tipos';
import { AvisoRecarga, Button, EstadoCarga, EstadoError, EstadoVacio, Screen } from '@/components/ui';
import { actualizarTienda, eliminarTienda, useTienda } from '@/hooks/useTiendas';
import { rutas } from '@/lib/rutas';
import { useToast } from '@/providers/ToastProvider';
import { colors } from '@/theme/colors';

function Fila({ titulo, valor, onChange }: { titulo: string; valor: boolean; onChange: (v: boolean) => void }) {
  return (
    <View className="flex-row items-center justify-between py-1">
      <Text className="text-sm font-medium text-ink">{titulo}</Text>
      <Switch
        value={valor}
        onValueChange={onChange}
        accessibilityLabel={titulo}
        trackColor={{ false: colors.border, true: colors.primary }}
        thumbColor={colors.surface}
      />
    </View>
  );
}

export default function DetalleTienda() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();
  const { data: tienda, cargando, error, refrescar } = useTienda(id);
  const [ocupado, setOcupado] = useState(false);

  async function cambiar(cambios: { favorita?: boolean; activa?: boolean }, aviso: string) {
    setOcupado(true);
    const r = await actualizarTienda(id, cambios);
    setOcupado(false);
    if (!r.ok) {
      toast.error(r.error);
      return;
    }
    toast.success(aviso);
    await refrescar();
  }

  async function eliminar() {
    setOcupado(true);
    const r = await eliminarTienda(id);
    setOcupado(false);
    if (!r.ok) {
      toast.error(r.error);
      return;
    }
    toast.success('Tienda eliminada.');
    router.replace('/(tabs)/tiendas');
  }

  if (cargando)
    return (
      <Screen>
        <EncabezadoSecundario titulo="Tienda" />
        <EstadoCarga />
      </Screen>
    );

  if (error && !tienda)
    return (
      <Screen>
        <EncabezadoSecundario titulo="Tienda" />
        <EstadoError mensaje={error} onReintentar={refrescar} />
      </Screen>
    );

  if (!tienda)
    return (
      <Screen>
        <EncabezadoSecundario titulo="Tienda" />
        <EstadoVacio
          emoji="🤷"
          titulo="Esta tienda ya no existe"
          descripcion="Puede que alguien del hogar la haya eliminado."
        >
          <Button title="Ver mis tiendas" onPress={() => router.replace('/(tabs)/tiendas')} />
        </EstadoVacio>
      </Screen>
    );

  return (
    <Screen>
      <EncabezadoSecundario titulo={tienda.nombre} />
      <ScrollView contentContainerClassName="gap-5 pb-8" showsVerticalScrollIndicator={false}>
        {error ? <AvisoRecarga mensaje={error} onReintentar={refrescar} /> : null}
        <View className="flex-row items-center gap-3 rounded-2xl border-2 border-border bg-surface p-4">
          <Iniciales nombre={tienda.nombre} activa={tienda.activa} />
          <View className="flex-1 gap-1">
            <Text className="font-normal text-xs text-ink-muted">{etiquetaTipo(tienda.tipo)}</Text>
            <Text className="font-normal text-sm text-ink">{tienda.direccion ?? 'Sin dirección'}</Text>
            {tienda.favorita || !tienda.activa ? (
              <View className="mt-0.5 flex-row gap-1.5">
                {tienda.favorita ? <Chip texto="Favorita" tono="verde" /> : null}
                {!tienda.activa ? <Chip texto="Desactivada" tono="gris" /> : null}
              </View>
            ) : null}
          </View>
        </View>

        <View className="rounded-2xl border-2 border-border bg-surface px-4 py-2">
          <Fila
            titulo="Tienda favorita"
            valor={tienda.favorita}
            onChange={(v) =>
              cambiar({ favorita: v }, v ? 'Marcada como favorita.' : 'Ya no es favorita.')
            }
          />
          <Fila
            titulo="Tienda activa"
            valor={tienda.activa}
            onChange={(v) => cambiar({ activa: v }, v ? 'Tienda activada.' : 'Tienda desactivada.')}
          />
          {!tienda.activa ? (
            <Text className="font-normal pb-2 text-xs text-ink-muted">
              Mientras esté desactivada no entra en comparaciones ni en listas.
            </Text>
          ) : null}
        </View>

        <PreciosDeTienda
          tiendaId={tienda.id}
          onRegistrar={() => router.push(rutas.registrarPrecio({ tiendaId: tienda.id }))}
        />

        <View className="gap-2">
          <Button
            title="Registrar promoción"
            variant="secondary"
            onPress={() => router.push(rutas.nuevaPromocion({ tiendaId: tienda.id }))}
          />
          <Button title="Ver promociones" variant="ghost" onPress={() => router.push(rutas.promociones)} />
          <Button
            title="Editar tienda"
            variant="secondary"
            onPress={() =>
              router.push({ pathname: '/tiendas/[id]/editar', params: { id: tienda.id } })
            }
            disabled={ocupado}
          />
          <EliminarTienda
            activa={tienda.activa}
            ocupado={ocupado}
            onEliminar={eliminar}
            onDesactivar={() => cambiar({ activa: false }, 'Tienda desactivada.')}
          />
        </View>
      </ScrollView>
    </Screen>
  );
}
