import { HttpContext, HttpContextToken } from "@angular/common/http";
import { DestroyRef, inject, Injectable, signal } from "@angular/core";

/** Las peticiones con este contexto salen con x-background-poll: no estiran la sesión por inactividad. */
export const BACKGROUND_POLL = new HttpContextToken<boolean>(() => false);
export const backgroundContext = () => new HttpContext().set(BACKGROUND_POLL, true);

export const LIVE_POLL_MS = 5000;

/**
 * Latido compartido: `tick` sube cada LIVE_POLL_MS solo mientras la pestaña está visible,
 * y quien lo lee vuelve a consultar. Evita timers sueltos y no consulta en segundo plano.
 */
@Injectable({ providedIn: "root" })
export class LivePoll {
  readonly tick = signal(0);
  private readonly timer = setInterval(() => this.beat(), LIVE_POLL_MS);
  // Al volver a la pestaña se actualiza al instante en vez de esperar al siguiente ciclo.
  private readonly onVisible = () => this.beat();

  constructor() {
    document.addEventListener("visibilitychange", this.onVisible);
    inject(DestroyRef).onDestroy(() => this.stop());
  }

  private beat() {
    if (!document.hidden) this.tick.update((n) => n + 1);
  }

  stop() {
    clearInterval(this.timer);
    document.removeEventListener("visibilitychange", this.onVisible);
  }
}
