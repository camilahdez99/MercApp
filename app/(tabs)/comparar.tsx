import { useRouter } from 'expo-router';

import { EncabezadoHogar } from '@/components/EncabezadoHogar';
import { Button, EstadoVacio, Screen } from '@/components/ui';

export default function Comparar() {
  const router = useRouter();
  return (
    <Screen>
      <EncabezadoHogar titulo="Comparar" />
      <EstadoVacio
        emoji="🔍"
        titulo="Aún no hay nada que comparar"
        descripcion="Cuando registres precios de tus productos, aquí podrás ver dónde está más barato cada uno. (Semana 5)"
      >
        <Button title="Ver mis productos" variant="secondary" onPress={() => router.push('/productos')} />
      </EstadoVacio>
    </Screen>
  );
}
