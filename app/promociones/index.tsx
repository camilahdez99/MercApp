import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { EncabezadoSecundario } from '@/components/EncabezadoSecundario';
import { ChipPromo } from '@/components/promociones/ChipPromo';
import { AvisoRecarga, Button, EstadoCarga, EstadoError, EstadoVacio, Screen } from '@/components/ui';
import { borrarPromocion, usePromociones, type PromoDetalle } from '@/hooks/usePromociones';
import { hoyBogota, textoVigencia } from '@/lib/promociones';
import { rutas } from '@/lib/rutas';
import { useToast } from '@/providers/ToastProvider';

function Tarjeta({
  promo,
  hoy,
  confirmando,
  ocupado,
  onPedirBorrar,
  onCancelar,
  onBorrar,
}: {
  promo: PromoDetalle;
  hoy: string;
  confirmando: boolean;
  ocupado: boolean;
  onPedirBorrar: () => void;
  onCancelar: () => void;
  onBorrar: () => void;
}) {
  const producto = [promo.productos?.nombre ?? 'Producto', promo.productos?.marca].filter(Boolean).join(' · ');
  return (
    <View className="gap-2 rounded-2xl border-2 border-border bg-surface p-4">
      <View className="flex-row items-start gap-3">
        <View className="flex-1 gap-0.5">
          <Text className="text-base font-semibold text-ink" numberOfLines={2}>
            {producto}
          </Text>
          <Text className="font-normal text-sm text-ink-muted">{promo.tiendas?.nombre ?? 'Tienda'}</Text>
          <Text className="font-normal text-xs text-ink-muted">{textoVigencia(promo, hoy)}</Text>
          {promo.descripcion ? <Text className="font-normal text-xs text-ink-muted">{promo.descripcion}</Text> : null}
        </View>
        <ChipPromo promo={promo} />
      </View>
      {confirmando ? (
        <View className="gap-2 border-t border-border pt-3">
          <Text className="text-sm font-semibold text-ink">¿Borrar esta promoción?</Text>
          <Button title="Sí, borrar" loading={ocupado} onPress={onBorrar} />
          <Button title="Cancelar" variant="ghost" disabled={ocupado} onPress={onCancelar} />
        </View>
      ) : (
        <Pressable onPress={onPedirBorrar} accessibilityRole="button" className="self-start py-1 active:opacity-70">
          <Text className="text-sm font-semibold text-error">Borrar</Text>
        </Pressable>
      )}
    </View>
  );
}

export default function Promociones() {
  const router = useRouter();
  const toast = useToast();
  const { vigentes, proximas, cargando, error, refrescar } = usePromociones();
  const [confirmandoId, setConfirmandoId] = useState<string | null>(null);
  const [borrandoId, setBorrandoId] = useState<string | null>(null);
  const hoy = hoyBogota();

  async function borrar(id: string) {
    setBorrandoId(id);
    const r = await borrarPromocion(id);
    setBorrandoId(null);
    if (!r.ok) {
      toast.error(r.error);
      return;
    }
    setConfirmandoId(null);
    toast.success('Promoción borrada.');
    await refrescar();
  }

  const tarjeta = (p: PromoDetalle) => (
    <Tarjeta
      key={p.id}
      promo={p}
      hoy={hoy}
      confirmando={confirmandoId === p.id}
      ocupado={borrandoId === p.id}
      onPedirBorrar={() => setConfirmandoId(p.id)}
      onCancelar={() => setConfirmandoId(null)}
      onBorrar={() => borrar(p.id)}
    />
  );

  if (cargando)
    return (
      <Screen>
        <EncabezadoSecundario titulo="Promociones" />
        <EstadoCarga />
      </Screen>
    );

  if (error && vigentes.length === 0 && proximas.length === 0)
    return (
      <Screen>
        <EncabezadoSecundario titulo="Promociones" />
        <EstadoError mensaje={error} onReintentar={refrescar} />
      </Screen>
    );

  const nueva = () => router.push(rutas.nuevaPromocion({}));

  if (vigentes.length === 0 && proximas.length === 0)
    return (
      <Screen>
        <EncabezadoSecundario titulo="Promociones" />
        <EstadoVacio
          emoji="🏷️"
          titulo="Aún no hay promociones"
          descripcion="Si ves una oferta en una tienda, regístrala y la tendremos en cuenta al comparar."
        >
          <Button title="Registrar promoción" onPress={nueva} />
        </EstadoVacio>
      </Screen>
    );

  return (
    <Screen>
      <EncabezadoSecundario titulo="Promociones" />
      <ScrollView contentContainerClassName="gap-4 pb-10" showsVerticalScrollIndicator={false}>
        {error ? <AvisoRecarga mensaje={error} onReintentar={refrescar} /> : null}
        <Button title="Registrar promoción" onPress={nueva} />
        <Text className="text-base font-semibold text-ink">Vigentes hoy</Text>
        {vigentes.length === 0 ? (
          <Text className="font-normal text-sm text-ink-muted">Hoy no hay promociones activas.</Text>
        ) : (
          vigentes.map(tarjeta)
        )}
        {proximas.length > 0 ? (
          <>
            <Text className="mt-2 text-base font-semibold text-ink">Próximas</Text>
            {proximas.map(tarjeta)}
          </>
        ) : null}
      </ScrollView>
    </Screen>
  );
}
