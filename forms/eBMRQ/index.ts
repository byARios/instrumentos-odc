// eBMRQ: Cuestionario de Recompensa Musical de Barcelona – Versión extendida

import { defineInstrument } from '/runtime/v1/@opendatacapture/runtime-core';
import { z } from '/runtime/v1/zod@3.x/v4';

const OBLIGATORIO = 'Campo obligatorio / Required field';

const yaTieneError = (ctx: z.RefinementCtx, campo: string) =>
  ctx.issues.some((error) => error.path?.[0] === campo);

// Nombres de columna de los 24 ítems
const ITEMS = Array.from({ length: 24 }, (_, i) => `Item_${i + 1}`);

// opciones de respuesta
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
const itemBMRQ = (label: { en: string; fr: string }) => ({
  kind: 'number' as const,
  variant: 'radio' as const,
  label,
  options: OPCIONES
});

// Qué ítems forman cada subescala. Los números son los del cuestionario.
// Los ítems 2 y 5 son inversos; los marco aparte para calificarlos como 6 menos la respuesta.
const SUBESCALAS = {
  EV: [3, 8, 12, 18], // Evocación emocional
  SM: [5, 10, 15, 20], // Sensoriomotora
  MR: [4, 9, 14, 19], // Regulación del ánimo
  MS: [2, 7, 11, 17], // Búsqueda musical
  SR: [1, 6, 13, 16], // Recompensa social
  AB: [21, 22, 23, 24] // Absorción
} as const;
const INVERSOS: number[] = [2, 5];

type Subescala = keyof typeof SUBESCALAS;
type Puntajes = { [K in Subescala | 'BMRQ' | 'eBMRQ']: number };

// Calcula todos los puntajes. Si falta algún ítem, no calculo nada para no dar puntajes incompletos.
const calcularPuntajes = (data: { [key: string]: unknown }): Puntajes | undefined => {
  const valores = ITEMS.map((item) => data[item]);
  if (valores.some((valor) => typeof valor !== 'number')) return undefined;
  const respuesta = (numero: number) => {
    const valor = valores[numero - 1] as number;
    return INVERSOS.includes(numero) ? 6 - valor : valor;
  };
  const suma = (numeros: readonly number[]) => numeros.reduce((total, numero) => total + respuesta(numero), 0);
  const EV = suma(SUBESCALAS.EV);
  const SM = suma(SUBESCALAS.SM);
  const MR = suma(SUBESCALAS.MR);
  const MS = suma(SUBESCALAS.MS);
  const SR = suma(SUBESCALAS.SR);
  const AB = suma(SUBESCALAS.AB);
  // El BMRQ original son las primeras cinco subescalas; el extendido le suma absorción
  const BMRQ = EV + SM + MR + MS + SR;
  return { EV, SM, MR, MS, SR, AB, BMRQ, eBMRQ: BMRQ + AB };
};

const limpiarEtapa = (etapa: string | undefined) => etapa?.replace(/\s+/g, '').toUpperCase() || undefined;

// Estos campos nunca se muestran en el formulario
const campoOculto = { kind: 'dynamic' as const, deps: ['Sesion'] as const, render: () => null };

const RESPUESTA_1_5 = z.number().int().gte(1).lte(5);
const PUNTAJE_SUBESCALA = z.number().int().gte(4).lte(20).optional();

