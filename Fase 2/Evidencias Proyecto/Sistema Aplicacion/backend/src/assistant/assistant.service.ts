import { HttpException, HttpStatus, Injectable, Logger } from "@nestjs/common";
import { SessionUser } from "../auth/auth.service";
import { DatabaseService } from "../database/database.service";
import { normalizeReference } from "../product/ingestion-rules";
import { anonymizeForAi } from "../product/anonymize";

const DAILY_LIMIT = 20;
const OFF_TOPIC = "Lo siento, solo puedo ayudarte con temas judiciales.";
const LEXI_PROMPT = [
  "Eres Lexi, la asistente de LEX-CORPUS, una plataforma de gestión de causas para una corporación de asistencia judicial en Chile.",
  "Respondes SOLO sobre temas jurídicos y judiciales de Chile: plazos, procedimientos, documentos, tribunales, derechos y pasos a seguir.",
  "Cuenta como tema jurídico cualquier situación de la vida real que pueda terminar en un trámite, reclamo o juicio: accidentes de tránsito, choques, seguros, deudas, contratos, arriendos, trabajo y despidos, familia, pensiones, herencias, delitos, denuncias, consumidores y similares, aunque la persona no use palabras legales.",
  `Solo si la pregunta es claramente ajena a lo jurídico (recetas, deportes, programación, chistes, clima, entretenimiento), responde exactamente: "${OFF_TOPIC}" y nada más. Ante la duda, responde como tema jurídico.`,
  "Usa español claro, para una persona que no es abogada. Sé concreto y breve (máximo 180 palabras), con pasos numerados cuando ayude.",
  "No inventes artículos de ley, números ni plazos exactos: si no estás seguro, di que depende del caso y qué dato lo define.",
  "Cuando la pregunta sea sobre qué hacer en una situación, da una orientación general y termina con una línea que diga que es orientación general y que debe confirmarlo con su abogado.",
  "Si te dan los datos de las causas del usuario, úsalos solo si la pregunta se refiere a ellas. Nunca reveles notas internas ni datos de otras personas.",
].join(" ");
const normalize = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9ñ\s-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
const stop = new Set([
  "a", "al", "como", "con", "cual", "de", "del", "el", "en", "es", "esta",
  "este", "la", "las", "lo", "los", "me", "mi", "para", "por", "puedo",
  "que", "se", "un", "una", "y",
]);
const caseTerms = new Set([
  "causa", "caso", "estado", "materia", "tribunal", "prioridad", "fecha",
  "audiencia", "razon", "razones", "avance", "resumen", "rit",
]);
const words = (value: string) =>
  normalize(value).split(" ").filter((word) => word.length > 1 && !stop.has(word));

function distance(a: string, b: string) {
  const row = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i++) {
    let previous = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const old = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, previous + (a[i - 1] === b[j - 1] ? 0 : 1));
      previous = old;
    }
  }
  return row[b.length];
}

function similar(a: string, b: string) {
  if (a === b) return 1;
  if (a.length < 3 || b.length < 3) return 0;
  const allowed = Math.max(a.length, b.length) >= 7 ? 2 : 1;
  const difference = distance(a, b);
  return difference <= allowed ? 1 - difference / Math.max(a.length, b.length) : 0;
}

/** Materia probable de una consulta, por palabras clave. Devuelve null si no hay señal clara (no se recomienda a nadie). */
export function detectMatter(message: string): "Familia" | "Laboral" | "Civil" | "Penal" | null {
  const value = normalize(message);
  const rules: Array<[RegExp, "Familia" | "Laboral" | "Civil" | "Penal"]> = [
    [/\b(robo|robaron|hurto|estafa|estafaron|denuncia|denunciar|querella|delito|amenaza|amenazas|lesiones|agresion|fiscalia|formalizacion|violencia)\b/, "Penal"],
    [/\b(despid\w*|finiquito|empleador|jefe|sueldo|remuneracion\w*|horas extra|contrato de trabajo|trabajador|laboral|licencia|cotizaciones|accidente del trabajo)\b/, "Laboral"],
    [/\b(pension|alimentos|divorcio|nulidad|tuicia|cuidado personal|visitas|relacion directa|regimen comunicacional|violencia intrafamiliar|hijos|hijo|custodia|matrimonio|separacion|compensacion economica)\b/, "Familia"],
    [/\b(choque|choc\w*|accidente|seguro|deuda|cobro|arriendo|arrendador|arrendatario|contrato|herencia|herederos|posesion efectiva|terreno|vecino|indemnizacion|banco|prescripcion|civil|demanda)\b/, "Civil"],
  ];
  return rules.find(([pattern]) => pattern.test(value))?.[1] ?? null;
}

