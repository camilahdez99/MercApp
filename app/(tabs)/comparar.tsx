import { useState } from 'react';

import { BuscadorComparar, type Seleccion } from '@/components/comparar/BuscadorComparar';
import { ComparacionGrupo } from '@/components/comparar/ComparacionGrupo';
import { ComparacionProducto } from '@/components/comparar/ComparacionProducto';

export default function Comparar() {
  const [seleccion, setSeleccion] = useState<Seleccion | null>(null);
  const volver = () => setSeleccion(null);
  const elegirProducto = (id: string, titulo: string) => setSeleccion({ tipo: 'producto', id, titulo });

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
  return <BuscadorComparar onElegir={setSeleccion} />;
}
