// POMS: Perfil de Estados de Ánimo – 30 ítems


import { defineInstrument } from '/runtime/v1/@opendatacapture/runtime-core';
import { z } from '/runtime/v1/zod@3.x/v4';

const OBLIGATORIO = 'Campo obligatorio / Required field';

const yaTieneError = (ctx: z.RefinementCtx, campo: string) =>
  ctx.issues.some((error) => error.path?.[0] === campo);

const ITEMS = Array.from({ length: 30 }, (_, i) => `Item_${i + 1}`);

const OPCIONES = {
  en: { 0: 'Nada', 1: 'Poco', 2: 'Moderado', 3: 'Mucho', 4: 'Muchísimo' },
  fr: { 0: 'Not at all', 1: 'A little', 2: 'Moderately', 3: 'Quite a bit', 4: 'Extremely' }
};

// Con esta función armo cada ítem para no repetir el mismo
const itemPOMS = (label: { en: string; fr: string }) => ({
  kind: 'number' as const,
  variant: 'radio' as const,
  label,
  options: OPCIONES
});

const SUBESCALAS = {
  Colera: [1, 2, 3, 4, 5],
  Fatiga: [6, 7, 8, 9, 10],
  Vigor: [11, 12, 13, 14, 15],
  Amistad: [16, 17, 18, 19, 20],
  Tension: [21, 22, 23, 24, 25],
  Estado_Deprimido: [26, 27, 28, 29, 30]
} as const;

type Subescala = keyof typeof SUBESCALAS;
type Puntajes = { [K in Subescala | 'Global']: number };

// Calcula todos los puntajes. Si falta algún ítem, no calculo nada para no dar puntajes incompletos.
const calcularPuntajes = (data: { [key: string]: unknown }): Puntajes | undefined => {
  const valores = ITEMS.map((item) => data[item]);
  if (valores.some((valor) => typeof valor !== 'number')) return undefined;
  const suma = (numeros: readonly number[]) =>
    numeros.reduce((total, numero) => total + (valores[numero - 1] as number), 0);
  const p = Object.fromEntries(
    (Object.keys(SUBESCALAS) as Subescala[]).map((nombre) => [nombre, suma(SUBESCALAS[nombre])])
  ) as { [K in Subescala]: number };
  // El Global suma las subescalas negativas y resta las positivas (Vigor y Amistad), como en el HTML original
  const Global = p.Colera + p.Fatiga + p.Tension + p.Estado_Deprimido - p.Vigor - p.Amistad;
  return { ...p, Global };
};

// Limpia la etapa: quita espacios y la pasa a mayúsculas ("t 1" queda "T1").
// Lo hago al exportar (en measures) y no en la validación, porque ODC no puede armar
// la plantilla de importación si la validación transforma los datos.
const limpiarEtapa = (etapa: string | undefined) => etapa?.replace(/\s+/g, '').toUpperCase() || undefined;

// Estos campos nunca se muestran en el formulario: al capturar en ODC se calculan solos.
// Los dejé declarados porque los CSV que ya tiene el laboratorio (del HTML original) traen
// estas columnas, y ODC solo acepta al importar las columnas que el instrumento declara.
const campoOculto = { kind: 'dynamic' as const, deps: ['Sesion'] as const, render: () => null };

const RESPUESTA_0_4 = z.number().int().gte(0).lte(4);
const PUNTAJE_SUBESCALA = z.number().int().gte(0).lte(20).optional();