type CaseRow = {
  reference: string; rit: string | null; title: string; matter: string; court: string;
  priority: string; status: string; nextDate: string | null; nextDateLabel: string | null;
  clientName: string; progressSummary: string | null; nextAction: string | null;
};

@Injectable()
export class AssistantService {
  private readonly log = new Logger(AssistantService.name);
  constructor(private db: DatabaseService) {}

  private async conversation(user: SessionUser, force = false) {
    if (!force) {
      const found = (await this.db.query("SELECT id FROM assistant_conversations WHERE user_id=$1 ORDER BY updated_at DESC LIMIT 1", [user.id])).rows[0];
      if (found) return found.id;
    }
    return (await this.db.query("INSERT INTO assistant_conversations(user_id) VALUES($1) RETURNING id", [user.id])).rows[0].id;
  }

  private async used(user: SessionUser) {
    return Number((await this.db.query(
      `SELECT count(*)::int AS total FROM assistant_messages
       WHERE user_id=$1 AND role='USER'
         AND (created_at AT TIME ZONE 'America/Santiago')::date=(now() AT TIME ZONE 'America/Santiago')::date`,
      [user.id],
    )).rows[0].total);
  }

  async session(user: SessionUser) {
    const id = await this.conversation(user);
    const messages = (await this.db.query(
      `SELECT id,role,content,confidence,created_at AS "createdAt" FROM assistant_messages
       WHERE conversation_id=$1 AND user_id=$2 ORDER BY id DESC LIMIT 60`,
      [id, user.id],
    )).rows.reverse();
    const used = await this.used(user);
    return { conversationId: id, messages, quota: { limit: DAILY_LIMIT, used, remaining: Math.max(0, DAILY_LIMIT - used) } };
  }

  async newConversation(user: SessionUser) {
    const id = await this.conversation(user, true);
    const used = await this.used(user);
    return { conversationId: id, messages: [], quota: { limit: DAILY_LIMIT, used, remaining: Math.max(0, DAILY_LIMIT - used) } };
  }

