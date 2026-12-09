import { Injectable, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Auth } from '@angular/fire/auth';
import { Firestore } from '@angular/fire/firestore';
import {
  User,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { Timestamp, doc, setDoc } from 'firebase/firestore';
import { authState } from 'rxfire/auth';
import { Observable, shareReplay } from 'rxjs';

/**
 * Encapsula Firebase Authentication. Los componentes nunca llaman al SDK directamente:
 * si mañana cambiamos de proveedor, solo se toca este archivo.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly auth = inject(Auth);
  private readonly firestore = inject(Firestore);

  /** Emite el usuario actual (o null) cada vez que cambia la sesión. */
  readonly usuario$: Observable<User | null> = authState(this.auth).pipe(shareReplay(1));

  /** Mismo dato como signal, para usar directo en las plantillas. `undefined` = todavía cargando. */
  readonly usuario = toSignal(this.usuario$, { initialValue: undefined });

  async login(email: string, password: string): Promise<void> {
    await signInWithEmailAndPassword(this.auth, email, password);
  }

  async registrar(nombre: string, email: string, password: string): Promise<void> {
    const credencial = await createUserWithEmailAndPassword(this.auth, email, password);
    await updateProfile(credencial.user, { displayName: nombre });
    // Perfil del usuario en Firestore (documento padre de su colección de favoritos).
    await setDoc(doc(this.firestore, 'usuarios', credencial.user.uid), {
      nombre,
      email,
      creadoEn: Timestamp.now(),
    });
  }

  logout(): Promise<void> {
    return signOut(this.auth);
  }

  /** Traduce los códigos de error de Firebase a mensajes claros para el usuario. */
  mensajeDeError(error: unknown): string {
    const codigo = (error as { code?: string })?.code ?? '';
    const mensajes: Record<string, string> = {
      'auth/invalid-credential': 'Email o contraseña incorrectos.',
      'auth/invalid-email': 'El email no tiene un formato válido.',
      'auth/user-disabled': 'Esta cuenta fue deshabilitada.',
      'auth/email-already-in-use': 'Ya existe una cuenta con ese email.',
      'auth/weak-password': 'La contraseña debe tener al menos 6 caracteres.',
      'auth/too-many-requests': 'Demasiados intentos. Esperá unos minutos y volvé a probar.',
      'auth/network-request-failed': 'Sin conexión. Revisá tu internet.',
      'auth/api-key-not-valid.-please-pass-a-valid-api-key.':
        'Firebase no está configurado (revisar src/environments/environment.ts).',
    };
    return mensajes[codigo] ?? 'Ocurrió un error inesperado. Intentá de nuevo.';
  }
}