export default defineInstrument({
  kind: 'FORM',
  language: ['en', 'fr'],
  tags: {
    en: ['Estado de ánimo', 'POMS', 'Autoreporte'],
    fr: ['Mood', 'POMS', 'Self-report']
  },
  internal: {
    name: 'POMS_30',
    edition: 1
  },
  details: {
    title: {
      en: 'Perfil de Estados de Ánimo (POMS) – 30 ítems',
      fr: 'Profile of Mood States (POMS) – 30 items'
    },
    description: {
      en: 'Evalúa el estado de ánimo del participante con 30 adjetivos agrupados en seis subescalas: cólera, fatiga, vigor, amistad, tensión y estado deprimido. Cada adjetivo se califica de 0 (nada) a 4 (muchísimo). Da el puntaje de cada subescala (0 a 20) y un puntaje Global de alteración del ánimo (de −40 a 80), que suma las subescalas negativas y resta vigor y amistad. Es útil cuando quieres conocer el estado de ánimo del participante de forma completa.',
      fr: "Assesses the participant's mood with 30 adjectives grouped into six subscales: anger, fatigue, vigor, friendliness, tension and depression. Each adjective is rated from 0 (not at all) to 4 (extremely). It gives the score for each subscale (0 to 20) and a Global mood disturbance score (from −40 to 80), which adds the negative subscales and subtracts vigor and friendliness. Useful when you want a complete picture of the participant's mood."
    },
    authors: ['Douglas M. McNair', 'Maurice Lorr', 'Leo F. Droppleman'],
    license: 'UNLICENSED'
  },
  clientDetails: {
    title: {
      en: 'Perfil de Estados de Ánimo (POMS)',
      fr: 'Profile of Mood States (POMS)'
    },
    estimatedDuration: 5,
    instructions: {
      en: [
        'A continuación encontrarás 30 palabras que describen estados de ánimo. No hay respuestas correctas ni incorrectas; contesta con sinceridad.'
      ],
      fr: [
        'You will find 30 words that describe moods. There are no right or wrong answers; please answer honestly.'
      ]
    }
  },
  content: [
    // Primer bloque: lo llena el aplicador antes de pasarle el instrumento al participante
    {
      title: { en: 'Datos de la sesión', fr: 'Session details' },
      fields: {
        // La etapa es opcional porque no todas las investigaciones la usan.
        // Es texto libre para que cada proyecto pueda usar sus propios códigos.
        Etapa: {
          kind: 'string',
          variant: 'input',
          label: { en: 'Etapa del protocolo (opcional)', fr: 'Protocol stage (optional)' },
          description: {
            en: 'Usa el código de la etapa del protocolo. En el laboratorio: T0 Selección, T1 Pre-test, T2 Tratamiento, T3 Post-test.',
            fr: 'Use the code of the protocol stage. In the lab: T0 Screening, T1 Pre-test, T2 Treatment, T3 Post-test.'
          }
        },
        Sesion: {
          kind: 'number',
          variant: 'input',
          label: { en: 'Número de sesión', fr: 'Session number' }
        },
        Aplicador: {
          kind: 'string',
          variant: 'input',
          label: { en: 'Nombre del aplicador', fr: "Administrator's name" }
        }
      }
    },
    // Segundo bloque: lo contesta el participante. No pongo los nombres de las subescalas
    // para que el participante no los vea mientras contesta.
    {
      title: { en: 'Estado de ánimo', fr: 'Mood' },
      description: {
        en: 'Califica en una escala de "Nada" a "Muchísimo" el nivel en que te identifiques con cada uno de los 30 atributos emocionales.',
        fr: 'Rate, on a scale from "Not at all" to "Extremely", how much you identify with each of the 30 emotional attributes.'
      },
      fields: {
        Item_1: itemPOMS({ en: '1. Enfadado(a)', fr: '1. Angry' }),
        Item_2: itemPOMS({ en: '2. Malhumorado(a)', fr: '2. Grouchy' }),
        Item_3: itemPOMS({ en: '3. Irritable', fr: '3. Irritable' }),
        Item_4: itemPOMS({ en: '4. Molesto(a)', fr: '4. Annoyed' }),
        Item_5: itemPOMS({ en: '5. Resentido(a)', fr: '5. Resentful' }),
        Item_6: itemPOMS({ en: '6. Agotado(a)', fr: '6. Worn out' }),
        Item_7: itemPOMS({ en: '7. Fatigado(a)', fr: '7. Fatigued' }),
        Item_8: itemPOMS({ en: '8. Cansado(a)', fr: '8. Tired' }),
        Item_9: itemPOMS({ en: '9. Débil', fr: '9. Weak' }),
        Item_10: itemPOMS({ en: '10. Exhausto(a)', fr: '10. Exhausted' }),
        Item_11: itemPOMS({ en: '11. Lleno(a) de energía', fr: '11. Full of pep' }),
        Item_12: itemPOMS({ en: '12. Enérgico(a)', fr: '12. Energetic' }),
        Item_13: itemPOMS({ en: '13. Activo(a)', fr: '13. Active' }),
        Item_14: itemPOMS({ en: '14. Animado(a)', fr: '14. Lively' }),
        Item_15: itemPOMS({ en: '15. Vigoroso(a)', fr: '15. Vigorous' }),
        Item_16: itemPOMS({ en: '16. Amable', fr: '16. Kind' }),
        Item_17: itemPOMS({ en: '17. Comprensivo(a)', fr: '17. Sympathetic' }),
        Item_18: itemPOMS({ en: '18. Servicial', fr: '18. Helpful' }),
        Item_19: itemPOMS({ en: '19. Amistoso(a)', fr: '19. Friendly' }),
        Item_20: itemPOMS({ en: '20. Considerado(a) con los demás', fr: '20. Considerate of others' }),
        Item_21: itemPOMS({ en: '21. Con los nervios de punta', fr: '21. On edge' }),
        Item_22: itemPOMS({ en: '22. Nervioso(a)', fr: '22. Nervous' }),
        Item_23: itemPOMS({ en: '23. Tenso(a)', fr: '23. Tense' }),
        Item_24: itemPOMS({ en: '24. Agitado(a)', fr: '24. Agitated' }),
        Item_25: itemPOMS({ en: '25. Inquieto(a)', fr: '25. Restless' }),
        Item_26: itemPOMS({ en: '26. Infeliz', fr: '26. Unhappy' }),
        Item_27: itemPOMS({ en: '27. Triste', fr: '27. Sad' }),
        Item_28: itemPOMS({ en: '28. Desesperanzado(a)', fr: '28. Hopeless' }),
        Item_29: itemPOMS({ en: '29. Solo(a)', fr: '29. Lonely' }),
        Item_30: itemPOMS({ en: '30. Melancólico(a)', fr: '30. Blue' }),
        Colera: campoOculto,
        Fatiga: campoOculto,
        Vigor: campoOculto,
        Amistad: campoOculto,
        Tension: campoOculto,
        Estado_Deprimido: campoOculto,
        Global: campoOculto
      }
    }
  ],
  // Estas son las columnas que salen al exportar. Las dejé en el mismo orden en que aparecen
  // en el formulario y sin acentos, para que el CSV sea fácil de leer y de cruzar con otros datos.
  measures: {
    Etapa: {
      kind: 'computed',
      label: { en: 'Etapa del protocolo', fr: 'Protocol stage' },
      value: (data) => limpiarEtapa(data.Etapa)
    },
    Sesion: {
      kind: 'const',
      ref: 'Sesion',
      label: { en: 'Número de sesión', fr: 'Session number' }
    },
    Aplicador: {
      kind: 'const',
      ref: 'Aplicador',
      label: { en: 'Aplicador', fr: 'Administrator' }
    },
    Item_1: { kind: 'const', ref: 'Item_1', label: { en: '1. Enfadado(a) (0–4)', fr: '1. Angry (0–4)' } },
    Item_2: { kind: 'const', ref: 'Item_2', label: { en: '2. Malhumorado(a) (0–4)', fr: '2. Grouchy (0–4)' } },
    Item_3: { kind: 'const', ref: 'Item_3', label: { en: '3. Irritable (0–4)', fr: '3. Irritable (0–4)' } },
    Item_4: { kind: 'const', ref: 'Item_4', label: { en: '4. Molesto(a) (0–4)', fr: '4. Annoyed (0–4)' } },
    Item_5: { kind: 'const', ref: 'Item_5', label: { en: '5. Resentido(a) (0–4)', fr: '5. Resentful (0–4)' } },
    Item_6: { kind: 'const', ref: 'Item_6', label: { en: '6. Agotado(a) (0–4)', fr: '6. Worn out (0–4)' } },
    Item_7: { kind: 'const', ref: 'Item_7', label: { en: '7. Fatigado(a) (0–4)', fr: '7. Fatigued (0–4)' } },
    Item_8: { kind: 'const', ref: 'Item_8', label: { en: '8. Cansado(a) (0–4)', fr: '8. Tired (0–4)' } },
    Item_9: { kind: 'const', ref: 'Item_9', label: { en: '9. Débil (0–4)', fr: '9. Weak (0–4)' } },
    Item_10: { kind: 'const', ref: 'Item_10', label: { en: '10. Exhausto(a) (0–4)', fr: '10. Exhausted (0–4)' } },
    Item_11: { kind: 'const', ref: 'Item_11', label: { en: '11. Lleno(a) de energía (0–4)', fr: '11. Full of pep (0–4)' } },
    Item_12: { kind: 'const', ref: 'Item_12', label: { en: '12. Enérgico(a) (0–4)', fr: '12. Energetic (0–4)' } },
    Item_13: { kind: 'const', ref: 'Item_13', label: { en: '13. Activo(a) (0–4)', fr: '13. Active (0–4)' } },
    Item_14: { kind: 'const', ref: 'Item_14', label: { en: '14. Animado(a) (0–4)', fr: '14. Lively (0–4)' } },
    Item_15: { kind: 'const', ref: 'Item_15', label: { en: '15. Vigoroso(a) (0–4)', fr: '15. Vigorous (0–4)' } },
    Item_16: { kind: 'const', ref: 'Item_16', label: { en: '16. Amable (0–4)', fr: '16. Kind (0–4)' } },
    Item_17: { kind: 'const', ref: 'Item_17', label: { en: '17. Comprensivo(a) (0–4)', fr: '17. Sympathetic (0–4)' } },
    Item_18: { kind: 'const', ref: 'Item_18', label: { en: '18. Servicial (0–4)', fr: '18. Helpful (0–4)' } },
    Item_19: { kind: 'const', ref: 'Item_19', label: { en: '19. Amistoso(a) (0–4)', fr: '19. Friendly (0–4)' } },
    Item_20: { kind: 'const', ref: 'Item_20', label: { en: '20. Considerado(a) con los demás (0–4)', fr: '20. Considerate of others (0–4)' } },
    Item_21: { kind: 'const', ref: 'Item_21', label: { en: '21. Con los nervios de punta (0–4)', fr: '21. On edge (0–4)' } },
    Item_22: { kind: 'const', ref: 'Item_22', label: { en: '22. Nervioso(a) (0–4)', fr: '22. Nervous (0–4)' } },
    Item_23: { kind: 'const', ref: 'Item_23', label: { en: '23. Tenso(a) (0–4)', fr: '23. Tense (0–4)' } },
    Item_24: { kind: 'const', ref: 'Item_24', label: { en: '24. Agitado(a) (0–4)', fr: '24. Agitated (0–4)' } },
    Item_25: { kind: 'const', ref: 'Item_25', label: { en: '25. Inquieto(a) (0–4)', fr: '25. Restless (0–4)' } },
    Item_26: { kind: 'const', ref: 'Item_26', label: { en: '26. Infeliz (0–4)', fr: '26. Unhappy (0–4)' } },
    Item_27: { kind: 'const', ref: 'Item_27', label: { en: '27. Triste (0–4)', fr: '27. Sad (0–4)' } },
    Item_28: { kind: 'const', ref: 'Item_28', label: { en: '28. Desesperanzado(a) (0–4)', fr: '28. Hopeless (0–4)' } },
    Item_29: { kind: 'const', ref: 'Item_29', label: { en: '29. Solo(a) (0–4)', fr: '29. Lonely (0–4)' } },
    Item_30: { kind: 'const', ref: 'Item_30', label: { en: '30. Melancólico(a) (0–4)', fr: '30. Blue (0–4)' } },
    // Los puntajes siempre los calculo a partir de los ítems. En los datos importados
    // la validación ya revisó que los valores que traían coincidan, así que el resultado es el mismo.
    Colera: {
      kind: 'computed',
      label: { en: 'Cólera (0–20)', fr: 'Anger (0–20)' },
      value: (data) => calcularPuntajes(data)?.Colera
    },
    Fatiga: {
      kind: 'computed',
      label: { en: 'Fatiga (0–20)', fr: 'Fatigue (0–20)' },
      value: (data) => calcularPuntajes(data)?.Fatiga
    },
    Vigor: {
      kind: 'computed',
      label: { en: 'Vigor (0–20)', fr: 'Vigor (0–20)' },
      value: (data) => calcularPuntajes(data)?.Vigor
    },
    Amistad: {
      kind: 'computed',
      label: { en: 'Amistad (0–20)', fr: 'Friendliness (0–20)' },
      value: (data) => calcularPuntajes(data)?.Amistad
    },
    Tension: {
      kind: 'computed',
      label: { en: 'Tensión (0–20)', fr: 'Tension (0–20)' },
      value: (data) => calcularPuntajes(data)?.Tension
    },
    Estado_Deprimido: {
      kind: 'computed',
      label: { en: 'Estado deprimido (0–20)', fr: 'Depression (0–20)' },
      value: (data) => calcularPuntajes(data)?.Estado_Deprimido
    },
    Global: {
      kind: 'computed',
      label: {
        en: 'Global: alteración del ánimo (−40 a 80)',
        fr: 'Global: total mood disturbance (−40 to 80)'
      },
      value: (data) => calcularPuntajes(data)?.Global
    }
  },
  // Reglas que debe cumplir cada respuesta para que ODC la acepte
  validationSchema: z
    .object({
      Etapa: z.string().optional(),
      Sesion: z.number().int().gte(1),
      Aplicador: z.string().trim().min(1),
      Item_1: RESPUESTA_0_4.optional(),
      Item_2: RESPUESTA_0_4.optional(),
      Item_3: RESPUESTA_0_4.optional(),
      Item_4: RESPUESTA_0_4.optional(),
      Item_5: RESPUESTA_0_4.optional(),
      Item_6: RESPUESTA_0_4.optional(),
      Item_7: RESPUESTA_0_4.optional(),
      Item_8: RESPUESTA_0_4.optional(),
      Item_9: RESPUESTA_0_4.optional(),
      Item_10: RESPUESTA_0_4.optional(),
      Item_11: RESPUESTA_0_4.optional(),
      Item_12: RESPUESTA_0_4.optional(),
      Item_13: RESPUESTA_0_4.optional(),
      Item_14: RESPUESTA_0_4.optional(),
      Item_15: RESPUESTA_0_4.optional(),
      Item_16: RESPUESTA_0_4.optional(),
      Item_17: RESPUESTA_0_4.optional(),
      Item_18: RESPUESTA_0_4.optional(),
      Item_19: RESPUESTA_0_4.optional(),
      Item_20: RESPUESTA_0_4.optional(),
      Item_21: RESPUESTA_0_4.optional(),
      Item_22: RESPUESTA_0_4.optional(),
      Item_23: RESPUESTA_0_4.optional(),
      Item_24: RESPUESTA_0_4.optional(),
      Item_25: RESPUESTA_0_4.optional(),
      Item_26: RESPUESTA_0_4.optional(),
      Item_27: RESPUESTA_0_4.optional(),
      Item_28: RESPUESTA_0_4.optional(),
      Item_29: RESPUESTA_0_4.optional(),
      Item_30: RESPUESTA_0_4.optional(),
      Colera: PUNTAJE_SUBESCALA,
      Fatiga: PUNTAJE_SUBESCALA,
      Vigor: PUNTAJE_SUBESCALA,
      Amistad: PUNTAJE_SUBESCALA,
      Tension: PUNTAJE_SUBESCALA,
      Estado_Deprimido: PUNTAJE_SUBESCALA,
      Global: z.number().int().gte(-40).lte(80).optional()
    })
    .superRefine((data, ctx) => {
      // Aquí reviso que los 30 ítems tengan respuesta
      for (const item of ITEMS) {
        if (data[item as keyof typeof data] === undefined && !yaTieneError(ctx, item)) {
          ctx.addIssue({ code: 'custom', path: [item], message: OBLIGATORIO });
        }
      }
      // Si vienen los puntajes (datos importados), reviso que coincidan con los ítems.
      // Así detecto filas donde se capturó mal alguna suma.
      const puntajes = calcularPuntajes(data);
      if (!puntajes) return;
      for (const nombre of Object.keys(puntajes) as (keyof Puntajes)[]) {
        const importado = data[nombre];
        if (importado !== undefined && importado !== puntajes[nombre] && !yaTieneError(ctx, nombre)) {
          ctx.addIssue({
            code: 'custom',
            path: [nombre],
            message: `No coincide con los ítems (${puntajes[nombre]}) / Does not match the items (${puntajes[nombre]})`
          });
        }
      }
    })
});