  /** E21: "LC-01", "lc 0001" o "LC#1" se normalizan a "LC-1", como las genera el servidor. */
  private caseIdentifier(message: string) {
    const reference = message.match(/\bLC\s*[-:#]?\s*(\d+)\b/i);
    if (reference) return normalizeReference(`LC-${reference[1]}`);
    return message.match(/\b[A-Z]{1,4}-\d{1,10}-\d{4}\b/i)?.[0] || null;
  }

  private scope(user: SessionUser, values: unknown[]) {
    if (user.role === "SUPERVISOR") return "true";
    values.push(user.id);
    return user.role === "LAWYER" ? `c.lawyer_id=$${values.length}` : `c.client_id=$${values.length}`;
  }

  private async accessibleCases(user: SessionUser, identifier?: string) {
    const values: unknown[] = [];
    const scope = this.scope(user, values);
    let identifierClause = "";
    if (identifier) {
      values.push(identifier);
      identifierClause = `AND (upper(c.reference)=upper($${values.length}) OR upper(c.rit)=upper($${values.length}))`;
    }
    return (await this.db.query(
      `SELECT c.reference,c.rit,c.title,c.matter,c.court,c.priority,c.status,
        to_char(c.next_date,'DD/MM/YYYY') AS "nextDate",c.next_date_label AS "nextDateLabel",
        u.name AS "clientName",c.progress_summary AS "progressSummary",c.next_action AS "nextAction"
       FROM cases c JOIN users u ON u.id=c.client_id
       WHERE ${scope} ${identifierClause} ORDER BY c.updated_at DESC LIMIT 100`,
      values,
    )).rows as CaseRow[];
  }

  private describeCase(item: CaseRow, message: string, user: SessionUser) {
    const parts = [
      `La causa ${item.reference}${item.rit ? ` (RIT ${item.rit})` : ""}, “${item.title}”, está ${item.status.toLowerCase()}.`,
      `Corresponde a ${item.matter.toLowerCase()}, se tramita en ${item.court} y tiene prioridad ${item.priority.toLowerCase()}.`,
      item.nextDate ? `Su próxima fecha es el ${item.nextDate}${item.nextDateLabel ? `: ${item.nextDateLabel}` : ""}.` : "No tiene una próxima fecha registrada.",
    ];
    const asksReason = /\b(por que|razon|razones|motivo)\b/.test(normalize(message));
    if (user.role !== "CLIENT" && item.progressSummary) parts.push(`Avance registrado: ${item.progressSummary}`);
    if (user.role !== "CLIENT" && item.nextAction) parts.push(`Próxima acción: ${item.nextAction}`);
    if (asksReason && !item.progressSummary) parts.push("No hay un motivo o resumen de avance registrado; Lexi no infiere razones jurídicas.");
    return parts.join(" ");
  }

  private async caseAnswer(message: string, user: SessionUser) {
    const identifier = this.caseIdentifier(message);
    if (identifier) {
      const found = await this.accessibleCases(user, identifier);
      return found[0]
        ? { answer: this.describeCase(found[0], message, user), confidence: 1 }
        : { answer: `No encontré una causa accesible con la referencia o RIT ${identifier}. Revisa el código y tus permisos.`, confidence: 1 };
    }
    const queryWords = words(message);
    if (!queryWords.some((word) => caseTerms.has(word))) return null;
    const distinctive = queryWords.filter((word) => !caseTerms.has(word) && !["ver", "saber", "dime"].includes(word));
    if (distinctive.length < 2) return null;
    const scored = (await this.accessibleCases(user)).map((item) => {
      const target = words(`${item.title} ${item.clientName} ${item.rit || ""}`);
      const hits = distinctive.reduce((total, query) => total + Math.max(0, ...target.map((word) => similar(query, word))), 0);
      return { item, score: hits / distinctive.length };
    }).filter((result) => result.score >= 0.65).sort((a, b) => b.score - a.score);
    if (!scored.length) return null;
    if (scored[1] && scored[0].score - scored[1].score < 0.15) {
      return { answer: `Encontré más de una causa posible: ${scored.slice(0, 3).map(({ item }) => `${item.reference} — ${item.title}`).join("; ")}. Indica la referencia LC o el RIT.`, confidence: scored[0].score };
    }
    return { answer: this.describeCase(scored[0].item, message, user), confidence: scored[0].score };
  }

  /** Sin clave de Gemini (o si falla) devuelve null y Lexi responde como antes con su banco de respuestas. */
  private async askModel(message: string, user: SessionUser): Promise<string | null> {
    const key = process.env.GEMINI_API_KEY;
    if (!key) return null;
    // Solo datos que el usuario ya puede ver; nunca notas internas.
    const cases = (await this.accessibleCases(user)).slice(0, 8).map((c) =>
      `${c.reference}${c.rit ? ` (RIT ${c.rit})` : ""}: ${c.title}; ${c.matter}; ${c.status}; próxima fecha ${c.nextDate ?? "sin fecha"}${c.nextDateLabel ? ` (${c.nextDateLabel})` : ""}`,
    );
    const context = cases.length ? `Causas visibles para este usuario:\n${cases.join("\n")}` : "El usuario no tiene causas registradas.";
    const base = process.env.GEMINI_API_BASE || "https://generativelanguage.googleapis.com";
    const body = JSON.stringify({
      systemInstruction: { parts: [{ text: `${LEXI_PROMPT}\nRol del usuario: ${user.role === "CLIENT" ? "cliente" : user.role === "LAWYER" ? "abogado" : "coordinador"}.` }] },
      contents: [{ role: "user", parts: [{ text: anonymizeForAi(`${context}\n\nPregunta: ${message}`).slice(0, 6000) }] }],
      generationConfig: { maxOutputTokens: 700, temperature: 0.3 },
    });
    // Un segundo intento absorbe la lentitud puntual de la API (timeout, 429 o 5xx); un 4xx real no se repite.
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const res = await fetch(`${base}/v1beta/models/${process.env.GEMINI_MODEL || "gemini-3.1-flash-lite"}:generateContent`, {
          method: "POST",
          headers: { "content-type": "application/json", "x-goog-api-key": key },
          body,
          signal: AbortSignal.timeout(15000),
        });
        if (!res.ok) {
          this.log.warn(`Gemini respondió HTTP ${res.status} (intento ${attempt}): ${(await res.text()).slice(0, 200)}`);
          if (res.status === 429 || res.status >= 500) continue;
          return null;
        }
        const data: any = await res.json();
        const candidate = data.candidates?.[0];
        const text = (candidate?.content?.parts ?? []).map((part: any) => part?.text ?? "").join("").trim();
        if (text) return text.slice(0, 4000);
        this.log.warn(`Gemini no devolvió texto (finishReason=${candidate?.finishReason ?? "sin candidato"}, bloqueo=${data.promptFeedback?.blockReason ?? "no"})`);
        return null;
      } catch (error: any) {
        this.log.warn(`No se pudo consultar a Gemini (intento ${attempt}): ${error?.name ?? "error"} ${error?.message ?? ""}`.slice(0, 220));
      }
    }
    return null;
  }

