import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';

import { Opcion } from '@/components/productos/Opcion';
import { SelectorGrupo } from '@/components/productos/SelectorGrupo';
import { esTipoMedida, esUnidad, leerCantidad, UNIDADES_POR_TIPO } from '@/components/productos/unidades';
import { Button, Field } from '@/components/ui';
import { useCategorias } from '@/hooks/useGrupos';
import type { Resultado } from '@/lib/errores';
import { filtrarCantidad, LIMITES, validarCantidadProducto, validarTexto } from '@/lib/validacion';
import { useToast } from '@/providers/ToastProvider';
import type { TipoMedida, Unidad } from '@/types/database.types';
import type { DatosProducto, Grupo } from '@/types/dominio';

export type ValoresIniciales = {
  nombre: string;
  marca: string | null;
  cantidad: number;
  unidad: string;
  grupoId: string;
  tipoMedida: string;
  categoriaId: string | null;
};

type Props = {
  inicial?: ValoresIniciales;
  textoBoton: string;
  onGuardar: (datos: DatosProducto) => Promise<Resultado<unknown>>;
};

export function FormularioProducto({ inicial, textoBoton, onGuardar }: Props) {
  const toast = useToast();
  const { categorias } = useCategorias();

  const [nombre, setNombre] = useState(inicial?.nombre ?? '');
  const [marca, setMarca] = useState(inicial?.marca ?? '');
  const [cantidad, setCantidad] = useState(inicial ? String(inicial.cantidad).replace('.', ',') : '');
  const [grupoId, setGrupoId] = useState<string | null>(inicial?.grupoId ?? null);
  const [tipo, setTipo] = useState<TipoMedida | null>(
    inicial && esTipoMedida(inicial.tipoMedida) ? inicial.tipoMedida : null
  );
  const [categoriaId, setCategoriaId] = useState<string | null>(inicial?.categoriaId ?? null);
  const [unidad, setUnidad] = useState<Unidad | null>(
    inicial && esUnidad(inicial.unidad) ? inicial.unidad : null
  );
  const [errores, setErrores] = useState<{ nombre?: string; marca?: string; grupo?: string; cantidad?: string; unidad?: string }>({});
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  const unidades = tipo ? UNIDADES_POR_TIPO[tipo] : [];
  const nombreCategoria = categorias.find((c) => c.id === categoriaId)?.nombre ?? null;

  function elegirGrupo(g: Grupo) {
    setGrupoId(g.id);
    setCategoriaId(g.categoria_id);
    if (esTipoMedida(g.tipo_medida)) {
      setTipo(g.tipo_medida);
      const permitidas = UNIDADES_POR_TIPO[g.tipo_medida];
      // Si la unidad elegida no sirve para este grupo, se limpia (o se pone la única posible).
      setUnidad((u) => (u && permitidas.includes(u) ? u : permitidas.length === 1 ? permitidas[0] : null));
    }
    setErrores((e) => ({ ...e, grupo: undefined, unidad: undefined }));
  }

  async function guardar() {
    const nuevos: typeof errores = {};
    const nombreLimpio = nombre.trim();
    const cant = leerCantidad(cantidad);
    const errNombre = validarTexto(nombreLimpio, {
      campo: 'el nombre del producto',
      max: LIMITES.nombreProducto,
      obligatorio: true,
    });
    if (errNombre) nuevos.nombre = errNombre;
    const errMarca = validarTexto(marca, { campo: 'la marca', max: LIMITES.marca });
    if (errMarca) nuevos.marca = errMarca;
    if (!grupoId || !tipo) nuevos.grupo = 'Elige un grupo o crea uno nuevo.';
    if (cant === null) nuevos.cantidad = 'Escribe una cantidad mayor que cero.';
    else {
      const errCant = validarCantidadProducto(cant);
      if (errCant) nuevos.cantidad = errCant;
    }
    if (tipo && !unidad) nuevos.unidad = 'Elige la unidad.';
    setErrores(nuevos);
    setErrorGeneral(null);
    if (Object.keys(nuevos).length > 0 || !grupoId || !unidad || cant === null) return;

    setGuardando(true);
    const r = await onGuardar({
      nombre: nombreLimpio,
      marca: marca.trim() || null,
      cantidad: cant,
      unidad,
      grupo_id: grupoId,
    });
    setGuardando(false);
    // Si falla, todo lo escrito se queda en pantalla para reintentar (TRD §7).
    if (!r.ok) {
      setErrorGeneral(r.error);
      toast.error(r.error);
    }
  }

  return (
    <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        className="flex-1"
        contentContainerClassName="gap-5 pb-10"
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Field
          label="Nombre"
          value={nombre}
          onChangeText={setNombre}
          placeholder="Ej. Arroz Diana"
          maxLength={LIMITES.nombreProducto}
          error={errores.nombre}
        />
        <Field
          label="Marca (opcional)"
          value={marca}
          onChangeText={setMarca}
          placeholder="Ej. Diana"
          maxLength={LIMITES.marca}
          error={errores.marca}
        />

        <SelectorGrupo valorId={grupoId} onChange={elegirGrupo} error={errores.grupo} />
        {nombreCategoria ? (
          <Text className="font-normal -mt-3 text-sm text-ink-muted">Categoría: {nombreCategoria}</Text>
        ) : null}

        <View className="gap-3">
          <Field
            label="Cantidad"
            value={cantidad}
            onChangeText={(t) => setCantidad(filtrarCantidad(t))}
            placeholder="Ej. 500"
            keyboardType="decimal-pad"
            maxLength={LIMITES.cantidadCaracteres}
            error={errores.cantidad}
          />
          <View className="gap-1.5">
            <Text className="text-sm font-medium text-ink">Unidad</Text>
            {tipo ? (
              <View className="flex-row flex-wrap gap-2">
                {unidades.map((u) => (
                  <Opcion key={u} texto={u} activa={unidad === u} onPress={() => setUnidad(u)} />
                ))}
              </View>
            ) : (
              <Text className="font-normal text-sm text-ink-muted">
                Elige primero un grupo y te mostramos las unidades que sirven.
              </Text>
            )}
            {errores.unidad ? <Text className="font-normal text-xs text-error">{errores.unidad}</Text> : null}
          </View>
        </View>

        {errorGeneral ? <Text className="font-normal text-sm text-error">{errorGeneral}</Text> : null}
        <Button title={textoBoton} loading={guardando} onPress={guardar} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
