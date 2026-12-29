// BAI: Inventario de Ansiedad de Beck

import { defineInstrument } from '/runtime/v1/@opendatacapture/runtime-core';
import { z } from '/runtime/v1/zod@3.x/v4';

const OBLIGATORIO = 'Campo obligatorio / Required field';

const yaTieneError = (ctx: z.RefinementCtx, campo: string) =>
  ctx.issues.some((error) => error.path?.[0] === campo);

// Nombres de columna de los 21 síntomas
const ITEMS = Array.from({ length: 21 }, (_, i) => `Item_${i + 1}`) as `Item_${number}`[];

// Las 4 opciones de respuesta
const OPCIONES = {
  en: { 0: 'Poco o nada', 1: 'Más o menos', 2: 'Moderadamente', 3: 'Severamente' },
  fr: { 0: 'Not at all', 1: 'Mildly', 2: 'Moderately', 3: 'Severely' }
};

// Con esta función armo cada síntoma para no repetir el mismo código 21 veces
const itemBAI = (label: { en: string; fr: string }) => ({
  kind: 'number' as const,
  variant: 'radio' as const,
  label,
  options: OPCIONES
});

// Suma los 21 síntomas. Si falta alguno, no calculo nada para no dar un puntaje incompleto
const sumaBAI = (data: { [key: string]: unknown }) => {
  const valores = ITEMS.map((item) => data[item]);
  if (valores.some((valor) => typeof valor !== 'number')) return undefined;
  return (valores as number[]).reduce((total, valor) => total + valor, 0);
};

// Clasifica el puntaje: (0–5 mínima, 6–15 leve, 16–30 moderada, 31–63 severa)
const nivelBAI = (total: number | undefined) => {
  if (total === undefined) return undefined;
  if (total <= 5) return 'Minima';
  if (total <= 15) return 'Leve';
  if (total <= 30) return 'Moderada';
  return 'Severa';
};

// Quita acentos
const sinAcentos = (texto: string) => texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '');

// Limpia la etapa: quita espacios y la pasa a mayúsculas ("t 1" queda "T1").
// Lo hago al exportar (en measures) y no en la validación, porque ODC no puede armar
// la plantilla de importación si la validación transforma los datos
const limpiarEtapa = (etapa: string | undefined) => etapa?.replace(/\s+/g, '').toUpperCase() || undefined;

const RESPUESTA_0_3 = z.number().int().gte(0).lte(3);

