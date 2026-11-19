import { useMemo, useState } from 'react';
import { ScrollView, Text, View, type LayoutChangeEvent } from 'react-native';
import { useRouter } from 'expo-router';

import { EncabezadoSecundario } from '@/components/EncabezadoSecundario';
import { formatearPresentacion } from '@/components/productos/unidades';
import { chipEscenarios, sinResultados, textoReferencia } from '@/components/optimizar/calculos';
import { SelectorLimite } from '@/components/optimizar/SelectorLimite';
import { TarjetaEscenario, type DatosItem } from '@/components/optimizar/TarjetaEscenario';
import { AvisoRecarga, Button, EstadoCarga, EstadoError, EstadoVacio, Screen } from '@/components/ui';
import { useLista, type ItemLista } from '@/hooks/useLista';
import { aplicarEscenario, useOptimizacion, type EscenarioSalida } from '@/hooks/useOptimizador';
import { useProductos } from '@/hooks/useProductos';
import { useTiendas } from '@/hooks/useTiendas';
import { rutas } from '@/lib/rutas';
import { useToast } from '@/providers/ToastProvider';

/** A partir de este ancho los dos escenarios van lado a lado; si no, apilados. */
const ANCHO_LADO_A_LADO = 640;

function textoCantidad(item: ItemLista): string {
  if (item.unidad) return formatearPresentacion(item.cantidad, item.unidad);
  const n = String(item.cantidad).replace('.', ',');
  return `${n} ${item.cantidad === 1 ? 'empaque' : 'empaques'}`;
}

