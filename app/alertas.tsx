import { useCallback, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';

import { EncabezadoSecundario } from '@/components/EncabezadoSecundario';
import { FilaConfigAlerta } from '@/components/alertas/FilaConfigAlerta';
import { EstadoCarga, EstadoError, Screen } from '@/components/ui';
import { useConsulta } from '@/hooks/useConsulta';
import { mensajeError } from '@/lib/errores';
import { combinarConfig, type ConfigAlerta } from '@/lib/notificaciones';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/providers/AuthProvider';
import { useToast } from '@/providers/ToastProvider';

export default function ConfigurarAlertas() {
  const { session } = useAuth();
  const toast = useToast();
  const uid = session?.user.id ?? null;
  const [guardando, setGuardando] = useState<string | null>(null);

  const consulta = useConsulta(uid ? `alertas-config:${uid}` : null, () =>
    supabase.from('alertas_config').select('tipo, activa, umbral_pct').eq('usuario_id', uid!)
  );
  const configs = combinarConfig(consulta.data);

  const cambiar = useCallback(
    async (actual: ConfigAlerta, cambio: { activa?: boolean; umbral?: number }) => {
      if (!uid) return;
      setGuardando(actual.tipo);
      try {
        const { error } = await supabase.from('alertas_config').upsert(
          {
            usuario_id: uid,
            tipo: actual.tipo,
            activa: cambio.activa ?? actual.activa,
            umbral_pct: cambio.umbral ?? actual.umbral,
          },
          { onConflict: 'usuario_id,tipo' }
        );
        if (error) toast.error(mensajeError(error));
        else await consulta.refrescar();
      } catch (e) {
        toast.error(mensajeError(e));
      } finally {
        setGuardando(null);
      }
    },
    [uid, toast, consulta]
  );

  const encabezado = <EncabezadoSecundario titulo="Configurar alertas" />;

  if (consulta.cargando) {
    return (
      <Screen>
        {encabezado}
        <EstadoCarga />
      </Screen>
    );
  }
  if (consulta.error && !consulta.data) {
    return (
      <Screen>
        {encabezado}
        <EstadoError mensaje={consulta.error} onReintentar={consulta.refrescar} />
      </Screen>
    );
  }

  return (
    <Screen>
      {encabezado}
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 32 }}>
        <Text className="font-normal mb-3 text-sm text-ink-muted">
          Elige de qué quieres que te avisemos. Las alertas llegan a tu bandeja dentro de la app.
        </Text>
        <View className="gap-2.5">
          {configs.map((c) => (
            <FilaConfigAlerta
              key={`${c.tipo}:${c.umbral}`}
              config={c}
              guardando={guardando === c.tipo}
              onCambiar={(cambio) => void cambiar(c, cambio)}
            />
          ))}
        </View>
      </ScrollView>
    </Screen>
  );
}