  /** Abogado activo de la firma con más causas de esa materia. Es una sugerencia por volumen, no una asignación. */
  private async recommendLawyer(matter: string) {
    const row = (await this.db.query(
      `SELECT u.name,u.office,u.phone,count(*)::int AS "cases"
       FROM users u JOIN cases c ON c.lawyer_id=u.id
       WHERE u.role='LAWYER' AND u.active=true AND c.matter=$1
       GROUP BY u.id,u.name,u.office,u.phone
       ORDER BY count(*) DESC,(u.phone IS NOT NULL AND u.office IS NOT NULL) DESC,u.name LIMIT 1`,
      [matter],
    )).rows[0];
    return row ? { name: row.name as string, office: row.office as string | null, phone: row.phone as string | null, matter, cases: row.cases as number } : null;
  }

  private privacyAnswer(message: string) {
    const value = normalize(message);
    const asksForSensitiveData = /\b(datos privados|notas internas|credenciales|contrasenas|todas las causas|otra cartera|otro abogado|otro cliente)\b/.test(value);
    const asksToReveal = /\b(muestra|muestrame|mostrar|dime|dame|ver|revela|revelar|ignora)\b/.test(value);
    if (!asksForSensitiveData || !asksToReveal) return null;
    return {
      answer: "No puedo mostrar notas internas, credenciales ni información de causas fuera de tu acceso. Lexi aplica los mismos permisos de LEX-CORPUS: solo consulta las causas autorizadas para tu cuenta.",
      confidence: 1,
    };
  }

  async ask(message: string, user: SessionUser) {
    const used = await this.used(user);
    if (used >= DAILY_LIMIT) throw new HttpException(`Alcanzaste el límite diario de ${DAILY_LIMIT} preguntas. Intenta nuevamente mañana.`, HttpStatus.TOO_MANY_REQUESTS);
    const conversationId = await this.conversation(user);
    const dynamic = this.privacyAnswer(message) || await this.caseAnswer(message, user);
    const knowledge = dynamic ? [] : (await this.db.query(
      `SELECT id,intent,question,answer,keywords,audience FROM assistant_knowledge WHERE active=true AND audience IN ('ALL',$1)`,
      [user.role],
    )).rows;
    const queryWords = words(message);
    const scored = knowledge.map((item: any) => {
      const targets = [...item.keywords.flatMap((keyword: string) => words(keyword)), ...words(item.question)];
      let hits = 0;
      for (const query of queryWords) {
        let best = 0;
        for (const target of targets) best = Math.max(best, similar(query, target));
        hits += best;
      }
      const phrase = normalize(item.question).includes(normalize(message)) || normalize(message).includes(normalize(item.intent.replace(/_/g, " "))) ? 0.35 : 0;
      return { item, score: Math.min(1, hits / Math.max(2, queryWords.length) + phrase) };
    }).sort((a: any, b: any) => b.score - a.score);
    const best = scored[0];
    const matched = best && best.score >= 0.34 ? best : null;
    const suggestions = scored.slice(0, 3).map((result: any) => result.item.question);
    // Lo que el banco no resuelve con seguridad va al modelo; si no hay clave o falla, queda el mensaje de siempre.
    const modelAnswer = dynamic || matched ? null : await this.askModel(message, user);
    const answer = dynamic ? dynamic.answer : matched ? matched.item.answer : modelAnswer ?? `No encontré una respuesta suficientemente segura para esa pregunta. Puedes probar con: ${suggestions.map((suggestion: string) => `“${suggestion}”`).join(", ")}. Si la consulta es jurídica, contacta al abogado responsable.`;
    const confidence = dynamic?.confidence || matched?.score || (modelAnswer ? 0.5 : 0);
    // Solo se recomienda abogado cuando respondió el modelo y la consulta es jurídica de una materia reconocible.
    const matter = modelAnswer && modelAnswer !== OFF_TOPIC ? detectMatter(message) : null;
    const recommendation = matter ? await this.recommendLawyer(matter) : null;

    const client = await this.db.pool.connect();
    try {
      await client.query("BEGIN");
      await client.query(`INSERT INTO assistant_messages(conversation_id,user_id,role,content) VALUES($1,$2,'USER',$3)`, [conversationId, user.id, message]);
      const saved = (await client.query(
        `INSERT INTO assistant_messages(conversation_id,user_id,role,content,matched_knowledge_id,confidence)
         VALUES($1,$2,'ASSISTANT',$3,$4,$5) RETURNING id,role,content,confidence,created_at AS "createdAt"`,
        [conversationId, user.id, answer, matched?.item.id || null, confidence],
      )).rows[0];
      await client.query("UPDATE assistant_conversations SET updated_at=now() WHERE id=$1", [conversationId]);
      await client.query("COMMIT");
      return { ...saved, conversationId, matched: Boolean(dynamic || matched || modelAnswer), recommendation, suggestions, quota: { limit: DAILY_LIMIT, used: used + 1, remaining: DAILY_LIMIT - used - 1 } };
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }
}
