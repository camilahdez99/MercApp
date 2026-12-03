import { useEffect, useState } from 'react';
import { FlatList, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';

import { TarjetaProducto } from '@/components/productos/TarjetaProducto';
import { EncabezadoSecundario } from '@/components/EncabezadoSecundario';
import { Button, EstadoCarga, EstadoError, EstadoVacio, Screen } from '@/components/ui';
import { useProductos } from '@/hooks/useProductos';
import { rutas } from '@/lib/rutas';
import { colors } from '@/theme/colors';
import { LIMITES } from '@/lib/validacion';

export default function Productos() {
  const router = useRouter();
  const [texto, setTexto] = useState('');
  const [busqueda, setBusqueda] = useState('');

  // Espera a que dejes de escribir para no consultar en cada letra.
  useEffect(() => {
    const t = setTimeout(() => setBusqueda(texto), 300);
    return () => clearTimeout(t);
  }, [texto]);

  const { productos, cargando, error, refrescar, refrescando } = useProductos({ busqueda });
  const buscando = busqueda.trim().length > 0;

  let contenido: React.ReactNode;
  if (cargando) {
    contenido = <EstadoCarga />;
  } else if (error && productos.length === 0) {
    contenido = <EstadoError mensaje={error} onReintentar={refrescar} />;
  } else if (productos.length === 0) {
    contenido = buscando ? (
      <EstadoVacio emoji="🔎" titulo="No encontramos productos" descripcion="Prueba con otro nombre o revisa cómo lo escribiste." />
    ) : (
      <EstadoVacio
        emoji="🛒"
        titulo="Agrega tu primer producto"
        descripcion="Tu catálogo es la base para comparar precios entre tiendas."
      >
        <Button title="Agregar producto" onPress={() => router.push('/productos/nuevo')} />
      </EstadoVacio>
    );
  } else {
    contenido = (
      <FlatList
        data={productos}
        keyExtractor={(p) => p.id}
        renderItem={({ item }) => (
          <TarjetaProducto producto={item} onPress={() => router.push(rutas.detalleProducto(item.id))} />
        )}
        ItemSeparatorComponent={() => <View className="h-3" />}
        contentContainerClassName="pb-8"
        onRefresh={refrescar}
        refreshing={refrescando}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          error ? <Text className="font-normal mb-3 text-sm text-error">{error}</Text> : undefined
        }
      />
    );
  }

  return (
    <Screen>
      <EncabezadoSecundario titulo="Mis productos" />
      <View className="mb-4 gap-3">
        <TextInput
          value={texto}
          onChangeText={setTexto}
          placeholder="Buscar por nombre"
          placeholderTextColor={colors.inkMuted}
          returnKeyType="search"
          autoCorrect={false}
          maxLength={LIMITES.nombreProducto}
          className="font-normal h-12 rounded-2xl border-2 border-border bg-surface px-4 text-base text-ink"
        />
        <Button title="+ Nuevo producto" variant="secondary" onPress={() => router.push('/productos/nuevo')} />
      </View>
      {contenido}
    </Screen>
  );
}
