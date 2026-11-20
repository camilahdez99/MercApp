import { useCallback, useEffect, useRef, useState } from 'react';

import { mensajeError } from '@/lib/errores';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/providers/AuthProvider';
import type { Tables } from '@/types/database.types';

export type Notificacion = Tables<'notificaciones'>;

const LIMITE = 50;
const DEBOUNCE_MS = 300;

// Cada instancia del hook abre su propio canal; el nombre único evita choques
// entre componentes que lo usan a la vez (campana + bandeja).
let contadorCanales = 0;

/**
 * Notificaciones del usuario: lista (más recientes primero, máx. 50), contador de
 * no leídas y acciones de lectura. Se mantiene al día con Realtime.
 */
export function useNotificaciones() {
  const { session } = useAuth();
  const uid = session?.user.id ?? null;
  const [lista, setLista] = useState<Notificacion[]>([]);
  const [noLeidas, setNoLeidas] = useState(0);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const pedido = useRef(0);

  const recargar = useCallback(async () => {
    if (!uid) return;
    const mio = ++pedido.current;
    try {
      const [filas, conteo] = await Promise.all([
        supabase
          .from('notificaciones')
          .select('*')
          .eq('usuario_id', uid)
          .order('fecha', { ascending: false })
          .limit(LIMITE),
        supabase
          .from('notificaciones')
          .select('id', { count: 'exact', head: true })
          .eq('usuario_id', uid)
          .eq('leida', false),
      ]);
      if (mio !== pedido.current) return;
      if (filas.error) throw filas.error;
      if (conteo.error) throw conteo.error;
      setLista(filas.data ?? []);
      setNoLeidas(conteo.count ?? 0);
      setError(null);
    } catch (e) {
      if (mio !== pedido.current) return;
      setError(mensajeError(e));
    } finally {
      if (mio === pedido.current) setCargando(false);
    }
  }, [uid]);

  useEffect(() => {
    if (!uid) {
      pedido.current++;
      setLista([]);
      setNoLeidas(0);
      setCargando(false);
      return;
    }
    setCargando(true);
    void recargar();

    let temporizador: ReturnType<typeof setTimeout> | null = null;
    const canal = supabase
      .channel(`notificaciones:${uid}:${++contadorCanales}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'notificaciones', filter: `usuario_id=eq.${uid}` },
        () => {
          if (temporizador) clearTimeout(temporizador);
          temporizador = setTimeout(() => void recargar(), DEBOUNCE_MS);
        }
      )
      .subscribe();

    return () => {
      if (temporizador) clearTimeout(temporizador);
      pedido.current++;
      void supabase.removeChannel(canal);
    };
  }, [uid, recargar]);

  const marcarLeida = useCallback(
    async (id: string): Promise<boolean> => {
      if (!uid) return false;
      const antes = lista.find((n) => n.id === id);
      if (!antes || antes.leida) return true;
      setLista((l) => l.map((n) => (n.id === id ? { ...n, leida: true } : n)));
      setNoLeidas((c) => Math.max(0, c - 1));
      const { error: e } = await supabase.from('notificaciones').update({ leida: true }).eq('id', id);
      if (e) {
        await recargar();
        return false;
      }
      return true;
    },
    [uid, lista, recargar]
  );

  const marcarTodasLeidas = useCallback(async (): Promise<boolean> => {
    if (!uid) return false;
    setLista((l) => l.map((n) => ({ ...n, leida: true })));
    setNoLeidas(0);
    const { error: e } = await supabase
      .from('notificaciones')
      .update({ leida: true })
      .eq('usuario_id', uid)
      .eq('leida', false);
    if (e) {
      await recargar();
      return false;
    }
    return true;
  }, [uid, recargar]);

  return { notificaciones: lista, noLeidas, cargando, error, refrescar: recargar, marcarLeida, marcarTodasLeidas };
}
