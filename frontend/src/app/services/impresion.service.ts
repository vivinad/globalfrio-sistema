import { Injectable } from '@angular/core';

/**
 * ImpresionService — imprime (o guarda como PDF) solo el documento de la cotización.
 * Copia el documento como hijo directo de <body> y oculta todo lo demás con display:none
 * (ver styles.css, .gf-imprimiendo), así el resto de la página no ocupa hojas en blanco.
 */
@Injectable({
  providedIn: 'root'
})
export class ImpresionService {
  imprimir(documento: Element | null, titulo: string): void {
    if (!documento) {
      return;
    }
    const contenedor = document.createElement('div');
    contenedor.className = 'gf-impresion';
    contenedor.appendChild(documento.cloneNode(true));
    document.body.appendChild(contenedor);
    document.body.classList.add('gf-imprimiendo');

    const tituloOriginal = document.title;
    document.title = titulo;

    let limpio = false;
    const limpiar = () => {
      if (limpio) {
        return;
      }
      limpio = true;
      contenedor.remove();
      document.body.classList.remove('gf-imprimiendo');
      document.title = tituloOriginal;
      window.removeEventListener('afterprint', limpiar);
    };
    window.addEventListener('afterprint', limpiar);

    window.print();
    // En la mayoría de navegadores print() espera a que se cierre el diálogo; afterprint cubre los demás.
    setTimeout(limpiar, 1000);
  }
}
