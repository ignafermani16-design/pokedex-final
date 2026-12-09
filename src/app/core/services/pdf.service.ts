import { Injectable } from '@angular/core';
import type { jsPDF } from 'jspdf';
import { Favorito } from '../models/favorito.model';
import { PokemonDetalle, colorTipo, nombreTipo } from '../models/pokemon.model';

/**
 * FUNCIONALIDAD EXTRA (Actividad 4): exportación de reportes a PDF con jsPDF + jspdf-autotable.
 *
 * - reporteFavoritos(): reporte de la colección del usuario (resumen, gráfico de tipos y tabla con imágenes).
 * - fichaPokemon(): ficha individual de un Pokémon (imagen, tipos, descripción y estadísticas).
 *
 * Las librerías se cargan con import() dinámico: no pesan en la carga inicial de la app,
 * se descargan recién la primera vez que el usuario genera un PDF.
 */
@Injectable({ providedIn: 'root' })
export class PdfService {
  private readonly ROJO = '#DC2626';
  private readonly GRIS = '#6B7280';
  private readonly MARGEN = 14; // mm

  // ======================================================================================
  // Reporte de favoritos
  // ======================================================================================
  async reporteFavoritos(favoritos: Favorito[], usuario: string): Promise<void> {
    const [{ jsPDF }, { autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    const ancho = doc.internal.pageSize.getWidth();

    // Imágenes: se descargan todas en paralelo y se convierten a base64 (jsPDF no acepta URLs).
    const imagenes = await Promise.all(favoritos.map((f) => this.imagenBase64(f.imagen)));

    // --- Encabezado ---
    let y = this.encabezado(doc, 'Reporte de Pokémon favoritos', `${usuario} · ${this.fechaHoy()}`);

    // --- Tarjetas de resumen ---
    const total = favoritos.length;
    const promedio = total ? favoritos.reduce((s, f) => s + f.nota, 0) / total : 0;
    const conteoTipos = this.contarTipos(favoritos);
    const tipoTop = conteoTipos[0];

    const anchoTarjeta = (ancho - this.MARGEN * 2 - 8) / 3;
    const tarjetas: [string, string][] = [
      ['Total de favoritos', String(total)],
      ['Calificación promedio', `${promedio.toFixed(1)} / 5`],
      ['Tipo más frecuente', tipoTop ? `${nombreTipo(tipoTop[0])} (${tipoTop[1]})` : '-'],
    ];
    tarjetas.forEach(([titulo, valor], i) => {
      const x = this.MARGEN + i * (anchoTarjeta + 4);
      doc.setDrawColor('#E5E7EB');
      doc.setFillColor('#F9FAFB');
      doc.roundedRect(x, y, anchoTarjeta, 20, 2, 2, 'FD');
      doc.setFontSize(8).setTextColor(this.GRIS).text(titulo, x + 4, y + 7);
      doc.setFontSize(14).setTextColor('#111827').setFont('helvetica', 'bold').text(valor, x + 4, y + 15);
      doc.setFont('helvetica', 'normal');
    });
    y += 28;

    // --- Gráfico de barras: cantidad por tipo ---
    if (conteoTipos.length) {
      doc.setFontSize(11).setTextColor('#111827').setFont('helvetica', 'bold');
      doc.text('Distribución por tipo', this.MARGEN, y);
      doc.setFont('helvetica', 'normal');
      y += 5;
      const maximo = conteoTipos[0][1];
      const anchoMaxBarra = ancho - this.MARGEN * 2 - 32;
      for (const [tipo, cantidad] of conteoTipos) {
        doc.setFontSize(8).setTextColor('#374151').text(nombreTipo(tipo), this.MARGEN, y + 3.2);
        doc.setFillColor(colorTipo(tipo));
        doc.roundedRect(this.MARGEN + 22, y, Math.max(2, (cantidad / maximo) * anchoMaxBarra), 4, 1, 1, 'F');
        doc.text(String(cantidad), this.MARGEN + 24 + (cantidad / maximo) * anchoMaxBarra, y + 3.2);
        y += 6;
      }
      y += 4;
    }

    // --- Tabla de favoritos ---
    autoTable(doc, {
      startY: y,
      margin: { left: this.MARGEN, right: this.MARGEN, top: 20 },
      head: [['', 'N°', 'Pokémon', 'Apodo', 'Tipos', 'Nota', 'Comentario', 'Agregado']],
      body: favoritos.map((f) => [
        '',
        `#${f.pokemonId}`,
        this.capitalizar(f.nombre),
        f.apodo || '-',
        f.tipos.map(nombreTipo).join(' / '),
        '', // las estrellas se dibujan en didDrawCell
        f.comentario || '-',
        f.creadoEn.toDate().toLocaleDateString('es-AR'),
      ]),
      styles: { fontSize: 8, cellPadding: 2, valign: 'middle', minCellHeight: 16 },
      headStyles: { fillColor: this.ROJO, textColor: '#FFFFFF' },
      alternateRowStyles: { fillColor: '#F9FAFB' },
      columnStyles: {
        0: { cellWidth: 16 },
        1: { cellWidth: 12 },
        3: { cellWidth: 22 },
        5: { cellWidth: 22 },
        6: { cellWidth: 46 },
        7: { cellWidth: 19 },
      },
      didDrawCell: (data) => {
        if (data.section !== 'body') return;
        const f = favoritos[data.row.index];
        if (data.column.index === 0) {
          const img = imagenes[data.row.index];
          if (img) doc.addImage(img, 'PNG', data.cell.x + 1, data.cell.y + 1, 14, 14);
        }
        if (data.column.index === 5) {
          for (let i = 0; i < 5; i++) {
            this.estrella(doc, data.cell.x + 3 + i * 4, data.cell.y + data.cell.height / 2, 1.7, i < f.nota);
          }
        }
      },
    });

    this.piesDePagina(doc);
    doc.save(`favoritos-pokemon-${new Date().toISOString().slice(0, 10)}.pdf`);
  }

  // ======================================================================================
  // Ficha individual
  // ======================================================================================
  async fichaPokemon(p: PokemonDetalle, descripcion: string): Promise<void> {
    const { jsPDF } = await import('jspdf');
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    const ancho = doc.internal.pageSize.getWidth();
    const color = colorTipo(p.tipos[0]);

    let y = this.encabezado(doc, `#${String(p.id).padStart(4, '0')}  ${this.capitalizar(p.nombre)}`, 'Ficha Pokédex', color);

    // Imagen oficial
    const img = await this.imagenBase64(p.imagen);
    doc.setFillColor('#F3F4F6');
    doc.roundedRect(this.MARGEN, y, 80, 80, 3, 3, 'F');
    if (img) doc.addImage(img, 'PNG', this.MARGEN + 5, y + 5, 70, 70);

    // Datos a la derecha de la imagen
    const xDatos = this.MARGEN + 88;
    let yDatos = y + 4;
    // Tipos como "badges"
    let xTipo = xDatos;
    doc.setFontSize(9).setFont('helvetica', 'bold');
    for (const t of p.tipos) {
      const texto = nombreTipo(t);
      const w = doc.getTextWidth(texto) + 8;
      doc.setFillColor(colorTipo(t));
      doc.roundedRect(xTipo, yDatos, w, 7, 3.5, 3.5, 'F');
      doc.setTextColor('#FFFFFF').text(texto, xTipo + 4, yDatos + 4.9);
      xTipo += w + 3;
    }
    doc.setFont('helvetica', 'normal');
    yDatos += 14;

    const datos: [string, string][] = [
      ['Altura', `${p.alturaM} m`],
      ['Peso', `${p.pesoKg} kg`],
      ['Habilidades', p.habilidades.map((h) => this.capitalizar(h)).join(', ')],
    ];
    for (const [k, v] of datos) {
      doc.setFontSize(9).setTextColor(this.GRIS).text(k, xDatos, yDatos);
      doc.setFontSize(11).setTextColor('#111827').text(v, xDatos + 26, yDatos);
      yDatos += 8;
    }

    if (descripcion) {
      yDatos += 2;
      doc.setFontSize(10).setTextColor('#374151');
      const lineas = doc.splitTextToSize(`"${descripcion}"`, ancho - xDatos - this.MARGEN);
      doc.text(lineas, xDatos, yDatos);
    }

    // Estadísticas
    y += 92;
    doc.setFontSize(13).setTextColor('#111827').setFont('helvetica', 'bold').text('Estadísticas base', this.MARGEN, y);
    doc.setFont('helvetica', 'normal');
    y += 6;
    const anchoBarra = ancho - this.MARGEN * 2 - 40;
    for (const s of p.estadisticas) {
      doc.setFontSize(10).setTextColor('#374151').text(s.nombre, this.MARGEN, y + 4);
      doc.text(String(s.valor), this.MARGEN + 34, y + 4, { align: 'right' });
      doc.setFillColor('#E5E7EB').roundedRect(this.MARGEN + 38, y, anchoBarra, 5, 2.5, 2.5, 'F');
      doc.setFillColor(color).roundedRect(this.MARGEN + 38, y, (s.valor / 255) * anchoBarra, 5, 2.5, 2.5, 'F');
      y += 9;
    }
    const total = p.estadisticas.reduce((acc, s) => acc + s.valor, 0);
    doc.setFont('helvetica', 'bold').text(`Total: ${total}`, ancho - this.MARGEN, y + 2, { align: 'right' });

    this.piesDePagina(doc);
    doc.save(`ficha-${String(p.id).padStart(4, '0')}-${p.nombre}.pdf`);
  }

  // ======================================================================================
  // Utilidades
  // ======================================================================================

  /** Franja de color con título y subtítulo. Devuelve la posición Y donde sigue el contenido. */
  private encabezado(doc: jsPDF, titulo: string, subtitulo: string, color = this.ROJO): number {
    const ancho = doc.internal.pageSize.getWidth();
    doc.setFillColor(color).rect(0, 0, ancho, 28, 'F');
    // Pokébola decorativa
    doc.setFillColor('#FFFFFF').circle(ancho - 22, 14, 8, 'F');
    doc.setDrawColor('#111827').setLineWidth(1).line(ancho - 30, 14, ancho - 14, 14);
    doc.setFillColor('#111827').circle(ancho - 22, 14, 2.2, 'F');
    doc.setTextColor('#FFFFFF').setFont('helvetica', 'bold').setFontSize(18).text(titulo, this.MARGEN, 14);
    doc.setFont('helvetica', 'normal').setFontSize(10).text(subtitulo, this.MARGEN, 21);
    return 38;
  }

  /** Numera todas las páginas: "Página 1 de 3" + leyenda de la app. */
  private piesDePagina(doc: jsPDF): void {
    const total = doc.getNumberOfPages();
    const ancho = doc.internal.pageSize.getWidth();
    const alto = doc.internal.pageSize.getHeight();
    for (let i = 1; i <= total; i++) {
      doc.setPage(i);
      doc.setFontSize(8).setTextColor(this.GRIS);
      doc.text('Pokédex Final · Programación V · Datos: PokeAPI', this.MARGEN, alto - 8);
      doc.text(`Página ${i} de ${total}`, ancho - this.MARGEN, alto - 8, { align: 'right' });
    }
  }

  /** Dibuja una estrella de 5 puntas (las fuentes estándar de PDF no tienen el carácter ★). */
  private estrella(doc: jsPDF, cx: number, cy: number, r: number, llena: boolean): void {
    const puntos: [number, number][] = [];
    for (let i = 0; i < 10; i++) {
      const radio = i % 2 === 0 ? r : r * 0.45;
      const angulo = -Math.PI / 2 + (i * Math.PI) / 5;
      puntos.push([cx + radio * Math.cos(angulo), cy + radio * Math.sin(angulo)]);
    }
    // jsPDF.lines usa desplazamientos relativos entre puntos consecutivos.
    const deltas = puntos.slice(1).map(([x, y], i) => [x - puntos[i][0], y - puntos[i][1]]);
    doc.setFillColor(llena ? '#FACC15' : '#E5E7EB');
    doc.lines(deltas, puntos[0][0], puntos[0][1], [1, 1], 'F', true);
  }

  /** Descarga una imagen y la convierte a data URL (base64). Si falla, devuelve null y el PDF sigue sin ella. */
  private async imagenBase64(url: string): Promise<string | null> {
    try {
      const respuesta = await fetch(url);
      if (!respuesta.ok) return null;
      const blob = await respuesta.blob();
      return await new Promise<string>((resolve, reject) => {
        const lector = new FileReader();
        lector.onload = () => resolve(lector.result as string);
        lector.onerror = reject;
        lector.readAsDataURL(blob);
      });
    } catch {
      return null;
    }
  }

  private contarTipos(favoritos: Favorito[]): [string, number][] {
    const conteo = new Map<string, number>();
    for (const f of favoritos) for (const t of f.tipos) conteo.set(t, (conteo.get(t) ?? 0) + 1);
    return [...conteo.entries()].sort((a, b) => b[1] - a[1]);
  }

  private fechaHoy(): string {
    return new Date().toLocaleDateString('es-AR', { day: '2-digit', month: 'long', year: 'numeric' });
  }

  private capitalizar(texto: string): string {
    return texto.charAt(0).toUpperCase() + texto.slice(1);
  }
}
