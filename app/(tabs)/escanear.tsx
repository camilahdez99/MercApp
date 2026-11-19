import { useState } from 'react';
import { Text } from 'react-native';
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';

import { anchoDestino, CALIDAD_JPEG, fechaDeExif, rutaFoto } from '@/components/precios/foto';
import { Button, EstadoVacio, Screen } from '@/components/ui';
import { subirFotoEtiqueta } from '@/hooks/useLecturaEtiqueta';
import { rutas } from '@/lib/rutas';
import { useAuth } from '@/providers/AuthProvider';

const OPCIONES: ImagePicker.ImagePickerOptions = {
  mediaTypes: ['images'],
  quality: 1,
  exif: true,
  allowsEditing: false,
};

export default function Escanear() {
  const router = useRouter();
  const { hogarActivo } = useAuth();
  const [procesando, setProcesando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);

  async function procesar(resultado: ImagePicker.ImagePickerResult) {
    const asset = resultado.canceled ? null : resultado.assets[0];
    if (!asset) return;
    if (!hogarActivo?.id) return setAviso('Primero elige un hogar para guardar tus fotos.');

    setProcesando(true);
    try {
      // El EXIF se lee antes de comprimir: al recomprimir se pierde.
      const fecha = fechaDeExif(asset.exif);
      const ancho = anchoDestino(asset.width);
      const jpg = await manipulateAsync(asset.uri, ancho ? [{ resize: { width: ancho } }] : [], {
        compress: CALIDAD_JPEG,
        format: SaveFormat.JPEG,
      });
      const path = rutaFoto(hogarActivo.id);
      const subida = await subirFotoEtiqueta(path, jpg.uri);
      if (!subida.ok) {
        setAviso(subida.error);
        return;
      }
      router.push(rutas.confirmarFoto({ fotoPath: path, ...(fecha ? { fechaFoto: fecha.toISOString() } : {}) }));
    } catch {
      setAviso('No pudimos preparar la foto. Intenta con otra.');
    } finally {
      setProcesando(false);
    }
  }

  async function tomarFoto() {
    setAviso(null);
    const permiso = await ImagePicker.requestCameraPermissionsAsync();
    if (!permiso.granted) {
      setAviso('Necesitamos permiso para usar la cámara. Puedes activarlo en los ajustes o elegir una foto de la galería.');
      return;
    }
    await procesar(await ImagePicker.launchCameraAsync(OPCIONES));
  }

  async function elegirGaleria() {
    setAviso(null);
    const permiso = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permiso.granted) {
      setAviso('Necesitamos permiso para ver tus fotos. Puedes activarlo en los ajustes o tomar una foto nueva.');
      return;
    }
    await procesar(await ImagePicker.launchImageLibraryAsync(OPCIONES));
  }

  return (
    <Screen>
      <EstadoVacio
        emoji="📷"
        titulo="Registrar precio con foto"
        descripcion="Toma una foto de la etiqueta y leeremos el producto y el precio por ti. Tú confirmas antes de guardar."
      >
        {aviso ? <Text className="font-normal mb-3 text-center text-sm text-error">{aviso}</Text> : null}
        <Button title={procesando ? 'Preparando foto...' : 'Tomar foto'} loading={procesando} onPress={tomarFoto} />
        <Button
          title="Elegir de la galería"
          variant="secondary"
          disabled={procesando}
          onPress={elegirGaleria}
          style={{ marginTop: 12 }}
        />
      </EstadoVacio>
    </Screen>
  );
}
