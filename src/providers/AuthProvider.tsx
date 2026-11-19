// Estado global de sesión y hogares. Decide a qué grupo de pantallas entra el
// usuario: (auth) si no hay sesión, (onboarding) si no tiene hogar, (tabs) si sí.
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { Session } from '@supabase/supabase-js';

import { mensajeError } from '@/lib/errores';
import { supabase } from '@/lib/supabase';
import type { Hogar, Perfil } from '@/types/database.types';

type HogarConRol = Hogar & { rol: 'admin' | 'miembro' };

type AuthState = {
  cargando: boolean;
  session: Session | null;
  perfil: Perfil | null;
  hogares: HogarConRol[];
  hogarActivo: HogarConRol | null;
  /** Mensaje en español si no se pudieron cargar perfil/hogares; null si todo bien. */
  errorCarga: string | null;
  /** true si no hay sesión, si los datos cargados son de este usuario, o si hubo error de carga. */
  datosListos: boolean;
  /** true si esta cuenta aún no ha visto el tutorial, en ningún dispositivo. */
  tutorialPendiente: boolean;
  marcarTutorialVisto: () => void;
  refrescar: () => Promise<void>;
  cambiarHogar: (hogarId: string) => Promise<void>;
  cerrarSesion: () => Promise<void>;
};

