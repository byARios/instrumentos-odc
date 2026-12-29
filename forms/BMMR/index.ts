// B-MMR: Escala Breve de Música en la Regulación del Estado de Ánimo

import { defineInstrument } from '/runtime/v1/@opendatacapture/runtime-core';
import { z } from '/runtime/v1/zod@3.x/v4';

const OBLIGATORIO = 'Campo obligatorio / Required field';

const yaTieneError = (ctx: z.RefinementCtx, campo: string) =>
  ctx.issues.some((error) => error.path?.[0] === campo);

// Nombres de columna de los 21 ítems
const ITEMS = Array.from({ length: 21 }, (_, i) => `Item_${i + 1}`);

const OPCIONES = {
  en: {
    1: 'Completamente en desacuerdo',
    2: 'En desacuerdo',
    3: 'Ni de acuerdo ni en desacuerdo',
    4: 'De acuerdo',
    5: 'Completamente de acuerdo'
  },
  fr: {
    1: 'Strongly disagree',
    2: 'Disagree',
    3: 'Neither agree nor disagree',
    4: 'Agree',
    5: 'Strongly agree'
  }
};

// Con esta función armo cada ítem para no repetir el mismo código
const itemBMMR = (label: { en: string; fr: string }) => ({
  kind: 'number' as const,
  variant: 'radio' as const,
  label,
  options: OPCIONES
});

// Qué ítems forman cada estrategia.
const ESTRATEGIAS = {
  ENT: [1, 2, 3], // Entretenimiento
  REV: [4, 5, 6], // Revitalización
  SS: [7, 8, 9], // Sensaciones intensas
  DIV: [10, 11, 12], // Distracción
  DIS: [13, 14, 15], // Descarga
  MW: [16, 17, 18], // Trabajo mental
  SOL: [19, 20, 21] // Consuelo
} as const;

type Estrategia = keyof typeof ESTRATEGIAS;
type Puntajes = { [K in Estrategia | 'BMMR']: number };

// Calcula todos los puntajes
const calcularPuntajes = (data: { [key: string]: unknown }): Puntajes | undefined => {
  const valores = ITEMS.map((item) => data[item]);
  if (valores.some((valor) => typeof valor !== 'number')) return undefined;
  const suma = (numeros: readonly number[]) =>
    numeros.reduce((total, numero) => total + (valores[numero - 1] as number), 0);
  const puntajes = Object.fromEntries(
    (Object.keys(ESTRATEGIAS) as Estrategia[]).map((nombre) => [nombre, suma(ESTRATEGIAS[nombre])])
  ) as { [K in Estrategia]: number };
  // El total es la suma de las siete estrategias
  const BMMR = Object.values(puntajes).reduce((total, valor) => total + valor, 0);
  return { ...puntajes, BMMR };
};

// Limpia la etapa: quita espacios y la pasa a mayúsculas ("t 1" queda "T1").
// Lo hago al exportar (en measures) y no en la validación, porque ODC no puede armar
// la plantilla de importación si la validación transforma los datos.
const limpiarEtapa = (etapa: string | undefined) => etapa?.replace(/\s+/g, '').toUpperCase() || undefined;

// Estos campos nunca se muestran en el formulario: al capturar en ODC se calculan solos.
const campoOculto = { kind: 'dynamic' as const, deps: ['Sesion'] as const, render: () => null };

const RESPUESTA_1_5 = z.number().int().gte(1).lte(5);
const PUNTAJE_ESTRATEGIA = z.number().int().gte(3).lte(15).optional();