export default function OptimizarLista() {
  const router = useRouter();
  const toast = useToast();
  const { lista, items, cargando: cargandoLista, error: errorLista, refrescar: refrescarLista } = useLista();
  const { productos } = useProductos();
  const { tiendas } = useTiendas();
  const [limite, setLimite] = useState<number | null>(null);
  const [ancho, setAncho] = useState(0);
  const [aplicando, setAplicando] = useState<EscenarioSalida['tipo'] | null>(null);

  const optimizacion = useOptimizacion(lista && items.length > 0 ? lista.id : null, limite);
  const resultado = optimizacion.data;

  const datosItems = useMemo(
    () =>
      new Map<string, DatosItem>(
        items.map((i) => [i.id, { nombre: i.grupos_equivalencia?.nombre ?? 'Producto', cantidad: textoCantidad(i) }])
      ),
    [items]
  );
  const nombresProductos = useMemo(
    () =>
      new Map<string, string>(
        productos.map((p) => [
          p.id,
          [p.marca, p.nombre, formatearPresentacion(p.cantidad, p.unidad)].filter(Boolean).join(' · '),
        ])
      ),
    [productos]
  );

  const encabezado = <EncabezadoSecundario titulo="Optimizar mi lista" />;

  function volverALista() {
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)/lista');
  }

  async function elegir(escenario: EscenarioSalida) {
    if (!lista || aplicando) return;
    setAplicando(escenario.tipo);
    const r = await aplicarEscenario(
      lista.id,
      escenario,
      items.map((i) => i.id)
    );
    setAplicando(null);
    if (!r.ok) {
      toast.error(r.error);
      return;
    }
    toast.success('¡Listo! Tu lista quedó organizada.');
    volverALista();
  }

  function alMedir(e: LayoutChangeEvent) {
    setAncho(e.nativeEvent.layout.width);
  }

  if (cargandoLista) {
    return (
      <Screen>
        {encabezado}
        <EstadoCarga />
      </Screen>
    );
  }
  if (errorLista && !lista) {
    return (
      <Screen>
        {encabezado}
        <EstadoError mensaje={errorLista} onReintentar={refrescarLista} />
      </Screen>
    );
  }
  if (!lista || items.length === 0) {
    return (
      <Screen>
        {encabezado}
        <EstadoVacio
          emoji="🧺"
          titulo="Tu lista está vacía"
          descripcion="Agrega lo que necesitas y después te mostramos dónde conviene comprarlo."
        >
          <Button title="Ir a mi lista" variant="secondary" onPress={volverALista} />
        </EstadoVacio>
      </Screen>
    );
  }

  if (optimizacion.cargando && !resultado) {
    return (
      <Screen>
        {encabezado}
        <EstadoCarga mensaje="Buscando tu mejor compra…" />
      </Screen>
    );
  }
  if (optimizacion.error && !resultado) {
    return (
      <Screen>
        {encabezado}
        <EstadoError mensaje={optimizacion.error} onReintentar={optimizacion.reintentar} />
      </Screen>
    );
  }
  if (!resultado) {
    return (
      <Screen>
        {encabezado}
        <EstadoCarga />
      </Screen>
    );
  }

  if (sinResultados(resultado)) {
    const faltantes = resultado.una_tienda.faltantes.map((id) => datosItems.get(id)?.nombre ?? 'un producto');
    return (
      <Screen>
        {encabezado}
        <EstadoVacio
          emoji="🏷️"
          titulo="Aún no podemos calcular"
          descripcion={
            tiendas.some((t) => t.activa)
              ? `Faltan precios de: ${faltantes.join(', ')}. Registra algunos y vuelve a intentarlo.`
              : 'Activa al menos una tienda y registra precios para comparar.'
          }
        >
          <View className="gap-2">
            <Button title="Registrar un precio" onPress={() => router.push(rutas.registrarPrecio({}))} />
            <Button title="Reintentar" variant="secondary" onPress={optimizacion.reintentar} />
            <Button title="Volver a mi lista" variant="ghost" onPress={volverALista} />
          </View>
        </EstadoVacio>
      </Screen>
    );
  }

  const chip = chipEscenarios(resultado);
  const nombreReferencia =
    tiendas.find((t) => t.id === resultado.referencia.tienda_id)?.nombre ?? null;
  const ladoALado = ancho >= ANCHO_LADO_A_LADO;
  const ocupado = aplicando !== null;
  // Mientras se recalcula, lo que se ve puede ser viejo: no se deja elegir hasta tener el resultado nuevo.
  const recalculando = optimizacion.cargando;

  const tarjeta = (e: EscenarioSalida, titulo: string, descripcion: string) => (
    <TarjetaEscenario
      escenario={e}
      titulo={titulo}
      descripcion={descripcion}
      chip={chip?.tipo === e.tipo ? chip.etiqueta : null}
      modoReferencia={resultado.referencia.modo}
      items={datosItems}
      productos={nombresProductos}
      aplicando={aplicando === e.tipo}
      bloqueado={ocupado || recalculando}
      onElegir={() => void elegir(e)}
      onRegistrarPrecios={() => router.push(rutas.registrarPrecio({}))}
    />
  );

  return (
    <Screen>
      {encabezado}
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ gap: 12, paddingBottom: 24 }}
        showsVerticalScrollIndicator={false}
      >
        {optimizacion.error ? <AvisoRecarga mensaje={optimizacion.error} onReintentar={optimizacion.reintentar} /> : null}

        <Text className="font-normal text-sm text-ink-muted">{textoReferencia(resultado, nombreReferencia)}</Text>

        <SelectorLimite limite={limite} onCambiar={setLimite} deshabilitado={ocupado || optimizacion.cargando} />

        <View onLayout={alMedir} className={ladoALado ? 'flex-row items-start gap-3' : 'gap-3'}>
          <View className={ladoALado ? 'flex-1' : undefined}>
            {tarjeta(resultado.una_tienda, 'Una sola tienda', 'Todo en la tienda donde sale más barato.')}
          </View>
          <View className={ladoALado ? 'flex-1' : undefined}>
            {tarjeta(
              resultado.varias_tiendas,
              'Varias tiendas',
              limite === null ? 'Cada cosa donde sale más barata.' : `Cada cosa donde sale más barata, en máximo ${limite} tiendas.`
            )}
          </View>
        </View>

        <Text className="font-normal text-center text-xs text-ink-muted">
          Los precios son los últimos que se registraron. Al elegir, tu lista guarda dónde comprar cada cosa.
        </Text>
      </ScrollView>
    </Screen>
  );
}
