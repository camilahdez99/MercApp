import { useEffect, useRef, useState } from 'react';
import { Image, Text, View } from 'react-native';
import { useLocalSearchParams, useNavigation, useRouter } from 'expo-router';

import { EncabezadoSecundario } from '@/components/EncabezadoSecundario';
import { FormularioPrecio, type DatosPrecio } from '@/components/precios/FormularioPrecio';
import { ProductoDesdeFoto } from '@/components/precios/ProductoDesdeFoto';
import { Button, EstadoCarga, EstadoError, EstadoVacio, Screen } from '@/components/ui';
import { formatearFecha } from '@/components/productos/unidades';
import { borrarFotoEtiqueta, urlFotoEtiqueta, useLecturaEtiqueta } from '@/hooks/useLecturaEtiqueta';
import { registrarPrecioFoto } from '@/hooks/usePrecios';
import { useTiendas } from '@/hooks/useTiendas';
import type { Resultado } from '@/lib/errores';
import { rutas } from '@/lib/rutas';
import { useToast } from '@/providers/ToastProvider';
import { lecturaVacia } from '../../supabase/functions/_shared/etiqueta';

const TITULO = 'Confirmar precio';

export default function ConfirmarFoto() {
  const { fotoPath, fechaFoto } = useLocalSearchParams<{ fotoPath?: string; fechaFoto?: string }>();
  const router = useRouter();
  const navigation = useNavigation();
  const toast = useToast();
  const tiendas = useTiendas({ soloActivas: true });
  const lectura = useLecturaEtiqueta(fotoPath);
  const [url, setUrl] = useState<string | null>(null);
  const guardado = useRef(false);

  useEffect(() => {
    if (!fotoPath) return;
    let vigente = true;
    urlFotoEtiqueta(fotoPath).then((u) => vigente && setUrl(u));
    return () => {
      vigente = false;
    };
  }, [fotoPath]);

  // Si se sale sin guardar (atrás, cancelar), la foto subida se borra del bucket.
  // `beforeRemove` cubre la navegación de la app; en la web el botón "atrás" del
  // navegador no lo dispara, por eso también se borra al desmontar la pantalla.
  useEffect(() => {
    if (!fotoPath) return;
    let borrada = false;
    const borrar = () => {
      if (guardado.current || borrada) return;
      borrada = true;
      void borrarFotoEtiqueta(fotoPath);
    };
    // `beforeRemove` existe en React Navigation pero Expo Router no lo tipa.
    const escuchable = navigation as unknown as {
      addListener: (evento: string, cb: () => void) => () => void;
    };
    const quitar = escuchable.addListener('beforeRemove', borrar);
    return () => {
      quitar();
      borrar();
    };
  }, [navigation, fotoPath]);

  async function guardar(datos: DatosPrecio): Promise<Resultado<unknown>> {
    if (!fotoPath) return { ok: false, error: 'No encontramos la foto. Vuelve a tomarla.' };
    const r = lectura.respuesta;
    const res = await registrarPrecioFoto({
      ...datos,
      fotoPath,
      lecturaIa: r ? { ...r.lectura, modelo: r.modelo } : null,
      confianzaIa: r ? r.confianza : null,
    });
    if (res.ok) {
      guardado.current = true;
      toast.success('¡Precio guardado!');
      router.replace(rutas.detalleProducto(datos.productoId));
    }
    return res;
  }

  if (!fotoPath)
    return (
      <Screen>
        <EncabezadoSecundario titulo={TITULO} />
        <EstadoVacio emoji="📷" titulo="No hay foto para confirmar" descripcion="Toma una foto de la etiqueta para empezar.">
          <Button title="Tomar una foto" onPress={() => router.replace('/(tabs)/escanear')} />
        </EstadoVacio>
      </Screen>
    );

  if (tiendas.cargando || lectura.cargando)
    return (
      <Screen>
        <EncabezadoSecundario titulo={TITULO} />
        <EstadoCarga mensaje="Leyendo la etiqueta..." />
      </Screen>
    );

  if (tiendas.error && tiendas.tiendas.length === 0)
    return (
      <Screen>
        <EncabezadoSecundario titulo={TITULO} />
        <EstadoError mensaje={tiendas.error} onReintentar={tiendas.refrescar} />
      </Screen>
    );

  if (tiendas.tiendas.length === 0)
    return (
      <Screen>
        <EncabezadoSecundario titulo={TITULO} />
        <EstadoVacio
          emoji="🏪"
          titulo="Necesitas una tienda activa"
          descripcion="Para registrar un precio, primero agrega una tienda o activa una que tengas guardada."
        >
          <Button title="Agregar una tienda" onPress={() => router.push('/tiendas/nueva')} />
        </EstadoVacio>
      </Screen>
    );

  const r = lectura.respuesta;
  const datos = r?.lectura ?? lecturaVacia();
  const tiendaSugerida = tiendas.tiendas.find((t) => t.id === r?.sugerencias.tienda_id)?.id ?? null;
  const fecha = fechaFoto ? formatearFecha(fechaFoto) : '';

  const encabezado = (
    <View className="gap-3">
      {url ? (
        <Image
          source={{ uri: url }}
          accessibilityLabel="Foto de la etiqueta"
          resizeMode="contain"
          style={{ width: '100%', height: 200, borderRadius: 16, backgroundColor: '#EFEAE2' }}
        />
      ) : null}
      {lectura.simulada ? (
        <View className="self-start rounded-full bg-primary-tint px-3 py-1">
          <Text className="text-xs font-bold text-primary-dark">Lectura de prueba</Text>
        </View>
      ) : null}
      {lectura.error ? (
        <View className="gap-2 rounded-2xl border-2 border-accent bg-surface p-4">
          <Text className="font-normal text-sm text-ink">{lectura.error}</Text>
          <Button title="Intentar leerla otra vez" variant="secondary" onPress={lectura.reintentar} />
        </View>
      ) : (
        <Text className="font-normal text-sm text-ink-muted">
          Revisa los datos antes de guardar. Los puntos de color muestran qué tan segura fue la lectura.
        </Text>
      )}
    </View>
  );

  return (
    <Screen>
      <EncabezadoSecundario titulo={TITULO} />
      <FormularioPrecio
        tiendas={tiendas.tiendas}
        tiendaInicialId={tiendaSugerida}
        productoInicial={null}
        precioInicial={datos.precio}
        fechaInicial={fecha}
        confianza={
          r
            ? {
                tienda: tiendaSugerida ? r.confianza.tienda_detectada : undefined,
                producto: r.confianza.nombre,
                precio: r.confianza.precio,
              }
            : undefined
        }
        textoBoton="Confirmar y guardar"
        encabezado={encabezado}
        renderProducto={(p) => (
          <ProductoDesdeFoto
            {...p}
            lectura={datos}
            sugeridos={r?.sugerencias.productos ?? []}
          />
        )}
        onGuardar={guardar}
      />
    </Screen>
  );
}