export default defineInstrument({
  kind: 'FORM',
  language: ['en', 'fr'],
  tags: {
    en: ['Ansiedad', 'BAI', 'Autoreporte'],
    fr: ['Anxiety', 'BAI', 'Self-report']
  },
  internal: {
    name: 'BAI',
    edition: 1
  },
  details: {
    title: {
      en: 'Inventario de Ansiedad de Beck (BAI)',
      fr: 'Beck Anxiety Inventory (BAI)'
    },
    description: {
      en: 'Evalúa la intensidad de los síntomas de ansiedad que ha tenido el participante durante la última semana, con los 21 síntomas del Inventario de Ansiedad de Beck en su versión estandarizada para población mexicana. Cada síntoma se califica de 0 (poco o nada) a 3 (severamente) y la suma da un puntaje de 0 a 63, que se clasifica en ansiedad mínima, leve, moderada o severa. Incluye además una pregunta sobre crisis de pánico en la última semana, que no forma parte del BAI original.',
      fr: "Assesses the intensity of the anxiety symptoms the participant has experienced during the last week, using the 21 symptoms of the Beck Anxiety Inventory in its version standardized for the Mexican population. Each symptom is rated from 0 (not at all) to 3 (severely), and their sum gives a score from 0 to 63, classified as minimal, mild, moderate or severe anxiety. It also includes a question about panic attacks in the last week, which is not part of the original BAI."
    },
    authors: [
      'Aaron T. Beck',
      'Robert A. Steer',
      'Rebeca Robles',
      'Rubén Varela',
      'Samuel Jurado',
      'Francisco Páez'
    ],
    license: 'UNLICENSED'
  },
  clientDetails: {
    title: {
      en: 'Inventario de Ansiedad de Beck (BAI)',
      fr: 'Beck Anxiety Inventory (BAI)'
    },
    estimatedDuration: 5,
    instructions: {
      en: [
        'A continuación encontrarás una lista de síntomas comunes de la ansiedad. No hay respuestas correctas ni incorrectas; contesta con sinceridad.'
      ],
      fr: [
        'You will find a list of common symptoms of anxiety. There are no right or wrong answers; please answer honestly.'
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
    // Segundo bloque: lo contesta el participante
    {
      title: { en: 'Síntomas de ansiedad', fr: 'Anxiety symptoms' },
      description: {
        en: 'Lee cuidadosamente cada afirmación. Indica cuánto te ha molestado cada síntoma durante la última semana, inclusive hoy, seleccionando la intensidad de la molestia.',
        fr: 'Read each statement carefully. Indicate how much each symptom has bothered you during the last week, including today, by selecting how intense the discomfort was.'
      },
      fields: {
        Item_1: itemBAI({ en: '1. Entumecimiento, hormigueo', fr: '1. Numbness or tingling' }),
        Item_2: itemBAI({ en: '2. Sentir oleadas de calor (bochorno)', fr: '2. Feeling hot (hot flushes)' }),
        Item_3: itemBAI({ en: '3. Debilitamiento de las piernas', fr: '3. Wobbliness in legs' }),
        Item_4: itemBAI({ en: '4. Dificultad para relajarse', fr: '4. Unable to relax' }),
        Item_5: itemBAI({ en: '5. Miedo a que pase lo peor', fr: '5. Fear of the worst happening' }),
        Item_6: itemBAI({ en: '6. Sensación de mareo', fr: '6. Dizzy or lightheaded' }),
        Item_7: itemBAI({ en: '7. Opresión en el pecho o latidos acelerados', fr: '7. Chest tightness or racing heart' }),
        Item_8: itemBAI({ en: '8. Inseguridad', fr: '8. Unsteady' }),
        Item_9: itemBAI({ en: '9. Terror', fr: '9. Terrified' }),
        Item_10: itemBAI({ en: '10. Nerviosismo', fr: '10. Nervous' }),
        Item_11: itemBAI({ en: '11. Sensación de ahogo', fr: '11. Feeling of choking' }),
        Item_12: itemBAI({ en: '12. Manos temblorosas', fr: '12. Hands trembling' }),
        Item_13: itemBAI({ en: '13. Cuerpo tembloroso', fr: '13. Body trembling' }),
        Item_14: itemBAI({ en: '14. Miedo a perder el control', fr: '14. Fear of losing control' }),
        Item_15: itemBAI({ en: '15. Dificultad para respirar', fr: '15. Difficulty breathing' }),
        Item_16: itemBAI({ en: '16. Miedo a morir', fr: '16. Fear of dying' }),
        Item_17: itemBAI({ en: '17. Asustado(a)', fr: '17. Scared' }),
        Item_18: itemBAI({ en: '18. Indigestión o malestar estomacal', fr: '18. Indigestion or stomach discomfort' }),
        Item_19: itemBAI({ en: '19. Debilidad', fr: '19. Weakness' }),
        Item_20: itemBAI({ en: '20. Ruborizarse, sonrojamiento', fr: '20. Face flushed' }),
        Item_21: itemBAI({ en: '21. Sudoración (no debido al calor)', fr: '21. Sweating (not due to heat)' }),
      }
    },
    // Tercer bloque: la pregunta extra. La separé para que quede claro
    // que no es parte del BAI original.
    {
      title: { en: 'Pregunta adicional', fr: 'Additional question' },
      fields: {
        Crisis_Panico: {
          kind: 'string',
          variant: 'radio',
          label: {
            en: 'En la última semana, ¿has experimentado un episodio repentino de miedo o malestar intenso, acompañado de síntomas como taquicardia, dificultad para respirar, sudoración, mareo o sensación de pérdida de control?',
            fr: 'In the last week, have you experienced a sudden episode of intense fear or discomfort, accompanied by symptoms such as a racing heart, difficulty breathing, sweating, dizziness or a feeling of losing control?'
          },
          options: {
            en: { Si: 'Sí', No: 'No' },
            fr: { Si: 'Yes', No: 'No' }
          }
        },
        // Estos dos campos nunca se muestran en el formulario: al capturar en ODC se calculan solos.
        // Los dejé declarados porque los CSV existentes traen
        // estas columnas, y ODC solo acepta al importar las columnas que el instrumento declara.
        Puntaje_Total: {
          kind: 'dynamic',
          deps: ['Sesion'],
          render: () => null
        },
        Nivel_Sintomatologia: {
          kind: 'dynamic',
          deps: ['Sesion'],
          render: () => null
        }
      }
    }
  ],
  // Estas son las columnas que salen al exportar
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
    Item_1: { kind: 'const', ref: 'Item_1', label: { en: '1. Entumecimiento, hormigueo (0–3)', fr: '1. Numbness or tingling (0–3)' } },
    Item_2: { kind: 'const', ref: 'Item_2', label: { en: '2. Sentir oleadas de calor (bochorno) (0–3)', fr: '2. Feeling hot (hot flushes) (0–3)' } },
    Item_3: { kind: 'const', ref: 'Item_3', label: { en: '3. Debilitamiento de las piernas (0–3)', fr: '3. Wobbliness in legs (0–3)' } },
    Item_4: { kind: 'const', ref: 'Item_4', label: { en: '4. Dificultad para relajarse (0–3)', fr: '4. Unable to relax (0–3)' } },
    Item_5: { kind: 'const', ref: 'Item_5', label: { en: '5. Miedo a que pase lo peor (0–3)', fr: '5. Fear of the worst happening (0–3)' } },
    Item_6: { kind: 'const', ref: 'Item_6', label: { en: '6. Sensación de mareo (0–3)', fr: '6. Dizzy or lightheaded (0–3)' } },
    Item_7: { kind: 'const', ref: 'Item_7', label: { en: '7. Opresión en el pecho o latidos acelerados (0–3)', fr: '7. Chest tightness or racing heart (0–3)' } },
    Item_8: { kind: 'const', ref: 'Item_8', label: { en: '8. Inseguridad (0–3)', fr: '8. Unsteady (0–3)' } },
    Item_9: { kind: 'const', ref: 'Item_9', label: { en: '9. Terror (0–3)', fr: '9. Terrified (0–3)' } },
    Item_10: { kind: 'const', ref: 'Item_10', label: { en: '10. Nerviosismo (0–3)', fr: '10. Nervous (0–3)' } },
    Item_11: { kind: 'const', ref: 'Item_11', label: { en: '11. Sensación de ahogo (0–3)', fr: '11. Feeling of choking (0–3)' } },
    Item_12: { kind: 'const', ref: 'Item_12', label: { en: '12. Manos temblorosas (0–3)', fr: '12. Hands trembling (0–3)' } },
    Item_13: { kind: 'const', ref: 'Item_13', label: { en: '13. Cuerpo tembloroso (0–3)', fr: '13. Body trembling (0–3)' } },
    Item_14: { kind: 'const', ref: 'Item_14', label: { en: '14. Miedo a perder el control (0–3)', fr: '14. Fear of losing control (0–3)' } },
    Item_15: { kind: 'const', ref: 'Item_15', label: { en: '15. Dificultad para respirar (0–3)', fr: '15. Difficulty breathing (0–3)' } },
    Item_16: { kind: 'const', ref: 'Item_16', label: { en: '16. Miedo a morir (0–3)', fr: '16. Fear of dying (0–3)' } },
    Item_17: { kind: 'const', ref: 'Item_17', label: { en: '17. Asustado(a) (0–3)', fr: '17. Scared (0–3)' } },
    Item_18: { kind: 'const', ref: 'Item_18', label: { en: '18. Indigestión o malestar estomacal (0–3)', fr: '18. Indigestion or stomach discomfort (0–3)' } },
    Item_19: { kind: 'const', ref: 'Item_19', label: { en: '19. Debilidad (0–3)', fr: '19. Weakness (0–3)' } },
    Item_20: { kind: 'const', ref: 'Item_20', label: { en: '20. Ruborizarse, sonrojamiento (0–3)', fr: '20. Face flushed (0–3)' } },
    Item_21: { kind: 'const', ref: 'Item_21', label: { en: '21. Sudoración (no debido al calor) (0–3)', fr: '21. Sweating (not due to heat) (0–3)' } },
    Crisis_Panico: {
      kind: 'const',
      ref: 'Crisis_Panico',
      label: { en: 'Crisis de pánico en la última semana (Si/No)', fr: 'Panic attack in the last week (Si = yes / No)' }
    },
    // El puntaje y el nivel siempre los calculo a partir de los síntomas. En los datos importados
    // la validación ya revisó que el valor que traían coincida, así que el resultado es el mismo.
    Puntaje_Total: {
      kind: 'computed',
      label: { en: 'Puntaje total (suma de los 21 síntomas, 0–63)', fr: 'Total score (sum of the 21 symptoms, 0–63)' },
      value: (data) => sumaBAI(data)
    },
    Nivel_Sintomatologia: {
      kind: 'computed',
      label: {
        en: 'Nivel de sintomatología (Minima, Leve, Moderada, Severa)',
        fr: 'Symptom level (Minima = minimal, Leve = mild, Moderada = moderate, Severa = severe)'
      },
      value: (data) => nivelBAI(sumaBAI(data))
    }
  },
  // Reglas que debe cumplir cada respuesta para que ODC la acepte
  validationSchema: z
    .object({
      Etapa: z.string().optional(),
      Sesion: z.number().int().gte(1),
      Aplicador: z.string().trim().min(1),
      Item_1: RESPUESTA_0_3.optional(),
      Item_2: RESPUESTA_0_3.optional(),
      Item_3: RESPUESTA_0_3.optional(),
      Item_4: RESPUESTA_0_3.optional(),
      Item_5: RESPUESTA_0_3.optional(),
      Item_6: RESPUESTA_0_3.optional(),
      Item_7: RESPUESTA_0_3.optional(),
      Item_8: RESPUESTA_0_3.optional(),
      Item_9: RESPUESTA_0_3.optional(),
      Item_10: RESPUESTA_0_3.optional(),
      Item_11: RESPUESTA_0_3.optional(),
      Item_12: RESPUESTA_0_3.optional(),
      Item_13: RESPUESTA_0_3.optional(),
      Item_14: RESPUESTA_0_3.optional(),
      Item_15: RESPUESTA_0_3.optional(),
      Item_16: RESPUESTA_0_3.optional(),
      Item_17: RESPUESTA_0_3.optional(),
      Item_18: RESPUESTA_0_3.optional(),
      Item_19: RESPUESTA_0_3.optional(),
      Item_20: RESPUESTA_0_3.optional(),
      Item_21: RESPUESTA_0_3.optional(),
      Crisis_Panico: z.enum(['Si', 'No']).optional(),
      Puntaje_Total: z.number().int().gte(0).lte(63).optional(),
      // Lo dejo como texto (y no como lista cerrada) para aceptar también "Mínima" con acento
      Nivel_Sintomatologia: z.string().optional()
    })
    .superRefine((data, ctx) => {
      // Aquí reviso que los 21 síntomas y la pregunta adicional tengan respuesta
      for (const campo of [...ITEMS, 'Crisis_Panico'] as const) {
        if (data[campo as keyof typeof data] === undefined && !yaTieneError(ctx, campo)) {
          ctx.addIssue({ code: 'custom', path: [campo], message: OBLIGATORIO });
        }
      }
      // Si vienen el puntaje o el nivel (datos importados), reviso que coincidan con los síntomas.
      // Así detecto filas donde se capturó mal la suma o la clasificación.
      const suma = sumaBAI(data);
      if (suma === undefined) return;
      if (data.Puntaje_Total !== undefined && data.Puntaje_Total !== suma) {
        ctx.addIssue({
          code: 'custom',
          path: ['Puntaje_Total'],
          message: `No coincide con la suma de los síntomas (${suma}) / Does not match the sum of the symptoms (${suma})`
        });
      }
      const nivel = nivelBAI(suma);
      if (data.Nivel_Sintomatologia !== undefined && sinAcentos(data.Nivel_Sintomatologia.trim()) !== nivel) {
        ctx.addIssue({
          code: 'custom',
          path: ['Nivel_Sintomatologia'],
          message: `No coincide con el puntaje (${suma} = ${nivel}) / Does not match the score (${suma} = ${nivel})`
        });
      }
    })
});