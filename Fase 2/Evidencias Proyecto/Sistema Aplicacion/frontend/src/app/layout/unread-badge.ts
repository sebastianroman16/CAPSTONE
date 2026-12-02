import { Component, effect, inject, signal, untracked } from "@angular/core";
import { AuthService } from "../core/auth.service";
import { LivePoll } from "../core/live-poll.service";
import { ProductService } from "../core/product.service";

/** Insignia con las notificaciones sin leer. Consulta en cada latido y no cuenta como actividad del usuario. */
@Component({
  selector: "app-unread-badge",
  template: `@if (unread() > 0) {<span class="nav-unread" role="status" [attr.aria-label]="unread() + ' notificaciones sin leer'">{{ unread() > 9 ? "9+" : unread() }}</span>}`,
})
export class UnreadBadge {
  private readonly auth = inject(AuthService);
  private readonly product = inject(ProductService);
  private readonly live = inject(LivePoll);
  readonly unread = signal(0);

  constructor() {
    effect(() => {
      this.live.tick();
      untracked(() => {
        if (!this.auth.user()) return;
        this.product.pollNotifications(30).subscribe({
          next: (list) => this.unread.set(list.filter((n) => !n.readAt).length),
          error: () => {},
        });
      });
    });
  }
}
