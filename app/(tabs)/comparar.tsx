import { useState } from 'react';

import { BuscadorComparar, type Seleccion } from '@/components/comparar/BuscadorComparar';
import { ComparacionGrupo } from '@/components/comparar/ComparacionGrupo';
import { ComparacionProducto } from '@/components/comparar/ComparacionProducto';
import { useAuth } from '@/providers/AuthProvider';

/** Al cambiar de hogar se vuelve a montar: la selección anterior era de otro hogar. */
export default function Comparar() {
  const { hogarActivo } = useAuth();
  return <ComparadorDelHogar key={hogarActivo?.id ?? 'sin-hogar'} />;
}

function ComparadorDelHogar() {
  const [seleccion, setSeleccion] = useState<Seleccion | null>(null);
  // Grupo desde el que se abrió el producto, para volver a él en vez de al buscador.
  const [origen, setOrigen] = useState<Seleccion | null>(null);

  const desdeBuscador = (s: Seleccion) => {
    setOrigen(null);
    setSeleccion(s);
  };
  const volver = () => {
    setSeleccion(seleccion?.tipo === 'producto' ? origen : null);
    setOrigen(null);
  };
  const elegirProducto = (id: string, titulo: string) => {
    if (seleccion?.tipo === 'grupo') setOrigen(seleccion);
    setSeleccion({ tipo: 'producto', id, titulo });
  };

  if (seleccion?.tipo === 'grupo')
    return (
      <ComparacionGrupo
        key={seleccion.id}
        grupoId={seleccion.id}
        titulo={seleccion.titulo}
        onVolver={volver}
        onElegirProducto={elegirProducto}
      />
    );
  if (seleccion?.tipo === 'producto')
    return (
      <ComparacionProducto
        key={seleccion.id}
        productoId={seleccion.id}
        titulo={seleccion.titulo}
        onVolver={volver}
        onElegirProducto={elegirProducto}
      />
    );
  return <BuscadorComparar onElegir={desdeBuscador} />;
}
