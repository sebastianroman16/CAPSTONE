// Pruebas unitarias de la materia que Lexi detecta para recomendar un abogado. No requieren base de datos.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { detectMatter } from "../dist/assistant/assistant.service.js";

describe("Lexi: materia de la consulta", () => {
  it("feliz: reconoce cada materia por situaciones de la vida real", () => {
    assert.equal(detectMatter("Me chocaron y no tengo seguro, ¿cómo debo demandar?"), "Civil");
    assert.equal(detectMatter("Me despidieron sin finiquito"), "Laboral");
    assert.equal(detectMatter("¿Cuánto demora una demanda de pensión de alimentos?"), "Familia");
    assert.equal(detectMatter("Me robaron el celular, ¿dónde denuncio?"), "Penal");
  });
  it("triste: sin señal jurídica clara no recomienda a nadie", () => {
    assert.equal(detectMatter("Dame una receta de empanadas"), null);
    assert.equal(detectMatter("¿Qué es una audiencia preparatoria?"), null);
  });
  it("borde: prioriza la materia más específica, tolera tildes y mayúsculas", () => {
    // "seguro" y "demanda" sugieren Civil, pero un robo es Penal.
    assert.equal(detectMatter("Me ROBARON el auto y no tenía seguro"), "Penal");
    assert.equal(detectMatter("¿Me corresponde INDEMNIZACIÓN por despido?"), "Laboral");
    assert.equal(detectMatter("Divorcio y compensación económica"), "Familia");
  });
});
