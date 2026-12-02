// Datos ficticios para la presentación: abogados, clientes y causas en distintos estados.
// Todas las fechas son relativas a hoy. Es idempotente: si ya se sembró, no hace nada.
// Uso: npm run db:seed && npm run db:seed:demo   (la clave de todos es SEED_PASSWORD)
import "dotenv/config";
import pg from "pg";
import { randomBytes, scryptSync } from "node:crypto";

if (process.env.NODE_ENV === "production") throw new Error("Seed deshabilitado en producción.");
const password = process.env.SEED_PASSWORD;
if (!password || password.length < 12) throw new Error("Define SEED_PASSWORD con al menos 12 caracteres.");
if (!process.env.DATABASE_URL) throw new Error("Falta DATABASE_URL");
const salt = randomBytes(16).toString("hex");
const hash = `scrypt:${salt}:${scryptSync(password, salt, 64).toString("hex")}`;

const E = (n) => `${n}@example.test`;
const DEMO_LAWYER = E("abogado");
const lawyers = [
  ["camila.rojas", "Camila Rojas Fuentes", "+56 9 7412 3350", "Oficina Santiago Centro"],
  ["matias.fernandez", "Matías Fernández Soto", "+56 9 6203 1184", "Oficina Santiago Centro"],
  ["daniela.pizarro", "Daniela Pizarro Vega", "+56 9 5871 2046", "Oficina Providencia"],
  ["andres.contreras", "Andrés Contreras Mora", "+56 9 8120 4471", "Oficina Concepción"],
];
// [correo, nombre, abogado]
const clients = [
  ["javiera.morales", "Javiera Morales Castro", "abogado"], ["roberto.salinas", "Roberto Salinas Pinto", "abogado"],
  ["constanza.vidal", "Constanza Vidal Núñez", "abogado"],
  ["pablo.herrera", "Pablo Herrera Díaz", "camila.rojas"], ["francisca.lagos", "Francisca Lagos Muñoz", "camila.rojas"],
  ["sergio.bravo", "Sergio Bravo Tapia", "camila.rojas"], ["carolina.espinoza", "Carolina Espinoza Reyes", "camila.rojas"],
  ["ignacio.parra", "Ignacio Parra Silva", "camila.rojas"],
  ["marcela.ortiz", "Marcela Ortiz Araya", "matias.fernandez"], ["cristian.venegas", "Cristian Venegas Lira", "matias.fernandez"],
  ["patricia.soto", "Patricia Soto Guzmán", "matias.fernandez"], ["jorge.maldonado", "Jorge Maldonado Cea", "matias.fernandez"],
  ["valentina.carcamo", "Valentina Cárcamo Poblete", "matias.fernandez"],
  ["felipe.alarcon", "Felipe Alarcón Gálvez", "daniela.pizarro"], ["natalia.cortes", "Natalia Cortés Ibáñez", "daniela.pizarro"],
  ["rodrigo.tobar", "Rodrigo Tobar Leiva", "daniela.pizarro"], ["beatriz.quiroga", "Beatriz Quiroga Henríquez", "daniela.pizarro"],
  ["mauricio.navarrete", "Mauricio Navarrete Ríos", "andres.contreras"], ["lorena.figueroa", "Lorena Figueroa Paredes", "andres.contreras"],
  ["hector.sandoval", "Héctor Sandoval Rojas", "andres.contreras"], ["pamela.ulloa", "Pamela Ulloa Becerra", "andres.contreras"],
  ["tomas.aguilera", "Tomás Aguilera Fuentes", "andres.contreras"],
];
const STAGES = ["ASSESSMENT", "PREPARATION", "IN_PROGRESS", "FOLLOW_UP", "COMPLETED"];
// Avance por materia y etapa: [resumen, próxima acción]
const PROGRESS = {
  Familia: {
    ASSESSMENT: ["Se revisaron los antecedentes familiares y se evaluó la vía procesal.", "Reunir certificados de nacimiento y matrimonio."],
    PREPARATION: ["Se redactó y presentó la demanda; se espera la citación a audiencia.", "Preparar la prueba documental para la audiencia preparatoria."],
    IN_PROGRESS: ["Se realizó la audiencia preparatoria y se fijó el juicio.", "Coordinar con el cliente la declaración y los testigos."],
    FOLLOW_UP: ["Se dictó resolución provisoria; se monitorea su cumplimiento.", "Verificar el cumplimiento y reportar al cliente."],
    COMPLETED: ["La causa terminó con sentencia favorable y ejecutoriada.", "Entregar copia de la sentencia y cerrar la causa."],
  },
  Civil: {
    ASSESSMENT: ["Se analizó el contrato y la documentación de respaldo.", "Solicitar al cliente copias de contrato, pagarés y comprobantes."],
    PREPARATION: ["Se preparó la demanda con sus anexos y se estimó la cuantía.", "Ingresar la demanda y solicitar la notificación."],
    IN_PROGRESS: ["La contraparte fue notificada y contestó la demanda.", "Preparar réplica y propuesta de bases de conciliación."],
    FOLLOW_UP: ["Se rindió la prueba; se espera la citación a oír sentencia.", "Seguimiento diario del estado de la causa."],
    COMPLETED: ["Sentencia ejecutoriada; se cumplió lo resuelto.", "Cerrar la causa y archivar el expediente."],
  },
  Laboral: {
    ASSESSMENT: ["Se revisaron contrato, finiquito y liquidaciones de sueldo.", "Calcular las prestaciones adeudadas."],
    PREPARATION: ["Se realizó el reclamo previo y se preparó la demanda.", "Ingresar la demanda en el tribunal laboral."],
    IN_PROGRESS: ["Se celebró la audiencia preparatoria y se fijó la audiencia de juicio.", "Preparar la declaración de testigos y la prueba documental."],
    FOLLOW_UP: ["Se realizó el juicio; se espera la sentencia.", "Seguimiento de la sentencia y eventual recurso de nulidad."],
    COMPLETED: ["Se alcanzó un avenimiento y se pagaron las prestaciones.", "Cerrar la causa."],
  },
  Penal: {
    ASSESSMENT: ["Se analizaron los antecedentes de la investigación del Ministerio Público.", "Solicitar copia de la carpeta investigativa."],
    PREPARATION: ["Se presentó la querella y se solicitaron diligencias.", "Preparar la audiencia de formalización."],
    IN_PROGRESS: ["Se realizó la formalización y se fijó el plazo de investigación.", "Reunirse con el cliente para preparar su declaración."],
    FOLLOW_UP: ["Se presentó la acusación; se espera la audiencia de preparación del juicio oral.", "Ofrecer la prueba y coordinar a los testigos."],
    COMPLETED: ["La causa terminó con sobreseimiento definitivo.", "Informar al cliente y cerrar la causa."],
  },
};
const COURTS = {
  Familia: ["1° Juzgado de Familia de Santiago", "2° Juzgado de Familia de Santiago", "Juzgado de Familia de Puente Alto", "Juzgado de Familia de Maipú", "Juzgado de Familia de San Miguel"],
  Civil: ["3° Juzgado Civil de Santiago", "12° Juzgado Civil de Santiago", "1° Juzgado Civil de Valparaíso", "2° Juzgado Civil de Concepción", "Juzgado Civil de Puente Alto"],
  Laboral: ["1° Juzgado de Letras del Trabajo de Santiago", "2° Juzgado de Letras del Trabajo de Santiago", "Juzgado de Letras del Trabajo de Valparaíso", "Juzgado de Letras del Trabajo de Concepción"],
  Penal: ["Juzgado de Garantía de Santiago", "4° Juzgado de Garantía de Santiago", "Juzgado de Garantía de Puente Alto", "Tribunal de Juicio Oral en lo Penal de Santiago"],
};
const NOTES = [
  "Prefiere contacto por WhatsApp en horario de tarde.",
  "Falta que entregue copia de su cédula y comprobante de domicilio.",
  "Contraparte propuso un acuerdo; evaluar antes de la audiencia.",
  "Cliente con disponibilidad limitada por trabajo; agendar con anticipación.",
  "Revisar jurisprudencia reciente de la Corte de Apelaciones sobre el punto.",
  "Existe riesgo de prescripción; priorizar la presentación.",
];
// [cliente, carátula, RIT, materia, índice tribunal, prioridad, estado, etapa(-1 sin reportar), días a próxima fecha, descripción fecha]
const cases = [
  ["javiera.morales", "Morales con Banco del Pacífico S.A.", "C-4521-2026", "Civil", 0, "Alta", "Activa", 2, 6, "Audiencia de conciliación"],
  ["javiera.morales", "Morales / Castro — Divorcio unilateral", "C-1187-2026", "Familia", 1, "Media", "Activa", 1, 21, "Audiencia preparatoria"],
  ["roberto.salinas", "Salinas con Constructora Altamira Ltda.", "O-312-2026", "Laboral", 0, "Alta", "Activa", 3, 4, "Audiencia de juicio"],
  ["roberto.salinas", "Salinas con Transportes Andes SpA", "O-98-2025", "Laboral", 1, "Baja", "Archivada", 4, null, null],
  ["constanza.vidal", "Vidal con Seguros Cordillera S.A.", "C-3310-2026", "Civil", 1, "Media", "Activa", 0, 35, "Contestación de la demanda"],
  ["constanza.vidal", "Vidal / Pinto — Alimentos mayores", "C-905-2026", "Familia", 2, "Alta", "Activa", 2, 9, "Audiencia de juicio"],
  ["cliente", "Cliente demo — Cumplimiento de visitas", "C-1740-2026", "Familia", 0, "Media", "Activa", -1, 14, "Audiencia de cumplimiento"],
  ["pablo.herrera", "Herrera / Silva — Cuidado personal", "C-2011-2026", "Familia", 3, "Alta", "Activa", 2, 3, "Audiencia preparatoria"],
  ["pablo.herrera", "Herrera con Inmobiliaria Los Aromos S.A.", "C-5120-2026", "Civil", 0, "Media", "Activa", 1, 40, "Audiencia de conciliación"],
  ["francisca.lagos", "Lagos — Medida cautelar por violencia intrafamiliar", "F-77-2026", "Familia", 1, "Alta", "Activa", 3, 2, "Audiencia de cautelares"],
  ["francisca.lagos", "Lagos / Rojas — Compensación económica", "C-3345-2025", "Familia", 4, "Media", "Archivada", 4, null, null],
  ["sergio.bravo", "Bravo con Comercial Ferretek SpA", "C-6672-2026", "Civil", 2, "Baja", "Activa", 0, 55, "Audiencia de contestación"],
  ["carolina.espinoza", "Espinoza — Posesión efectiva", "V-410-2026", "Civil", 0, "Media", "Activa", 1, 18, "Resolución de posesión efectiva"],
  ["carolina.espinoza", "Espinoza / Reyes — Régimen comunicacional", "C-2650-2026", "Familia", 2, "Media", "Activa", -1, 27, "Audiencia preparatoria"],
  ["ignacio.parra", "Parra con Automotriz del Sur S.A.", "C-7001-2026", "Civil", 3, "Alta", "Activa", 2, 11, "Audiencia de prueba"],
  ["marcela.ortiz", "Ortiz con Retail Plaza S.A.", "O-455-2026", "Laboral", 1, "Alta", "Activa", 2, 5, "Audiencia preparatoria"],
  ["marcela.ortiz", "Ortiz — Tutela de derechos fundamentales", "T-39-2026", "Laboral", 1, "Alta", "Activa", 3, 13, "Audiencia de juicio"],
  ["cristian.venegas", "Venegas con Minera Los Andes Ltda.", "O-120-2026", "Laboral", 2, "Media", "Activa", 1, 30, "Audiencia preparatoria"],
  ["cristian.venegas", "Venegas — Cobro de prestaciones", "M-88-2025", "Laboral", 3, "Baja", "Archivada", 4, null, null],
  ["patricia.soto", "Soto con Servicios de Aseo Brillante SpA", "O-701-2026", "Laboral", 0, "Media", "Activa", 0, 45, "Audiencia preparatoria"],
  ["jorge.maldonado", "Maldonado con Cooperativa Agrícola del Maule", "O-233-2026", "Laboral", 3, "Alta", "Activa", 2, 8, "Audiencia de juicio"],
  ["jorge.maldonado", "Maldonado — Nulidad del despido", "O-514-2026", "Laboral", 0, "Media", "Activa", -1, 50, "Audiencia preparatoria"],
  ["valentina.carcamo", "Cárcamo con Clínica Santa Beatriz S.A.", "T-61-2026", "Laboral", 0, "Alta", "Activa", 1, 16, "Audiencia preparatoria"],
  ["valentina.carcamo", "Cárcamo — Accidente del trabajo", "O-844-2025", "Laboral", 2, "Baja", "Archivada", 4, null, null],
  ["felipe.alarcon", "Alarcón — Defensa por lesiones", "P-1530-2026", "Penal", 0, "Alta", "Activa", 2, 3, "Audiencia de preparación de juicio oral"],
  ["felipe.alarcon", "Alarcón — Querella por estafa", "P-2208-2026", "Penal", 1, "Media", "Activa", 1, 22, "Audiencia de formalización"],
  ["natalia.cortes", "Cortés — Querella por robo con intimidación", "P-3187-2026", "Penal", 3, "Alta", "Activa", 3, 10, "Audiencia de juicio oral"],
  ["natalia.cortes", "Cortés — Amenazas", "P-905-2025", "Penal", 0, "Baja", "Archivada", 4, null, null],
  ["rodrigo.tobar", "Tobar — Conducción en estado de ebriedad", "P-4410-2026", "Penal", 1, "Media", "Activa", 0, 33, "Audiencia de control"],
  ["beatriz.quiroga", "Quiroga — Hurto simple", "P-2766-2026", "Penal", 2, "Baja", "Activa", -1, 60, "Audiencia de formalización"],
  ["beatriz.quiroga", "Quiroga — Apropiación indebida", "P-3902-2026", "Penal", 3, "Alta", "Activa", 2, 12, "Audiencia de juicio oral"],
  ["mauricio.navarrete", "Navarrete con Banco Austral S.A. (cobro ejecutivo)", "C-8120-2026", "Civil", 1, "Alta", "Activa", 2, 7, "Audiencia de excepciones"],
  ["mauricio.navarrete", "Navarrete — Prescripción de deuda", "C-4403-2026", "Civil", 1, "Media", "Activa", 1, 26, "Audiencia de conciliación"],
  ["lorena.figueroa", "Figueroa / Pino — Divorcio de común acuerdo", "C-1902-2026", "Familia", 0, "Baja", "Activa", 3, 19, "Audiencia de divorcio"],
  ["lorena.figueroa", "Figueroa — Alimentos menores", "C-2488-2025", "Familia", 3, "Media", "Archivada", 4, null, null],
  ["hector.sandoval", "Sandoval con Inmobiliaria Horizonte Ltda.", "C-5931-2026", "Civil", 0, "Alta", "Activa", 2, 4, "Audiencia de prueba"],
  ["hector.sandoval", "Sandoval — Cobro de arriendo", "C-3077-2026", "Civil", 4, "Baja", "Activa", 0, 42, "Audiencia de contestación"],
  ["pamela.ulloa", "Ulloa / Méndez — Cuidado personal compartido", "C-1456-2026", "Familia", 4, "Alta", "Activa", 1, 15, "Audiencia preparatoria"],
  ["pamela.ulloa", "Ulloa — Juicio de precario", "C-6215-2026", "Civil", 0, "Media", "Activa", -1, 38, "Audiencia de contestación"],
  ["tomas.aguilera", "Aguilera con Seguros Cordillera S.A.", "C-7688-2026", "Civil", 2, "Media", "Activa", 2, 24, "Audiencia de prueba"],
  ["tomas.aguilera", "Aguilera / Soto — Régimen de visitas", "C-2933-2026", "Familia", 3, "Media", "Activa", 3, -3, "Audiencia de cumplimiento (por reprogramar)"],
];

