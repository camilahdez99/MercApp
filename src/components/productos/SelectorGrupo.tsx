import { useState } from 'react';
import { Text, View } from 'react-native';

import { Opcion } from '@/components/productos/Opcion';
import { ETIQUETA_TIPO, TIPOS_MEDIDA } from '@/components/productos/unidades';
import { Button, Field } from '@/components/ui';
import { crearGrupo, useCategorias, useGrupos } from '@/hooks/useGrupos';
import { useAuth } from '@/providers/AuthProvider';
import { useToast } from '@/providers/ToastProvider';
import type { TipoMedida } from '@/types/database.types';
import type { Grupo } from '@/types/dominio';
import { LIMITES, validarTexto } from '@/lib/validacion';

type Props = {
  valorId: string | null;
  onChange: (grupo: Grupo) => void;
  error?: string | null;
};

/** Elige un grupo de equivalencia del hogar o crea uno nuevo sin salir del formulario. */
export function SelectorGrupo({ valorId, onChange, error }: Props) {
  const { hogarActivo } = useAuth();
  const toast = useToast();
  const { grupos, cargando, error: errorGrupos, refrescar } = useGrupos();
  const { categorias, error: errorCategorias, refrescar: refrescarCategorias } = useCategorias();

  const [creando, setCreando] = useState(false);
  const [nombre, setNombre] = useState('');
  const [tipo, setTipo] = useState<TipoMedida | null>(null);
  const [categoriaId, setCategoriaId] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [errorCrear, setErrorCrear] = useState<string | null>(null);

  async function crear() {
    const limpio = nombre.trim();
    if (!limpio) return setErrorCrear('Ponle un nombre al grupo, por ejemplo "Arroz blanco".');
    const errNombre = validarTexto(limpio, { campo: 'el nombre del grupo', max: LIMITES.nombreGrupo, obligatorio: true });
    if (errNombre) return setErrorCrear(errNombre);
    if (!tipo) return setErrorCrear('Elige cómo se mide: peso, volumen o unidades.');
    if (!hogarActivo?.id) return setErrorCrear('Primero elige un hogar.');
    setGuardando(true);
    setErrorCrear(null);
    const r = await crearGrupo(hogarActivo.id, { nombre: limpio, tipo_medida: tipo, categoria_id: categoriaId });
    setGuardando(false);
    if (!r.ok) {
      setErrorCrear(r.error);
      toast.error(r.error);
      return;
    }
    toast.success('¡Grupo creado!');
    await refrescar();
    onChange(r.data);
    setCreando(false);
    setNombre('');
    setTipo(null);
    setCategoriaId(null);
  }

  return (
    <View className="gap-2">
      <Text className="text-sm font-medium text-ink">Grupo de equivalencia</Text>
      <Text className="font-normal text-xs text-ink-muted">
        Reúne productos intercambiables, como "Arroz blanco", para comparar sus precios.
      </Text>

      {cargando ? <Text className="font-normal text-sm text-ink-muted">Cargando tus grupos...</Text> : null}
      {errorGrupos && grupos.length === 0 ? (
        <View className="gap-2">
          <Text className="font-normal text-sm text-error">{errorGrupos}</Text>
          <Button title="Reintentar" variant="secondary" onPress={refrescar} />
        </View>
      ) : null}

      {grupos.length > 0 ? (
        <View className="flex-row flex-wrap gap-2">
          {grupos.map((g) => (
            <Opcion key={g.id} texto={g.nombre} activa={g.id === valorId} onPress={() => onChange(g)} />
          ))}
        </View>
      ) : null}
      {!cargando && !errorGrupos && grupos.length === 0 ? (
        <Text className="font-normal text-sm text-ink-muted">Aún no tienes grupos. Crea el primero aquí abajo.</Text>
      ) : null}
      {error ? <Text className="font-normal text-xs text-error">{error}</Text> : null}

      {creando ? (
        <View className="mt-2 gap-3 rounded-2xl border-2 border-border bg-surface p-4">
          <Text className="text-base font-semibold text-ink">Nuevo grupo</Text>
          <Field label="Nombre del grupo" value={nombre} onChangeText={setNombre} placeholder="Ej. Arroz blanco" maxLength={LIMITES.nombreGrupo} />
          <View className="gap-1.5">
            <Text className="text-sm font-medium text-ink">¿Cómo se mide?</Text>
            <View className="flex-row flex-wrap gap-2">
              {TIPOS_MEDIDA.map((t) => (
                <Opcion key={t} texto={ETIQUETA_TIPO[t]} activa={tipo === t} onPress={() => setTipo(t)} />
              ))}
            </View>
          </View>
          <View className="gap-1.5">
            <Text className="text-sm font-medium text-ink">Categoría (opcional)</Text>
            {errorCategorias && categorias.length === 0 ? (
              <View className="gap-2">
                <Text className="font-normal text-sm text-error">{errorCategorias}</Text>
                <Button title="Reintentar" variant="secondary" onPress={refrescarCategorias} />
              </View>
            ) : (
              <View className="flex-row flex-wrap gap-2">
                {categorias.map((c) => (
                  <Opcion
                    key={c.id}
                    texto={c.nombre}
                    activa={categoriaId === c.id}
                    onPress={() => setCategoriaId(categoriaId === c.id ? null : c.id)}
                  />
                ))}
              </View>
            )}
          </View>
          {errorCrear ? <Text className="font-normal text-sm text-error">{errorCrear}</Text> : null}
          <Button title="Crear grupo" loading={guardando} onPress={crear} />
          <Button
            title="Cancelar"
            variant="ghost"
            disabled={guardando}
            onPress={() => {
              setCreando(false);
              setErrorCrear(null);
            }}
          />
        </View>
      ) : (
        <Button title="+ Crear grupo nuevo" variant="secondary" onPress={() => setCreando(true)} />
      )}
    </View>
  );
}
