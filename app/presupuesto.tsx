import { useState } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { EncabezadoSecundario } from '@/components/EncabezadoSecundario';
import { Button, Field, Screen } from '@/components/ui';
import { actualizarPresupuesto } from '@/hooks/useEstadisticas';
import { parsearPresupuesto, presupuestoATexto } from '@/lib/estadisticas';
import { formatearPrecio } from '@/lib/formato';
import { validarPresupuesto } from '@/lib/validacion';
import { useAuth } from '@/providers/AuthProvider';
import { useToast } from '@/providers/ToastProvider';

export default function Presupuesto() {
  const router = useRouter();
  const toast = useToast();
  const { hogarActivo, refrescar } = useAuth();
  const actual = hogarActivo?.presupuesto_mensual ?? null;
  const esAdmin = hogarActivo?.rol === 'admin';
  const [texto, setTexto] = useState(presupuestoATexto(actual === null ? null : Number(actual)));
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState<'guardar' | 'quitar' | null>(null);

  function volver() {
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)');
  }

  async function guardar(valor: number | null) {
    if (!hogarActivo) return;
    setOcupado(valor === null ? 'quitar' : 'guardar');
    const r = await actualizarPresupuesto(hogarActivo.id, valor);
    if (!r.ok) {
      // Se conserva lo escrito para que pueda reintentar.
      setOcupado(null);
      setError(r.error);
      toast.error(r.error);
      return;
    }
    await refrescar();
    setOcupado(null);
    toast.success(valor === null ? 'Presupuesto quitado.' : '¡Presupuesto guardado!');
    volver();
  }

  function alGuardar() {
    const p = parsearPresupuesto(texto);
    if (!p.ok) {
      setError(p.error);
      return;
    }
    const errRango = p.valor === null ? null : validarPresupuesto(p.valor);
    if (errRango) {
      setError(errRango);
      return;
    }
    setError(null);
    void guardar(p.valor);
  }

  return (
    <Screen>
      <EncabezadoSecundario titulo="Presupuesto mensual" />
      <View className="gap-4">
        <Text className="font-normal text-sm text-ink-muted">
          {actual === null
            ? 'Define cuánto quiere gastar tu hogar al mes en el mercado. Te mostramos cómo vas en Inicio.'
            : `Hoy el presupuesto de ${hogarActivo?.nombre ?? 'tu hogar'} es ${formatearPrecio(Number(actual))} al mes.`}
        </Text>

        {esAdmin ? (
          <>
            <Field
              label="Pesos al mes"
              value={texto}
              onChangeText={(t) => {
                setTexto(t);
                setError(null);
              }}
              placeholder="Ej. 450.000"
              keyboardType="number-pad"
              maxLength={14}
              inputMode="numeric"
              error={error}
              editable={ocupado === null}
              onSubmitEditing={alGuardar}
              returnKeyType="done"
            />
            <Button title="Guardar presupuesto" loading={ocupado === 'guardar'} disabled={ocupado !== null} onPress={alGuardar} />
            {actual !== null ? (
              <Button
                title="Quitar presupuesto"
                variant="ghost"
                loading={ocupado === 'quitar'}
                disabled={ocupado !== null}
                onPress={() => void guardar(null)}
              />
            ) : null}
          </>
        ) : (
          <View className="gap-2 rounded-2xl bg-primary-tint p-4">
            <Text className="text-base font-semibold text-primary-dark">
              {actual === null ? 'Este hogar aún no tiene presupuesto' : formatearPrecio(Number(actual))}
            </Text>
            <Text className="font-normal text-sm text-ink">
              Solo quien administra el hogar puede cambiar el presupuesto. Si quieres ajustarlo, pídeselo a esa persona.
            </Text>
          </View>
        )}
      </View>
    </Screen>
  );
}