const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
await db.connect();
const q = (text, values) => db.query(text, values);
try {
  if ((await q("SELECT 1 FROM users WHERE email=$1", [E("camila.rojas")])).rowCount) {
    console.log("Los datos de demostración ya estaban cargados; no se hizo nada.");
    process.exit(0);
  }
  const demoLawyer = (await q("SELECT id FROM users WHERE email=$1 AND role='LAWYER'", [DEMO_LAWYER])).rows[0]?.id;
  if (!demoLawyer) throw new Error("Falta el abogado de demostración. Ejecuta antes npm run db:seed.");
  await q("BEGIN");
  const lawyerId = { abogado: demoLawyer };
  for (const [key, name, phone, office] of lawyers)
    lawyerId[key] = (await q(
      `INSERT INTO users(name,email,password_hash,role,phone,office) VALUES($1,$2,$3,'LAWYER',$4,$5) RETURNING id`,
      [name, E(key), hash, phone, office],
    )).rows[0].id;
  const clientId = { cliente: (await q("SELECT id FROM users WHERE email=$1", [E("cliente")])).rows[0].id };
  const clientLawyer = { cliente: "abogado" };
  let n = 0;
  for (const [key, name, lawyer] of clients) {
    const phone = `+56 9 ${4000 + n * 137} ${1000 + n * 291}`.slice(0, 18);
    clientId[key] = (await q(
      `INSERT INTO users(name,email,password_hash,role,lawyer_id,phone) VALUES($1,$2,$3,'CLIENT',$4,$5) RETURNING id`,
      [name, E(key), hash, lawyerId[lawyer], phone],
    )).rows[0].id;
    clientLawyer[key] = lawyer;
    n++;
  }

  const stats = { cases: 0, events: 0, deadlines: 0, messages: 0, notifications: 0, requests: 0 };
  for (const [i, c] of cases.entries()) {
    const [client, title, rit, matter, courtIdx, priority, status, stage, days, label] = c;
    const lawyer = clientLawyer[client];
    const court = COURTS[matter][courtIdx % COURTS[matter].length];
    const ago = 25 + ((i * 7) % 90); // la causa se creó hace 25–115 días
    const last = stage >= 0 ? PROGRESS[matter][STAGES[stage]] : [null, null];
    const lastDays = status === "Archivada" ? 20 + (i % 30) : 1 + ((i * 3) % 18);
    const nEvents = stage < 0 ? 0 : Math.min(3, stage + 1);
    const created = (await q(
      `INSERT INTO cases(lawyer_id,client_id,rit,title,matter,court,priority,status,next_date,next_date_label,internal_notes,
         progress_stage,progress_summary,next_action,progress_updated_at,version,created_at,updated_at)
       VALUES($1,$2,$3,$4,$5,$6,$7,$8,CASE WHEN $9::int IS NULL THEN NULL ELSE current_date+$9::int END,$10,$11,$12,$13,$14,
         CASE WHEN $19::boolean THEN now()-make_interval(days=>$15::int) END,$16,
         now()-make_interval(days=>$17::int),now()-make_interval(days=>$18::int)) RETURNING id`,
      [lawyerId[lawyer], clientId[client], rit, title, matter, court, priority, status, days, label, NOTES[i % NOTES.length],
        stage < 0 ? "NOT_REPORTED" : STAGES[stage], last[0], last[1], lastDays, 1 + nEvents, ago, stage < 0 ? ago : lastDays, stage >= 0],
    )).rows[0].id;
    stats.cases++;
    for (let e = 0; e < nEvents; e++) {
      const s = stage - (nEvents - 1 - e);
      const [summary, next] = PROGRESS[matter][STAGES[s]];
      await q(
        `INSERT INTO case_progress_events(case_id,author_id,case_version,stage,summary,next_action,created_at)
         VALUES($1,$2,$3,$4,$5,$6,now()-make_interval(days=>$7))`,
        [created, lawyerId[lawyer], 2 + e, STAGES[s], summary, next, lastDays + (nEvents - 1 - e) * 12],
      );
      stats.events++;
    }
    if (days !== null) {
      await q(
        `INSERT INTO case_deadlines(case_id,created_by,deadline_type,title,description,due_at,reminder_at,urgency,status,completed_at)
         VALUES($1,$2,'HEARING',$3,$4,(current_date+$5::int+time '09:30') AT TIME ZONE 'America/Santiago',
           (current_date+$5::int-1+time '09:00') AT TIME ZONE 'America/Santiago',$6,'PENDING',NULL)`,
        [created, lawyerId[lawyer], label, `${title} — ${court}.`, days, priority],
      );
      stats.deadlines++;
      if (days >= 0 && days <= 7) {
        await q(
          `INSERT INTO notifications(user_id,case_id,notification_type,title,body,created_at) VALUES($1,$2,'DEADLINE',$3,$4,now()-interval '3 hours')`,
          [lawyerId[lawyer], created, `Vence pronto: ${label}`, `${title}. Fecha en ${days} día(s).`],
        );
        stats.notifications++;
      }
    }
    if (i % 3 === 0 && status === "Activa") {
      await q(
        `INSERT INTO case_deadlines(case_id,created_by,deadline_type,title,description,due_at,urgency,status)
         VALUES($1,$2,'FILING','Presentar escrito de téngase presente','Adjuntar los documentos entregados por el cliente.',
           (current_date+$3::int+time '17:00') AT TIME ZONE 'America/Santiago','Media','PENDING')`,
        [created, lawyerId[lawyer], 2 + (i % 9)],
      );
      stats.deadlines++;
    }
    if (i % 4 === 1 && status === "Activa") {
      await q(
        `INSERT INTO case_deadlines(case_id,created_by,deadline_type,title,description,due_at,urgency,status,completed_at)
         VALUES($1,$2,'MEETING','Reunión con el cliente','Revisión de antecedentes y estrategia.',
           (current_date-$3::int+time '11:00') AT TIME ZONE 'America/Santiago','Baja','COMPLETED',(current_date-$3::int+time '12:00') AT TIME ZONE 'America/Santiago')`,
        [created, lawyerId[lawyer], 5 + (i % 10)],
      );
      stats.deadlines++;
    }
    if (stage >= 0) {
      const channel = ["IN_APP", "EMAIL", "WHATSAPP"][i % 3];
      const failed = i % 11 === 4;
      await q(
        `INSERT INTO case_communications(case_id,author_id,message,channel,delivery_status,delivery_error,category,read_at,created_at)
         VALUES($1,$2,$3,$4,$5,$6,'STATUS_UPDATE',$7,now()-make_interval(days=>$8))`,
        [created, lawyerId[lawyer], `Novedad en su causa: ${last[0]} Próximo paso: ${last[1]}`, channel,
          failed ? "FAILED" : "DELIVERED", failed ? "El destinatario rechazó el mensaje." : null,
          i % 2 ? new Date(Date.now() - 86400000) : null, lastDays],
      );
      stats.messages++;
      await q(
        `INSERT INTO notifications(user_id,case_id,notification_type,title,body,read_at,created_at)
         VALUES($1,$2,'CASE_UPDATE','Tu abogado actualizó tu causa',$3,$4,now()-make_interval(days=>$5))`,
        [clientId[client], created, last[0], i % 2 ? new Date() : null, lastDays],
      );
      stats.notifications++;
    }
    if (i % 5 === 2 && status === "Activa") {
      const st = ["PENDING", "IN_REVIEW", "PENDING", "CANCELLED"][(i / 5) % 4 | 0];
      await q(
        `INSERT INTO document_requests(case_id,requested_by,assigned_to,title,description,due_at,status)
         VALUES($1,$2,$3,$4,$5,now()+make_interval(days=>$6),$7)`,
        [created, lawyerId[lawyer], clientId[client], ["Copia de cédula de identidad", "Certificado de cotizaciones previsionales", "Contrato y anexos firmados", "Liquidaciones de sueldo de los últimos 6 meses"][i % 4],
          "Necesario para preparar la presentación ante el tribunal.", 5 + (i % 8), st],
      );
      stats.requests++;
    }
  }
  await q("COMMIT");
  console.log(`Datos de demostración cargados: ${lawyers.length} abogados, ${clients.length} clientes,`, stats);
} catch (error) {
  await q("ROLLBACK");
  throw error;
} finally {
  await db.end();
}
