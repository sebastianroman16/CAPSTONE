-- Lexi responde consultas jurídicas con un modelo. La entrada legal_advice interceptaba casos concretos
-- ("¿debo demandar por mi accidente?") por palabras sueltas como "demandar" o "legal".
UPDATE assistant_knowledge
SET keywords = ARRAY['asesoria','consejo','virtual','reemplazas'],
    answer = 'Puedo darte orientación general sobre procedimientos, plazos y documentos en Chile, y consultar los datos de tus causas en LEX-CORPUS. Es una guía informativa: no reemplaza a tu abogado, que es quien decide la estrategia de tu causa.'
WHERE intent = 'legal_advice';