const AuthContext = createContext<AuthState | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [cargando, setCargando] = useState(true);
  const [session, setSession] = useState<Session | null>(null);
  const [perfil, setPerfil] = useState<Perfil | null>(null);
  const [hogares, setHogares] = useState<HogarConRol[]>([]);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const ultimaCarga = useRef(0);
  const datosDeRef = useRef<string | null>(null); // usuario cuyos datos ya están cargados
  const [datosDe, setDatosDe] = useState<string | null>(null); // espejo reactivo del ref
  const [revisionTutorial, setRevisionTutorial] = useState<{ userId: string; visto: boolean } | null>(
    null
  );

  const cargarDatos = useCallback(async (userId: string | undefined) => {
    const carga = ++ultimaCarga.current;
    if (!userId) {
      datosDeRef.current = null;
      setDatosDe(null);
      setPerfil(null);
      setHogares([]);
      setErrorCarga(null);
      return;
    }
    // Mientras reintenta se conserva errorCarga (no se limpia hasta tener resultado),
    // para que el Gate no mande a onboarding con hogares = [] a medias.
    let fallo: string | null = null;
    let perfilNuevo: Perfil | null = null;
    let listaNueva: HogarConRol[] = [];
    try {
      const [rPerfil, rMiembros] = await Promise.all([
        supabase.from('perfiles').select('*').eq('id', userId).maybeSingle(),
        supabase
          .from('hogar_miembros')
          .select('rol, hogares(*)')
          .eq('usuario_id', userId)
          .returns<{ rol: 'admin' | 'miembro'; hogares: Hogar | null }[]>(),
      ]);
      if (rPerfil.error) fallo = mensajeError(rPerfil.error);
      else if (rMiembros.error) fallo = mensajeError(rMiembros.error);
      else {
        perfilNuevo = rPerfil.data ?? null;
        listaNueva = (rMiembros.data ?? [])
          .filter((m): m is { rol: 'admin' | 'miembro'; hogares: Hogar } => m.hogares !== null)
          .map((m) => ({ ...m.hogares, rol: m.rol }));
      }
    } catch (e) {
      fallo = mensajeError(e);
    }
    if (carga !== ultimaCarga.current) return; // llegó una carga más nueva
    // Esto también corre al renovar la sesión. Si ya hay datos de este usuario, un fallo
    // pasajero no debe vaciarlos ni tapar la pantalla, o se perdería lo escrito (TRD §7).
    if (fallo && datosDeRef.current === userId) return;
    datosDeRef.current = fallo ? null : userId;
    setDatosDe(fallo ? null : userId);
    setPerfil(perfilNuevo);
    setHogares(listaNueva);
    setErrorCarga(fallo);
  }, []);

  const refrescar = useCallback(async () => {
    // Si getSession tarda demasiado (red lenta / rate limit), no bloqueamos la
    // carga inicial: seguimos sin sesión y la app muestra el login.
    let temporizador: ReturnType<typeof setTimeout> | undefined;
    const sesion = await Promise.race([
      supabase.auth.getSession().then((r) => r.data.session),
      new Promise<null>((resolve) => {
        temporizador = setTimeout(() => resolve(null), 8000);
      }),
    ])
      .catch(() => null)
      .finally(() => clearTimeout(temporizador));
    setSession(sesion);
    await cargarDatos(sesion?.user.id);
  }, [cargarDatos]);

  useEffect(() => {
    // 1) sesión guardada al abrir
    refrescar().finally(() => setCargando(false));

    // 2) cambios de sesión (login, logout, refresh de token)
    const { data: sub } = supabase.auth.onAuthStateChange((_event, nuevaSesion) => {
      setSession(nuevaSesion);
      cargarDatos(nuevaSesion?.user.id);
    });
    return () => sub.subscription.unsubscribe();
  }, [refrescar, cargarDatos]);

  // El tutorial se recuerda en la cuenta (user_metadata), así vale en todos los dispositivos.
  // La sesión guardada puede ser anterior a haberlo visto en otro, por eso se confirma con el
  // servidor antes de mostrarlo. Sin conexión no se muestra, para no bloquear la entrada.
  const userId = session?.user.id;
  const tutorialVistoEnSesion = session?.user.user_metadata?.tutorial_visto === true;
  useEffect(() => {
    if (!userId || tutorialVistoEnSesion) return;
    let vigente = true;
    supabase.auth
      .getUser()
      .then(({ data, error }) => {
        if (!vigente) return;
        setRevisionTutorial({
          userId,
          visto: !!error || data.user?.user_metadata?.tutorial_visto === true,
        });
      })
      .catch(() => {
        if (vigente) setRevisionTutorial({ userId, visto: true });
      });
    return () => {
      vigente = false;
    };
  }, [userId, tutorialVistoEnSesion]);

  const cambiarHogar = useCallback(
    async (hogarId: string) => {
      if (!session) return;
      const { error } = await supabase
        .from('perfiles')
        .update({ hogar_activo_id: hogarId })
        .eq('id', session.user.id);
      if (error) throw error;
      setPerfil((p) => (p ? { ...p, hogar_activo_id: hogarId } : p));
    },
    [session]
  );

  const cerrarSesion = useCallback(async () => {
    await supabase.auth.signOut();
  }, []);

  const hogarActivo = useMemo(() => {
    if (hogares.length === 0) return null;
    const activo = hogares.find((h) => h.id === perfil?.hogar_activo_id);
    return activo ?? hogares[0];
  }, [hogares, perfil?.hogar_activo_id]);

  const marcarTutorialVisto = useCallback(() => {
    if (!userId) return;
    setRevisionTutorial({ userId, visto: true });
    // Si falla (sin conexión) no se interrumpe al usuario: lo verá otra vez y se reintenta.
    supabase.auth.updateUser({ data: { tutorial_visto: true } }).catch(() => undefined);
  }, [userId]);

  const revision = revisionTutorial?.userId === userId ? revisionTutorial : null;
  const tutorialRevisado = tutorialVistoEnSesion || revision !== null;
  const tutorialPendiente = !!session && !tutorialVistoEnSesion && revision?.visto === false;

  const datosListos =
    !session || (datosDe === session.user.id && tutorialRevisado) || errorCarga !== null;

  const value: AuthState = {
    cargando,
    session,
    perfil,
    hogares,
    hogarActivo,
    errorCarga,
    datosListos,
    tutorialPendiente,
    marcarTutorialVisto,
    refrescar,
    cambiarHogar,
    cerrarSesion,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de <AuthProvider>');
  return ctx;
}
