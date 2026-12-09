import { Injectable, signal } from '@angular/core';

export interface Notificacion {
  id: number;
  tipo: 'exito' | 'error' | 'info';
  mensaje: string;
}

/** Mensajes emergentes (toasts) que se muestran abajo a la derecha y desaparecen solos. */
@Injectable({ providedIn: 'root' })
export class NotificacionService {
  private siguienteId = 0;
  readonly notificaciones = signal<Notificacion[]>([]);

  exito(mensaje: string): void {
    this.mostrar('exito', mensaje);
  }

  error(mensaje: string): void {
    this.mostrar('error', mensaje);
  }

  info(mensaje: string): void {
    this.mostrar('info', mensaje);
  }

  cerrar(id: number): void {
    this.notificaciones.update((lista) => lista.filter((n) => n.id !== id));
  }

  private mostrar(tipo: Notificacion['tipo'], mensaje: string): void {
    const id = ++this.siguienteId;
    this.notificaciones.update((lista) => [...lista, { id, tipo, mensaje }]);
    setTimeout(() => this.cerrar(id), 4000);
  }
}
