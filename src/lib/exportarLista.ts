// Exportar "Mi lista" para compartirla o imprimirla. La parte de armado (HTML y texto) es pura;
// los módulos nativos (expo-print, expo-sharing) se cargan solo al exportar.
import { formatearPresentacion } from '@/components/productos/unidades';
import { formatearPrecio } from '@/lib/formato';

export type ItemExportable = {
  nombre: string;
  /** Ya con unidad: "2 kg", "3 empaques". */
  cantidad: string;
  /** Producto que dejó el escenario aplicado ("Diana · Arroz · 500 g"), si lo hay. */
  comprar?: string | null;
  precio?: number | null;
};

export type SeccionExportable = {
  titulo: string | null;
  subtotal?: number | null;
  items: ItemExportable[];
};

export type DatosLista = {
  hogar: string;
  fecha: Date;
  secciones: SeccionExportable[];
  /** null o ausente: la lista no tiene escenario aplicado, no se muestran precios. */
  total?: number | null;
};

/** Mismo texto de cantidad que ve la tarjeta de la lista. */
export function textoCantidadItem(cantidad: number, unidad: string | null): string {
  if (unidad) return formatearPresentacion(cantidad, unidad);
  const n = String(cantidad).replace('.', ',');
  return `${n} ${cantidad === 1 ? 'empaque' : 'empaques'}`;
}

export function escaparHtml(texto: string): string {
  return texto
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const MESES = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];

/** Fecha en español sin depender de Intl (poco fiable en Hermes): "19 de noviembre de 2026". */
export function formatearFecha(fecha: Date): string {
  return `${fecha.getDate()} de ${MESES[fecha.getMonth()]} de ${fecha.getFullYear()}`;
}

function tieneItems(datos: DatosLista): boolean {
  return datos.secciones.some((s) => s.items.length > 0);
}

