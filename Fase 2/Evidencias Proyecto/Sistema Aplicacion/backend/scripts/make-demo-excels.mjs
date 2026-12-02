// Genera los Excel de demostración en codigo-fuente/excel-demo/.
// Uso: node scripts/make-demo-excels.mjs
import ExcelJS from "exceljs";
import { mkdir } from "node:fs/promises";

const out = new URL("../../excel-demo/", import.meta.url);
await mkdir(out, { recursive: true });
const HEAD = ["Correo cliente*", "Nombre cliente", "Teléfono cliente", "Carátula*", "RIT", "Materia*", "Tribunal*", "Prioridad*", "Próxima fecha", "Descripción fecha", "Notas internas"];
const day = (n) => { const d = new Date(); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

async function save(name, sheetName, header, rows, widths) {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet(sheetName);
  ws.addRow(header).font = { bold: true };
  rows.forEach((r) => ws.addRow(r));
  ws.columns.forEach((c, i) => (c.width = widths?.[i] ?? 22));
  await wb.xlsx.writeFile(new URL(name, out).pathname);
}

// 1. POSITIVO: todas las filas válidas. Mezcla cliente existente, cliente de otra cartera (se asocia) y clientes nuevos (se crean).
// Se importa con la cuenta abogado@example.test.
await save("1-importar-causas-POSITIVO.xlsx", "Causas", HEAD, [
  ["javiera.morales@example.test", "", "", "Morales con Isapre Vida Plena S.A.", "C-9101-2026", "Civil", "3° Juzgado Civil de Santiago", "Alta", day(12), "Audiencia de conciliación", "Cliente existente de la cartera."],
  ["roberto.salinas@example.test", "", "", "Salinas — Cobro de horas extraordinarias", "O-9102-2026", "Laboral", "1° Juzgado de Letras del Trabajo de Santiago", "Media", day(20), "Audiencia preparatoria", "Cliente existente de la cartera."],
  ["pablo.herrera@example.test", "", "", "Herrera — Cuidado personal compartido", "C-9103-2026", "Familia", "Juzgado de Familia de Puente Alto", "Media", day(25), "Audiencia preparatoria", "Cliente de otra cartera: se asocia."],
  ["ximena.araya@example.test", "Ximena Araya Bustos", "+56 9 7788 1020", "Araya con Constructora Los Pinos Ltda.", "C-9104-2026", "Civil", "12° Juzgado Civil de Santiago", "Alta", day(9), "Audiencia de prueba", "Cliente nueva: se crea la cuenta."],
  ["ricardo.mella@example.test", "Ricardo Mella Ortega", "+56 9 6612 4455", "Mella — Despido injustificado", "O-9105-2026", "Laboral", "2° Juzgado de Letras del Trabajo de Santiago", "Alta", day(7), "Audiencia de juicio", "Cliente nuevo: se crea la cuenta."],
  ["ricardo.mella@example.test", "", "", "Mella — Cobro de finiquito", "O-9106-2026", "Laboral", "2° Juzgado de Letras del Trabajo de Santiago", "Baja", day(40), "Audiencia preparatoria", "Mismo cliente nuevo: no se duplica la cuenta."],
  ["sofia.lara@example.test", "Sofía Lara Contreras", "+56 9 5544 3021", "Lara / Gómez — Régimen comunicacional", "C-9107-2026", "Familia", "2° Juzgado de Familia de Santiago", "Media", "30-01-2027", "Audiencia preparatoria", "Fecha en formato DD-MM-AAAA."],
  ["bruno.salazar@example.test", "Bruno Salazar Tello", "", "Salazar — Querella por estafa", "P-9108-2026", "Penal", "Juzgado de Garantía de Santiago", "Alta", day(15), "Audiencia de formalización", "Sin teléfono: es opcional."],
  ["valeria.munoz@example.test", "Valeria Muñoz Pérez", "+56 9 4433 2109", "Muñoz — Posesión efectiva", "V-9109-2026", "Civil", "1° Juzgado Civil de Valparaíso", "Baja", "", "", "Sin fecha: es opcional."],
  ["diego.reyes@example.test", "Diego Reyes Alvarado", "+56 9 3322 1098", "Reyes con Banco Santander Chile", "", "Civil", "Juzgado Civil de Puente Alto", "Media", day(33), "Audiencia de contestación", "Sin RIT: es opcional."],
], [30, 24, 18, 44, 14, 10, 44, 10, 14, 28, 44]);

// 2. NEGATIVO: ninguna fila debe importarse. Cada fila falla por un motivo distinto (la columna "Notas internas" explica cuál).
await save("2-importar-causas-NEGATIVO.xlsx", "Causas", HEAD, [
  ["correo-sin-arroba", "Cliente Uno", "", "Causa con correo inválido", "C-9201-2026", "Civil", "3° Juzgado Civil de Santiago", "Alta", day(10), "Audiencia", "ERROR: el correo no tiene formato válido."],
  ["nuevo.sin.nombre@example.test", "", "", "Cliente nuevo sin nombre", "C-9202-2026", "Civil", "3° Juzgado Civil de Santiago", "Media", day(10), "Audiencia", "ERROR: cliente nuevo sin nombre."],
  ["nuevo.dos@example.test", "Cliente Dos", "", "Materia inexistente", "C-9203-2026", "Tributario", "3° Juzgado Civil de Santiago", "Media", day(10), "Audiencia", "ERROR: la materia no es Familia, Laboral, Civil ni Penal."],
  ["nuevo.tres@example.test", "Cliente Tres", "", "Prioridad inexistente", "C-9204-2026", "Civil", "3° Juzgado Civil de Santiago", "Urgentísima", day(10), "Audiencia", "ERROR: la prioridad no es Alta, Media ni Baja."],
  ["nuevo.cuatro@example.test", "Cliente Cuatro", "", "Fecha imposible", "C-9205-2026", "Civil", "3° Juzgado Civil de Santiago", "Alta", "31-02-2026", "Audiencia", "ERROR: el 31 de febrero no existe."],
  ["nuevo.cinco@example.test", "Cliente Cinco", "", "AB", "C-9206-2026", "Civil", "3° Juzgado Civil de Santiago", "Alta", day(10), "Audiencia", "ERROR: la carátula tiene menos de 3 caracteres."],
  ["nuevo.seis@example.test", "Cliente Seis", "", "Tribunal vacío", "C-9207-2026", "Civil", "", "Alta", day(10), "Audiencia", "ERROR: falta el tribunal."],
  ["coordinador@example.test", "Coordinador", "", "Correo de una cuenta que no es cliente", "C-9208-2026", "Civil", "3° Juzgado Civil de Santiago", "Alta", day(10), "Audiencia", "ERROR: el correo pertenece a un coordinador, no a un cliente."],
  ["javiera.morales@example.test", "", "", "Morales con Banco del Pacífico S.A.", "C-4521-2026", "Civil", "3° Juzgado Civil de Santiago", "Alta", day(10), "Audiencia", "DUPLICADO: ese RIT y tribunal ya existen en la cartera."],
], [30, 24, 18, 44, 14, 12, 44, 12, 14, 24, 56]);

// 3. Movimientos judiciales para la bandeja (Ingesta). Cada fila es un aviso; los RIT corresponden a causas del abogado demo.
const MOV = [
  ["Aviso 1", `RIT C-1740-2026. El 3° Juzgado Civil de Santiago cita a las partes a audiencia de conciliación para el ${day(10)} a las 10:30 horas.`],
  ["Aviso 2", `Causa C-1740-2026, 1° Juzgado de Familia de Santiago. Se fija audiencia de cumplimiento para el ${day(14)} a las 09:00 horas.`],
  ["Aviso 3", `RIT C-4521-2026: el tribunal resuelve tener por acompañados los documentos y cita a audiencia de prueba para el ${day(8)} a las 11:00 horas. 3° Juzgado Civil de Santiago.`],
  ["Aviso 4", `O-312-2026 — 1° Juzgado de Letras del Trabajo de Santiago. Se dicta sentencia definitiva acogiendo la demanda por despido injustificado con fecha ${day(-1)}.`],
  ["Aviso 5", `RIT C-905-2026. Notifica el Juzgado de Familia de Puente Alto la resolución que fija audiencia de juicio para el ${day(16)} a las 15:00 horas.`],
  ["Aviso 6", "Comunicado interno del estudio sin referencia a ninguna causa ni fecha (caso de baja confianza: el abogado debe revisarlo)."],
];
await save("3-movimientos-bandeja.xlsx", "Movimientos", ["Aviso", "Texto del movimiento"], MOV, [12, 120]);
console.log("Listo:", out.pathname);