export default defineInstrument({
  kind: 'FORM',
  language: ['en', 'fr'],
  tags: {
    en: ['Música', 'Recompensa', 'Placer musical', 'BMRQ', 'Autoreporte'],
    fr: ['Music', 'Reward', 'Musical pleasure', 'BMRQ', 'Self-report']
  },
  internal: {
    name: 'eBMRQ',
    edition: 1
  },
  details: {
    title: {
      en: 'Cuestionario de Recompensa Musical de Barcelona – Versión extendida (eBMRQ)',
      fr: 'Extended Barcelona Music Reward Questionnaire (eBMRQ)'
    },
    description: {
      en: 'Evalúa cuánto placer o recompensa obtiene el participante de la música en seis áreas: evocación emocional, respuesta sensoriomotora, regulación del ánimo, búsqueda musical, recompensa social y absorción. Cada afirmación se califica de 1 (completamente en desacuerdo) a 5 (completamente de acuerdo). Da el puntaje de cada área, el total del BMRQ original y el total de la versión extendida. Es útil cuando quieres conocer la sensibilidad del participante a la recompensa musical.',
      fr: "Assesses how much pleasure or reward the participant obtains from music in six areas: emotion evocation, sensory-motor response, mood regulation, musical seeking, social reward and absorption. Each statement is rated from 1 (strongly disagree) to 5 (strongly agree). It gives the score for each area, the total of the original BMRQ and the total of the extended version. Useful when you want to know the participant's sensitivity to music reward."
    },
    authors: [
      'Ernest Mas-Herrero',
      'Josep Marco-Pallarés',
      'Urbano Lorenzo-Seva',
      'Robert J. Zatorre',
      'Antoni Rodríguez-Fornells',
      'Gemma Cardona',
      'Laura Ferreri',
      'Frank A. Russo'
    ],
    license: 'UNLICENSED'
  },
  clientDetails: {
    title: {
      en: 'Cuestionario de Recompensa Musical de Barcelona (eBMRQ)',
      fr: 'Extended Barcelona Music Reward Questionnaire (eBMRQ)'
    },
    estimatedDuration: 5,
    instructions: {
      en: [
        'A continuación encontrarás una serie de afirmaciones sobre tu relación con la música. No hay respuestas correctas ni incorrectas; contesta con sinceridad.'
      ],
      fr: [
        'You will find a series of statements about your relationship with music. There are no right or wrong answers; please answer honestly.'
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
    // Segundo bloque: lo contesta el participante.
    {
      title: { en: 'Tu relación con la música', fr: 'Your relationship with music' },
      description: {
        en: 'El siguiente cuestionario hace preguntas sobre tus actitudes en relación a la música. Cada ítem de este cuestionario es una afirmación con la que se puede estar de acuerdo o en desacuerdo. Para cada ítem, indica en qué grado estás de acuerdo o en desacuerdo con lo que dice el ítem. Por favor, responde a todos los ítems y no dejes ninguno en blanco. Escoge sólo una respuesta para cada afirmación. Por favor, intenta ser lo más preciso(a) y honesto(a), respondiendo a cada ítem como si fuera el único. Es decir, no te preocupes en ser “consistente” en tus respuestas.',
        fr: 'The following questionnaire asks about your attitudes towards music. Each item is a statement that you may agree or disagree with. For each item, indicate how much you agree or disagree with what it says. Please answer all items and do not leave any blank. Choose only one answer for each statement. Please try to be as accurate and honest as possible, answering each item as if it were the only one. That is, do not worry about being “consistent” in your answers.'
      },
      fields: {
        Item_1: itemBMRQ({ en: '1. Cuando comparto música con alguien siento una complicidad especial con aquella persona.', fr: '1. When I share music with someone, I feel a special connection with that person.' }),
        Item_2: itemBMRQ({ en: '2. En mi tiempo libre apenas escucho música.', fr: '2. In my free time I hardly listen to music.' }),
        Item_3: itemBMRQ({ en: '3. Algunas canciones me ponen los pelos de punta (piel de gallina).', fr: '3. Some songs give me goosebumps.' }),
        Item_4: itemBMRQ({ en: '4. La música me hace compañía cuando estoy solo(a).', fr: '4. Music keeps me company when I am alone.' }),
        Item_5: itemBMRQ({ en: '5. No me apetece bailar ni con la música que más me gusta.', fr: '5. I don\'t feel like dancing, not even to the music I like most.' }),
        Item_6: itemBMRQ({ en: '6. La música me hace conectar con la gente.', fr: '6. Music makes me connect with people.' }),
        Item_7: itemBMRQ({ en: '7. Me informo sobre la música que me gusta.', fr: '7. I keep myself informed about the music I like.' }),
        Item_8: itemBMRQ({ en: '8. Me emociono escuchando ciertas canciones.', fr: '8. I get emotional listening to certain songs.' }),
        Item_9: itemBMRQ({ en: '9. La música me tranquiliza y me relaja.', fr: '9. Music calms and relaxes me.' }),
        Item_10: itemBMRQ({ en: '10. La música me hace bailar.', fr: '10. Music makes me dance.' }),
        Item_11: itemBMRQ({ en: '11. Busco novedades musicales continuamente.', fr: '11. I am always looking for new music.' }),
        Item_12: itemBMRQ({ en: '12. Puedo llorar cuando escucho algunas melodías que me gustan mucho.', fr: '12. I can cry when I listen to some melodies that I really like.' }),
        Item_13: itemBMRQ({ en: '13. Me gusta cantar o tocar un instrumento con más gente.', fr: '13. I like to sing or play an instrument with other people.' }),
        Item_14: itemBMRQ({ en: '14. La música me ayuda a desconectar.', fr: '14. Music helps me switch off.' }),
        Item_15: itemBMRQ({ en: '15. No puedo evitar tararear las canciones que me gustan cuando las escucho.', fr: '15. I can\'t help humming the songs I like when I listen to them.' }),
        Item_16: itemBMRQ({ en: '16. En los conciertos me siento en sintonía con los artistas y el público.', fr: '16. At concerts I feel in tune with the performers and the audience.' }),
        Item_17: itemBMRQ({ en: '17. Me gasto bastante dinero en música y cosas relacionadas con la música.', fr: '17. I spend quite a bit of money on music and music-related things.' }),
        Item_18: itemBMRQ({ en: '18. Siento escalofríos cuando escucho una melodía que me gusta.', fr: '18. I get chills when I listen to a melody that I like.' }),
        Item_19: itemBMRQ({ en: '19. Con la música me puedo desahogar.', fr: '19. Music helps me let off steam.' }),
        Item_20: itemBMRQ({ en: '20. Cuando escucho una melodía que me gusta mucho no puedo evitar mover el cuerpo.', fr: '20. When I listen to a melody I really like, I can\'t help moving my body.' }),
        Item_21: itemBMRQ({ en: '21. A veces siento que soy uno(a) con la música.', fr: '21. Sometimes I feel that I am one with the music.' }),
        Item_22: itemBMRQ({ en: '22. Mientras escucho música, puedo involucrarme tanto que olvido mi entorno y a mí mismo(a).', fr: '22. While listening to music, I can become so involved that I forget my surroundings and myself.' }),
        Item_23: itemBMRQ({ en: '23. Es posible que me sumerja completamente en la música y sienta que mi conciencia cambia temporalmente.', fr: '23. I may become completely immersed in music and feel that my consciousness changes temporarily.' }),
        Item_24: itemBMRQ({ en: '24. Cuando escucho música grandiosa, a veces siento que soy elevado(a) por ella.', fr: '24. When I listen to great music, I sometimes feel uplifted by it.' }),
        EV: campoOculto,
        SM: campoOculto,
        MR: campoOculto,
        MS: campoOculto,
        SR: campoOculto,
        AB: campoOculto,
        BMRQ: campoOculto,
        eBMRQ: campoOculto
      }
    }
  ],
  // Estas son las columnas que salen al exportar. 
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
    Item_22: { kind: 'const', ref: 'Item_22', label: { en: 'Ítem 22 (1–5)', fr: 'Item 22 (1–5)' } },
    Item_23: { kind: 'const', ref: 'Item_23', label: { en: 'Ítem 23 (1–5)', fr: 'Item 23 (1–5)' } },
    Item_24: { kind: 'const', ref: 'Item_24', label: { en: 'Ítem 24 (1–5)', fr: 'Item 24 (1–5)' } },
    // Los puntajes siempre los calculo a partir de los ítems. En los datos importados
    // la validación ya revisó que los valores que traían coincidan, así que el resultado es el mismo.
    EV: {
      kind: 'computed',
      label: { en: 'Evocación emocional (4–20)', fr: 'Emotion evocation (4–20)' },
      value: (data) => calcularPuntajes(data)?.EV
    },
    SM: {
      kind: 'computed',
      label: { en: 'Sensoriomotora (4–20)', fr: 'Sensory-motor (4–20)' },
      value: (data) => calcularPuntajes(data)?.SM
    },
    MR: {
      kind: 'computed',
      label: { en: 'Regulación del ánimo (4–20)', fr: 'Mood regulation (4–20)' },
      value: (data) => calcularPuntajes(data)?.MR
    },
    MS: {
      kind: 'computed',
      label: { en: 'Búsqueda musical (4–20)', fr: 'Musical seeking (4–20)' },
      value: (data) => calcularPuntajes(data)?.MS
    },
    SR: {
      kind: 'computed',
      label: { en: 'Recompensa social (4–20)', fr: 'Social reward (4–20)' },
      value: (data) => calcularPuntajes(data)?.SR
    },
    AB: {
      kind: 'computed',
      label: { en: 'Absorción (4–20)', fr: 'Absorption (4–20)' },
      value: (data) => calcularPuntajes(data)?.AB
    },
    BMRQ: {
      kind: 'computed',
      label: { en: 'Total BMRQ original (20–100)', fr: 'Original BMRQ total (20–100)' },
      value: (data) => calcularPuntajes(data)?.BMRQ
    },
    eBMRQ: {
      kind: 'computed',
      label: { en: 'Total eBMRQ, con absorción (24–120)', fr: 'eBMRQ total, with absorption (24–120)' },
      value: (data) => calcularPuntajes(data)?.eBMRQ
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
      Item_22: RESPUESTA_1_5.optional(),
      Item_23: RESPUESTA_1_5.optional(),
      Item_24: RESPUESTA_1_5.optional(),
      EV: PUNTAJE_SUBESCALA,
      SM: PUNTAJE_SUBESCALA,
      MR: PUNTAJE_SUBESCALA,
      MS: PUNTAJE_SUBESCALA,
      SR: PUNTAJE_SUBESCALA,
      AB: PUNTAJE_SUBESCALA,
      BMRQ: z.number().int().gte(20).lte(100).optional(),
      eBMRQ: z.number().int().gte(24).lte(120).optional()
    })
    .superRefine((data, ctx) => {
      // Aquí reviso que los 24 ítems tengan respuesta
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