export function htmlDeLista(datos: DatosLista): string {
  const hogar = escaparHtml(datos.hogar.trim() || 'Mi hogar');
  const fecha = escaparHtml(formatearFecha(datos.fecha));

  const secciones = datos.secciones
    .filter((s) => s.items.length > 0)
    .map((s) => {
      const cabecera = s.titulo
        ? `<div class="seccion"><span>${escaparHtml(s.titulo)}</span>${
            s.subtotal != null ? `<span class="sub">${escaparHtml(formatearPrecio(s.subtotal))}</span>` : ''
          }</div>`
        : '';
      const filas = s.items
        .map((i) => {
          const comprar = i.comprar ? `<div class="detalle">Comprar: ${escaparHtml(i.comprar)}</div>` : '';
          const precio =
            i.precio != null ? `<div class="precio">${escaparHtml(formatearPrecio(i.precio))}</div>` : '';
          return `<li class="item"><span class="caja"></span><div class="texto"><div class="nombre">${escaparHtml(
            i.nombre
          )} <span class="cant">${escaparHtml(i.cantidad)}</span></div>${comprar}</div>${precio}</li>`;
        })
        .join('');
      return `${cabecera}<ul>${filas}</ul>`;
    })
    .join('');

  const total =
    datos.total != null
      ? `<div class="total"><span>Total estimado de tu compra</span><span>${escaparHtml(
          formatearPrecio(datos.total)
        )}</span></div>`
      : '';

  const cuerpo = tieneItems(datos) ? secciones : '<p class="vacia">Tu lista está vacía.</p>';

  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Lista de mercado - ${hogar}</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Nunito:wght@400;600;800&display=swap" rel="stylesheet">
<style>
  * { box-sizing: border-box; }
  body { font-family: 'Nunito', -apple-system, 'Segoe UI', Roboto, Arial, sans-serif; background: #FFF8F0; color: #1F3A2E; margin: 0; padding: 28px; }
  h1 { font-size: 26px; font-weight: 800; margin: 0 0 2px; color: #1F3A2E; }
  .fecha { font-size: 14px; color: #2E7D5B; margin: 0 0 18px; }
  .seccion { display: flex; justify-content: space-between; font-weight: 800; font-size: 17px; color: #2E7D5B; border-bottom: 3px solid #7BC8A4; padding: 14px 0 4px; margin-bottom: 4px; }
  .sub { color: #1F3A2E; }
  ul { list-style: none; margin: 0; padding: 0; }
  .item { display: flex; align-items: flex-start; gap: 12px; padding: 10px 0; border-bottom: 1px dashed #7BC8A4; page-break-inside: avoid; }
  .caja { flex: none; width: 18px; height: 18px; border: 2px solid #1F3A2E; border-radius: 4px; margin-top: 2px; background: #fff; }
  .texto { flex: 1; }
  .nombre { font-size: 16px; font-weight: 600; }
  .cant { font-weight: 400; color: #2E7D5B; margin-left: 6px; }
  .detalle { font-size: 13px; color: #2E7D5B; margin-top: 2px; }
  .precio { font-weight: 800; font-size: 15px; white-space: nowrap; }
  .total { display: flex; justify-content: space-between; margin-top: 18px; padding: 12px 16px; background: #7BC8A4; border-radius: 14px; font-weight: 800; font-size: 17px; }
  .vacia { color: #2E7D5B; }
  .pie { margin-top: 28px; text-align: center; font-size: 11px; color: #2E7D5B; }
  @page { margin: 14mm; }
  @media print { body { background: #fff; padding: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
</style>
</head>
<body>
<h1>Lista de mercado - ${hogar}</h1>
<p class="fecha">${fecha}</p>
${cuerpo}
${total}
<div class="pie">Hecha con MercApp</div>
</body>
</html>`;
}

export function textoDeLista(datos: DatosLista): string {
  const lineas: string[] = [`Lista de mercado - ${datos.hogar.trim() || 'Mi hogar'}`, formatearFecha(datos.fecha), ''];
  if (!tieneItems(datos)) {
    lineas.push('Tu lista está vacía.');
  } else {
    for (const s of datos.secciones.filter((x) => x.items.length > 0)) {
      if (s.titulo) {
        lineas.push(s.subtotal != null ? `${s.titulo} (${formatearPrecio(s.subtotal)})` : s.titulo);
      }
      for (const i of s.items) {
        const partes = [`[ ] ${i.nombre} - ${i.cantidad}`];
        if (i.comprar) partes.push(`(${i.comprar})`);
        if (i.precio != null) partes.push(`- ${formatearPrecio(i.precio)}`);
        lineas.push(partes.join(' '));
      }
      lineas.push('');
    }
  }
  if (datos.total != null) lineas.push(`Total estimado: ${formatearPrecio(datos.total)}`, '');
  lineas.push('Hecha con MercApp');
  return lineas.join('\n');
}

/**
 * Web: abre el diálogo de impresión (desde ahí también se guarda como PDF) solo con el
 * documento de la lista, sin nada de la app. El iframe se quita al terminar.
 */
function imprimirHtmlEnWeb(html: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const marco = document.createElement('iframe');
    marco.setAttribute('aria-hidden', 'true');
    marco.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden;';
    const quitar = () => setTimeout(() => marco.remove(), 1000);
    marco.onload = async () => {
      try {
        const ventana = marco.contentWindow;
        if (!ventana) throw new Error('sin ventana');
        // Espera la fuente (Nunito) para que el PDF no salga con la letra de respaldo.
        await Promise.race([ventana.document.fonts?.ready, new Promise((r) => setTimeout(r, 1500))]);
        ventana.addEventListener('afterprint', quitar, { once: true });
        ventana.focus();
        ventana.print();
        resolve();
      } catch (e) {
        marco.remove();
        reject(e);
      }
    };
    marco.srcdoc = html;
    document.body.appendChild(marco);
  });
}

/**
 * Nativo: genera un PDF y abre el menú de compartir. Web: abre el diálogo de impresión.
 * Devuelve un mensaje de error en español, o null si todo salió bien.
 */
export async function exportarLista(datos: DatosLista): Promise<string | null> {
  try {
    const html = htmlDeLista(datos);
    const { Platform } = await import('react-native');
    if (Platform.OS === 'web') {
      // En la web, expo-print ignora `html` e imprime la página entera de la app (botones
      // incluidos). Se imprime el documento de la lista dentro de un iframe oculto.
      await imprimirHtmlEnWeb(html);
      return null;
    }
    const Print = await import('expo-print');
    const Sharing = await import('expo-sharing');
    if (!(await Sharing.isAvailableAsync())) {
      return 'En este dispositivo no se pueden compartir archivos.';
    }
    const { uri } = await Print.printToFileAsync({ html });
    await Sharing.shareAsync(uri, {
      mimeType: 'application/pdf',
      UTI: 'com.adobe.pdf',
      dialogTitle: 'Compartir mi lista',
    });
    return null;
  } catch {
    return 'No pudimos preparar tu lista. Intenta de nuevo en un momento.';
  }
}
