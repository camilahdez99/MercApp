import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Opcion } from '@/components/productos/Opcion';
import { SelectorGrupo } from '@/components/productos/SelectorGrupo';
import {
  esTipoMedida,
  esUnidad,
  formatearPresentacion,
  leerCantidad,
  UNIDADES_POR_TIPO,
} from '@/components/productos/unidades';
import { SelectorProducto } from '@/components/precios/SelectorProducto';
import { Button, Field } from '@/components/ui';
import { crearProducto, useProductos } from '@/hooks/useProductos';
import { useAuth } from '@/providers/AuthProvider';
import { useToast } from '@/providers/ToastProvider';
import type { TipoMedida, Unidad } from '@/types/database.types';
import type { Grupo, Producto } from '@/types/dominio';
import type { LecturaEtiqueta, ProductoSugerido } from '../../../supabase/functions/_shared/etiqueta';
import { ajustarCantidadEmpaque, filtrarCantidad, LIMITES, validarCantidadProducto, validarTexto } from '@/lib/validacion';

type Props = {
  valor: Producto | null;
  onChange: (p: Producto | null) => void;
  error?: string | null;
  lectura: LecturaEtiqueta;
  sugeridos: ProductoSugerido[];
};

/** Elegir un producto parecido, buscarlo o crear uno nuevo con lo que se leyó en la foto. */
export function ProductoDesdeFoto({ valor, onChange, error, lectura, sugeridos }: Props) {
  const { hogarActivo } = useAuth();
  const toast = useToast();
  const { productos } = useProductos();
  const [creando, setCreando] = useState(false);

  const [nombre, setNombre] = useState(lectura.nombre ?? '');
  const [marca, setMarca] = useState(lectura.marca ?? '');
  // 1000 g o 1000 ml leídos en la etiqueta pasan a 1 kg / 1 l para caber en 3 caracteres.
  const leida = ajustarCantidadEmpaque(lectura.cantidad ?? 0, lectura.unidad && esUnidad(lectura.unidad) ? lectura.unidad : null);
  const [cantidad, setCantidad] = useState(lectura.cantidad ? filtrarCantidad(String(leida.cantidad)) : '');
  const [unidad, setUnidad] = useState<Unidad | null>(leida.unidad);
  const [grupoId, setGrupoId] = useState<string | null>(null);
  const [tipo, setTipo] = useState<TipoMedida | null>(null);
  const [errorCrear, setErrorCrear] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  if (valor) return <SelectorProducto valor={valor} onChange={onChange} error={error} />;

  const parecidos = sugeridos
    .map((s) => productos.find((p) => p.id === s.id))
    .filter((p): p is NonNullable<typeof p> => !!p);

  function elegirGrupo(g: Grupo) {
    setGrupoId(g.id);
    if (esTipoMedida(g.tipo_medida)) {
      setTipo(g.tipo_medida);
      const permitidas = UNIDADES_POR_TIPO[g.tipo_medida];
      setUnidad((u) => (u && permitidas.includes(u) ? u : permitidas.length === 1 ? permitidas[0] : null));
    }
  }

  async function crear() {
    const cant = leerCantidad(cantidad);
    const errNombre = validarTexto(nombre, { campo: 'el nombre del producto', max: LIMITES.nombreProducto, obligatorio: true });
    if (errNombre) return setErrorCrear(errNombre);
    const errMarca = validarTexto(marca, { campo: 'la marca', max: LIMITES.marca });
    if (errMarca) return setErrorCrear(errMarca);
    if (!grupoId || !tipo) return setErrorCrear('Elige un grupo o crea uno nuevo.');
    if (cant === null) return setErrorCrear('Escribe una cantidad mayor que cero.');
    const errCant = validarCantidadProducto(cant);
    if (errCant) return setErrorCrear(errCant);
    if (!unidad) return setErrorCrear('Elige la unidad.');
    if (!hogarActivo?.id) return setErrorCrear('Primero elige un hogar.');
    setGuardando(true);
    setErrorCrear(null);
    const r = await crearProducto(hogarActivo.id, {
      nombre: nombre.trim(),
      marca: marca.trim() || null,
      cantidad: cant,
      unidad,
      grupo_id: grupoId,
    });
    setGuardando(false);
    if (!r.ok) {
      setErrorCrear(r.error);
      toast.error(r.error);
      return;
    }
    toast.success('¡Producto agregado!');
    onChange(r.data);
  }

  return (
    <View className="gap-3">
      {parecidos.length > 0 ? (
        <View className="gap-2">
          <Text className="text-sm font-bold text-ink">¿Es alguno de estos?</Text>
          {parecidos.map((p) => (
            <Pressable
              key={p.id}
              onPress={() => onChange(p)}
              accessibilityRole="button"
              className="flex-row items-center gap-3 rounded-2xl border-2 border-marca-menta bg-primary-tint p-3 active:opacity-80"
            >
              <View className="flex-1 gap-0.5">
                <Text className="text-base font-semibold text-primary-dark" numberOfLines={1}>
                  {p.nombre}
                </Text>
                <Text className="font-normal text-sm text-ink-muted" numberOfLines={1}>
                  {[p.marca, formatearPresentacion(p.cantidad, p.unidad)].filter(Boolean).join(' · ')}
                </Text>
              </View>
              <Text className="text-sm font-semibold text-primary">Elegir</Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      {!creando ? <SelectorProducto valor={null} onChange={onChange} error={error} /> : null}

      {creando ? (
        <View className="gap-3 rounded-2xl border-2 border-border bg-surface p-4">
          <Text className="text-base font-semibold text-ink">Producto nuevo</Text>
          <Field label="Nombre" value={nombre} onChangeText={setNombre} placeholder="Ej. Arroz Diana" maxLength={LIMITES.nombreProducto} />
          <Field label="Marca (opcional)" value={marca} onChangeText={setMarca} placeholder="Ej. Diana" maxLength={LIMITES.marca} />
          <SelectorGrupo valorId={grupoId} onChange={elegirGrupo} />
          <Field
            label="Cantidad"
            value={cantidad}
            onChangeText={(t) => setCantidad(filtrarCantidad(t))}
            placeholder="Ej. 500"
            maxLength={LIMITES.cantidadCaracteres}
            keyboardType="decimal-pad"
          />
          <View className="gap-1.5">
            <Text className="text-sm font-medium text-ink">Unidad</Text>
            {tipo ? (
              <View className="flex-row flex-wrap gap-2">
                {UNIDADES_POR_TIPO[tipo].map((u) => (
                  <Opcion key={u} texto={u} activa={unidad === u} onPress={() => setUnidad(u)} />
                ))}
              </View>
            ) : (
              <Text className="font-normal text-sm text-ink-muted">
                Elige primero un grupo y te mostramos las unidades que sirven.
              </Text>
            )}
          </View>
          {errorCrear ? <Text className="font-normal text-sm text-error">{errorCrear}</Text> : null}
          <Button title="Crear producto" loading={guardando} onPress={crear} />
          <Button title="Cancelar" variant="ghost" disabled={guardando} onPress={() => setCreando(false)} />
        </View>
      ) : (
        <Button title="+ Crear producto nuevo con estos datos" variant="secondary" onPress={() => setCreando(true)} />
      )}
    </View>
  );
}