export default defineInstrument({
  kind: 'FORM',
  language: ['en', 'fr'],
  tags: {
    en: ['Música', 'Regulación emocional', 'Estado de ánimo', 'B-MMR', 'Autoreporte'],
    fr: ['Music', 'Emotion regulation', 'Mood', 'B-MMR', 'Self-report']
  },
  internal: {
    name: 'B_MMR',
    edition: 1
  },
  details: {
    title: {
      en: 'Escala Breve de Música en la Regulación del Estado de Ánimo (B-MMR)',
      fr: 'Brief Music in Mood Regulation Scale (B-MMR)'
    },
    description: {
      en: 'Evalúa qué tanto usa el participante la música para regular su estado de ánimo, con siete estrategias: entretenimiento, revitalización, sensaciones intensas, distracción, descarga emocional, trabajo mental y consuelo. Cada afirmación se califica de 1 (completamente en desacuerdo) a 5 (completamente de acuerdo). Da el puntaje de cada estrategia y un total. Es útil cuando quieres conocer cómo usa el participante la música para manejar sus emociones.',
      fr: 'Assesses how much the participant uses music to regulate their mood, with seven strategies: entertainment, revival, strong sensation, diversion, discharge, mental work and solace. Each statement is rated from 1 (strongly disagree) to 5 (strongly agree). It gives the score for each strategy and a total. Useful when you want to know how the participant uses music to manage their emotions.'
    },
    authors: ['Suvi Saarikallio'],
    license: 'UNLICENSED'
  },
  clientDetails: {
    title: {
      en: 'Escala Breve de Música en la Regulación del Estado de Ánimo (B-MMR)',
      fr: 'Brief Music in Mood Regulation Scale (B-MMR)'
    },
    estimatedDuration: 5,
    instructions: {
      en: [
        'A continuación encontrarás una serie de afirmaciones sobre cómo usas la música. No hay respuestas correctas ni incorrectas; contesta con sinceridad.'
      ],
      fr: [
        'You will find a series of statements about how you use music. There are no right or wrong answers; please answer honestly.'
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
            en: 'Usa el código de la etapa del protocolo.',
            fr: 'Use the code of the protocol stage.'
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
    // Segundo bloque: lo contesta el participante. No pongo los nombres de las estrategias
    // para que el participante no los vea mientras contesta.
    {
      title: { en: 'La música y tu estado de ánimo', fr: 'Music and your mood' },
      description: {
        en: 'Este cuestionario contiene afirmaciones sobre el uso de la música para regular el estado de ánimo. Por favor, indica en qué grado estás de acuerdo o en desacuerdo con cada una. Responde a todos los ítems, seleccionando solo una opción por afirmación.',
        fr: 'This questionnaire contains statements about using music to regulate mood. Please indicate how much you agree or disagree with each one. Answer all items, selecting only one option per statement.'
      },
      fields: {
        Item_1: itemBMMR({ en: '1. Suelo poner música de fondo para hacer el ambiente más agradable.', fr: '1. I often put music on in the background to make the atmosphere more pleasant.' }),
        Item_2: itemBMMR({ en: '2. Cuando estoy ocupado(a) en casa y no hay nadie más, me gusta tener música de fondo.', fr: '2. When I\'m busy at home and nobody else is around, I like to have music in the background.' }),
        Item_3: itemBMMR({ en: '3. Escucho música para hacer la limpieza u otras tareas domésticas más agradables.', fr: '3. I listen to music to make cleaning or other household chores more pleasant.' }),
        Item_4: itemBMMR({ en: '4. Escucho música para animarme después de un día difícil.', fr: '4. I listen to music to cheer myself up after a hard day.' }),
        Item_5: itemBMMR({ en: '5. Cuando estoy agotado(a), escucho música para reanimarme.', fr: '5. When I\'m exhausted, I listen to music to perk myself up.' }),
        Item_6: itemBMMR({ en: '6. Cuando estoy cansado(a), descanso escuchando música.', fr: '6. When I\'m tired, I rest by listening to music.' }),
        Item_7: itemBMMR({ en: '7. La música me ha ofrecido experiencias magníficas.', fr: '7. Music has given me wonderful experiences.' }),
        Item_8: itemBMMR({ en: '8. Quiero sentir que la música recorra todo mi cuerpo.', fr: '8. I want to feel the music running through my whole body.' }),
        Item_9: itemBMMR({ en: '9. Me siento fantástico(a) dejándome llevar por la música.', fr: '9. I feel fantastic letting myself be carried away by music.' }),
        Item_10: itemBMMR({ en: '10. Para mí, la música es una forma de olvidar mis preocupaciones.', fr: '10. For me, music is a way to forget my worries.' }),
        Item_11: itemBMMR({ en: '11. Cuando los pensamientos estresantes me dan vueltas en la cabeza, escucho música para distraerme.', fr: '11. When stressful thoughts keep going around in my head, I listen to music to distract myself.' }),
        Item_12: itemBMMR({ en: '12. Cuando me siento mal, trato de mejorar mi ánimo haciendo alguna actividad relacionada con la música.', fr: '12. When I feel bad, I try to improve my mood by doing some music-related activity.' }),
        Item_13: itemBMMR({ en: '13. Cuando estoy muy enojado(a), me dan ganas de escuchar música ruidosa o pesada.', fr: '13. When I\'m very angry, I feel like listening to loud or heavy music.' }),
        Item_14: itemBMMR({ en: '14. Cuando todo se siente mal, me ayuda escuchar música que exprese mis malos sentimientos.', fr: '14. When everything feels bad, it helps me to listen to music that expresses my bad feelings.' }),
        Item_15: itemBMMR({ en: '15. Cuando estoy enojado(a) con alguien, escucho música que exprese mi enojo.', fr: '15. When I\'m angry with someone, I listen to music that expresses my anger.' }),
        Item_16: itemBMMR({ en: '16. La música me ayuda a entender diferentes sentimientos en mí.', fr: '16. Music helps me understand different feelings in myself.' }),
        Item_17: itemBMMR({ en: '17. La música me ha ayudado a procesar experiencias difíciles.', fr: '17. Music has helped me process difficult experiences.' }),
        Item_18: itemBMMR({ en: '18. Cuando algo me angustia, la música me ayuda a aclarar mis sentimientos.', fr: '18. When something distresses me, music helps me clarify my feelings.' }),
        Item_19: itemBMMR({ en: '19. Cuando todo se siente mal, la música me comprende y me consuela.', fr: '19. When everything feels bad, music understands and comforts me.' }),
        Item_20: itemBMMR({ en: '20. Cuando estoy triste, escuchar música me reconforta.', fr: '20. When I\'m sad, listening to music comforts me.' }),
        Item_21: itemBMMR({ en: '21. Escucho música para encontrar consuelo cuando las preocupaciones me abruman.', fr: '21. I listen to music to find comfort when worries overwhelm me.' }),
        ENT: campoOculto,
        REV: campoOculto,
        SS: campoOculto,
        DIV: campoOculto,
        DIS: campoOculto,
        MW: campoOculto,
        SOL: campoOculto,
        BMMR: campoOculto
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
    Item_1: { kind: 'const', ref: 'Item_1', label: { en: 'Ítem 1 (1–5)', fr: 'Item 1 (1–5)' } },
    Item_2: { kind: 'const', ref: 'Item_2', label: { en: 'Ítem 2 (1–5)', fr: 'Item 2 (1–5)' } },
    Item_3: { kind: 'const', ref: 'Item_3', label: { en: 'Ítem 3 (1–5)', fr: 'Item 3 (1–5)' } },
    Item_4: { kind: 'const', ref: 'Item_4', label: { en: 'Ítem 4 (1–5)', fr: 'Item 4 (1–5)' } },
    Item_5: { kind: 'const', ref: 'Item_5', label: { en: 'Ítem 5 (1–5)', fr: 'Item 5 (1–5)' } },
    Item_6: { kind: 'const', ref: 'Item_6', label: { en: 'Ítem 6 (1–5)', fr: 'Item 6 (1–5)' } },
    Item_7: { kind: 'const', ref: 'Item_7', label: { en: 'Ítem 7 (1–5)', fr: 'Item 7 (1–5)' } },
    Item_8: { kind: 'const', ref: 'Item_8', label: { en: 'Ítem 8 (1–5)', fr: 'Item 8 (1–5)' } },
    Item_9: { kind: 'const', ref: 'Item_9', label: { en: 'Ítem 9 (1–5)', fr: 'Item 9 (1–5)' } },
    Item_10: { kind: 'const', ref: 'Item_10', label: { en: 'Ítem 10 (1–5)', fr: 'Item 10 (1–5)' } },
    Item_11: { kind: 'const', ref: 'Item_11', label: { en: 'Ítem 11 (1–5)', fr: 'Item 11 (1–5)' } },
    Item_12: { kind: 'const', ref: 'Item_12', label: { en: 'Ítem 12 (1–5)', fr: 'Item 12 (1–5)' } },
    Item_13: { kind: 'const', ref: 'Item_13', label: { en: 'Ítem 13 (1–5)', fr: 'Item 13 (1–5)' } },
    Item_14: { kind: 'const', ref: 'Item_14', label: { en: 'Ítem 14 (1–5)', fr: 'Item 14 (1–5)' } },
    Item_15: { kind: 'const', ref: 'Item_15', label: { en: 'Ítem 15 (1–5)', fr: 'Item 15 (1–5)' } },
    Item_16: { kind: 'const', ref: 'Item_16', label: { en: 'Ítem 16 (1–5)', fr: 'Item 16 (1–5)' } },
    Item_17: { kind: 'const', ref: 'Item_17', label: { en: 'Ítem 17 (1–5)', fr: 'Item 17 (1–5)' } },
    Item_18: { kind: 'const', ref: 'Item_18', label: { en: 'Ítem 18 (1–5)', fr: 'Item 18 (1–5)' } },
    Item_19: { kind: 'const', ref: 'Item_19', label: { en: 'Ítem 19 (1–5)', fr: 'Item 19 (1–5)' } },
    Item_20: { kind: 'const', ref: 'Item_20', label: { en: 'Ítem 20 (1–5)', fr: 'Item 20 (1–5)' } },
    Item_21: { kind: 'const', ref: 'Item_21', label: { en: 'Ítem 21 (1–5)', fr: 'Item 21 (1–5)' } },
    // Los puntajes siempre los calculo a partir de los ítems. En los datos importados
    // la validación ya revisó que los valores que traían coincidan, así que el resultado es el mismo.
    ENT: {
      kind: 'computed',
      label: { en: 'Entretenimiento (3–15)', fr: 'Entertainment (3–15)' },
      value: (data) => calcularPuntajes(data)?.ENT
    },
    REV: {
      kind: 'computed',
      label: { en: 'Revitalización (3–15)', fr: 'Revival (3–15)' },
      value: (data) => calcularPuntajes(data)?.REV
    },
    SS: {
      kind: 'computed',
      label: { en: 'Sensaciones intensas (3–15)', fr: 'Strong sensation (3–15)' },
      value: (data) => calcularPuntajes(data)?.SS
    },
    DIV: {
      kind: 'computed',
      label: { en: 'Distracción (3–15)', fr: 'Diversion (3–15)' },
      value: (data) => calcularPuntajes(data)?.DIV
    },
    DIS: {
      kind: 'computed',
      label: { en: 'Descarga emocional (3–15)', fr: 'Discharge (3–15)' },
      value: (data) => calcularPuntajes(data)?.DIS
    },
    MW: {
      kind: 'computed',
      label: { en: 'Trabajo mental (3–15)', fr: 'Mental work (3–15)' },
      value: (data) => calcularPuntajes(data)?.MW
    },
    SOL: {
      kind: 'computed',
      label: { en: 'Consuelo (3–15)', fr: 'Solace (3–15)' },
      value: (data) => calcularPuntajes(data)?.SOL
    },
    BMMR: {
      kind: 'computed',
      label: {
        en: 'Total (suma de las siete estrategias, 21–105)',
        fr: 'Total (sum of the seven strategies, 21–105)'
      },
      value: (data) => calcularPuntajes(data)?.BMMR
    }
  },
  // Reglas que debe cumplir cada respuesta para que ODC la acepte
  validationSchema: z
    .object({
      Etapa: z.string().optional(),
      Sesion: z.number().int().gte(1),
      Aplicador: z.string().trim().min(1),
      Item_1: RESPUESTA_1_5.optional(),
      Item_2: RESPUESTA_1_5.optional(),
      Item_3: RESPUESTA_1_5.optional(),
      Item_4: RESPUESTA_1_5.optional(),
      Item_5: RESPUESTA_1_5.optional(),
      Item_6: RESPUESTA_1_5.optional(),
      Item_7: RESPUESTA_1_5.optional(),
      Item_8: RESPUESTA_1_5.optional(),
      Item_9: RESPUESTA_1_5.optional(),
      Item_10: RESPUESTA_1_5.optional(),
      Item_11: RESPUESTA_1_5.optional(),
      Item_12: RESPUESTA_1_5.optional(),
      Item_13: RESPUESTA_1_5.optional(),
      Item_14: RESPUESTA_1_5.optional(),
      Item_15: RESPUESTA_1_5.optional(),
      Item_16: RESPUESTA_1_5.optional(),
      Item_17: RESPUESTA_1_5.optional(),
      Item_18: RESPUESTA_1_5.optional(),
      Item_19: RESPUESTA_1_5.optional(),
      Item_20: RESPUESTA_1_5.optional(),
      Item_21: RESPUESTA_1_5.optional(),
      ENT: PUNTAJE_ESTRATEGIA,
      REV: PUNTAJE_ESTRATEGIA,
      SS: PUNTAJE_ESTRATEGIA,
      DIV: PUNTAJE_ESTRATEGIA,
      DIS: PUNTAJE_ESTRATEGIA,
      MW: PUNTAJE_ESTRATEGIA,
      SOL: PUNTAJE_ESTRATEGIA,
      BMMR: z.number().int().gte(21).lte(105).optional()
    })
    .superRefine((data, ctx) => {
      // Aquí reviso que los 21 ítems tengan respuesta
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