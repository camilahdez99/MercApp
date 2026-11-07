import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { mensajeError } from '@/lib/errores';

export type Consulta<T> = {
  data: T | null;
  cargando: boolean;    // primera carga, sin datos que mostrar
  refrescando: boolean; // recarga con datos visibles
  error: string | null; // siempre en español
  refrescar: () => Promise<void>;
};

type Interno<T> = { clave: string | null; data: T | null; error: string | null; enCurso: boolean };

/** clave null = consulta apagada (sin hogar, sin id). */
export function useConsulta<T>(
  clave: string | null,
  consultar: () => PromiseLike<{ data: T | null; error: unknown }>
): Consulta<T> {
  const [estado, setEstado] = useState<Interno<T>>({ clave: null, data: null, error: null, enCurso: false });
  const ultimoPedido = useRef(0);
  const consultarRef = useRef(consultar);
  consultarRef.current = consultar;

  const refrescar = useCallback(async () => {
    if (clave === null) return;
    const pedido = ++ultimoPedido.current;
    setEstado((e) => ({ clave, data: e.clave === clave ? e.data : null, error: null, enCurso: true }));
    let data: T | null = null;
    let error: string | null = null;
    try {
      const r = await consultarRef.current();
      if (r.error) error = mensajeError(r.error);
      else data = r.data;
    } catch (e) {
      error = mensajeError(e);
    }
    if (pedido !== ultimoPedido.current) return; // llegó otra más nueva
    setEstado((e) => ({ clave, data: error ? e.data : data, error, enCurso: false }));
  }, [clave]);

  useFocusEffect(useCallback(() => { void refrescar(); }, [refrescar]));

  const vigente = estado.clave === clave;
  const data = vigente ? estado.data : null;
  const enCurso = vigente ? estado.enCurso : clave !== null;
  return {
    data,
    error: vigente ? estado.error : null,
    cargando: enCurso && data === null,
    refrescando: enCurso && data !== null,
    refrescar,
  };
}
