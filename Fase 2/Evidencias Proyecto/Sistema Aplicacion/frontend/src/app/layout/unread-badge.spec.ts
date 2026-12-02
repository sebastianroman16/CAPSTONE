import { TestBed } from "@angular/core/testing";
import { provideHttpClient } from "@angular/common/http";
import { HttpTestingController, provideHttpClientTesting } from "@angular/common/http/testing";
import { AuthService } from "../core/auth.service";
import { BACKGROUND_POLL, LivePoll } from "../core/live-poll.service";
import { UnreadBadge } from "./unread-badge";

const note = (id: string, readAt: string | null = null) => ({ id, type: "CASE_UPDATE", title: "t", body: "b", readAt, createdAt: "2026-12-02T10:00:00Z" });

describe("Insignia de notificaciones sin leer", () => {
  let http: HttpTestingController;
  const setup = async (withUser: boolean) => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    if (withUser) TestBed.inject(AuthService).user.set({ id: "1", name: "Cliente", email: "c@example.test", role: "CLIENT" });
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(UnreadBadge);
    fixture.detectChanges();
    await fixture.whenStable();
    return fixture;
  };
  const beat = () => { TestBed.inject(LivePoll).tick.update((n) => n + 1); TestBed.tick(); };
  afterEach(() => { TestBed.inject(LivePoll).stop(); http.verify(); });

  it("feliz: cuenta solo las no leídas y las muestra", async () => {
    const fixture = await setup(true);
    http.expectOne((r) => r.url === "/api/notifications").flush([note("a"), note("b", "2026-12-02T11:00:00Z"), note("c")]);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent.trim()).toBe("2");
  });
  it("triste: sin sesión no consulta nada", async () => {
    await setup(false);
    http.expectNone("/api/notifications");
  });
  it("borde: sin pendientes no muestra nada, con más de 9 muestra 9+, y la consulta es de fondo", async () => {
    const fixture = await setup(true);
    const first = http.expectOne((r) => r.url === "/api/notifications");
    expect(first.request.context.get(BACKGROUND_POLL)).toBe(true);
    first.flush([note("a", "2026-12-02T11:00:00Z")]);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent.trim()).toBe("");
    beat();
    http.expectOne((r) => r.url === "/api/notifications").flush(Array.from({ length: 12 }, (_, i) => note(String(i))));
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent.trim()).toBe("9+");
  });
});
