// VAS de Estado de Ánimo – Estado actual
//
// Mide la emoción que siente el participante en el momento de contestarlo, con dos barras:
// Valencia e Intensidad. Tiene su versión hermana, VAS_Estado_Animo_Desde_Ultima_Sesion,
// que pregunta por la emoción que predominó entre sesiones.
//
// 'en' para el español y 'fr' para el inglés.

import { defineInstrument } from '/runtime/v1/@opendatacapture/runtime-core';
import { z } from '/runtime/v1/zod@3.x/v4';

// Mensaje que se muestra cuando falta una barra.
const OBLIGATORIO = 'Campo obligatorio / Required field';

// Con esta función armo las dos barras para no repetir el mismo código
const barraVAS = (
  label: { en: string; fr: string },
  description: { en: string; fr: string }
) => ({
  kind: 'dynamic' as const,
  deps: ['No_Aplica'] as const,
  render: (data: { No_Aplica?: boolean }) =>
    data.No_Aplica
      ? null
      : {
          kind: 'number' as const,
          variant: 'slider' as const,
          min: -100,
          max: 100,
          label,
          description
        }
});

export default defineInstrument({
  kind: 'FORM',
  language: ['en', 'fr'],
  tags: {
    en: ['Estado de ánimo', 'VAS', 'Seguimiento'],
    fr: ['Mood', 'VAS', 'Follow-up']
  },
  internal: {
    name: 'VAS_Estado_Animo_Actual',
    edition: 1
  },
  details: {
    title: {
      en: 'Escala Visual Análoga de Estado de Ánimo – Estado actual',
      fr: 'Visual Analogue Scale of Mood – Current state'
    },
    description: {
      en: 'Evalúa la emoción que siente el participante en el momento de la aplicación, en dos dimensiones: valencia e intensidad o activación. Cada dimensión se responde en una barra continua de −100 a 100, con 0 como punto neutro. Es útil cuando quieres saber cómo se siente el participante en ese momento.',
      fr: 'Assesses the emotion the participant is feeling at the moment of administration, on two dimensions: valence and intensity or arousal. Each dimension is rated on a continuous bar from −100 to 100, with 0 as the neutral point. Useful when you want to know how the participant feels at that moment.'
    },
    license: 'UNLICENSED'
  },
  clientDetails: {
    title: {
      en: 'Escala Visual Análoga de Estado de Ánimo – Estado actual',
      fr: 'Visual Analogue Scale of Mood – Current state'
    },
    estimatedDuration: 1,
    instructions: {
      en: [
        'A continuación encontrarás dos preguntas sobre cómo te sientes en este momento. No hay respuestas correctas ni incorrectas; contesta con sinceridad.'
      ],
      fr: [
        'You will find two questions about how you feel right now. There are no right or wrong answers; please answer honestly.'
      ]
    }
  },
  content: [
    // Primer bloque: lo llena el aplicador antes de pasarle el instrumento al participante
    {
      title: { en: 'Datos de la sesión', fr: 'Session details' },
      fields: {
        Sesion: {
          kind: 'number',
          variant: 'input',
          label: { en: 'Número de sesión', fr: 'Session number' }
        },
        Aplicador: {
          kind: 'string',
          variant: 'input',
          label: { en: 'Nombre del aplicador', fr: "Administrator's name" }
        },
        No_Aplica: {
          kind: 'boolean',
          variant: 'checkbox',
          label: {
            en: 'Este instrumento no se aplicó en esta sesión',
            fr: 'This instrument was not administered in this session'
          }
        }
      }
    },
    // Segundo bloque: lo contesta el participante
    {
      title: { en: 'Estado de ánimo en este momento', fr: 'Mood right now' },
      description: {
        en: 'Piensa en la emoción que sientes en este momento. Desliza cada botón hacia la izquierda o hacia la derecha y colócalo en el punto de la barra que mejor la represente.',
        fr: 'Think about the emotion you are feeling right now. Move each slider to the left or right and place it at the point on the bar that best represents it.'
      },
      fields: {
        Valencia: barraVAS(
          {
            en: '1. ¿Qué tan negativa o positiva es la emoción que sientes en este momento?',
            fr: '1. How negative or positive is the emotion you are feeling right now?'
          },
          {
            en: '−100 = Negativa · 0 = Neutra · 100 = Positiva',
            fr: '−100 = Negative · 0 = Neutral · 100 = Positive'
          }
        ),
        Intensidad: barraVAS(
          {
            en: '2. Esa emoción que sientes, ¿qué tan activadora o enérgica es?',
            fr: '2. How activating or energetic is that emotion?'
          },
          {
            en: '−100 = Pasiva · 0 = Neutra · 100 = Activa',
            fr: '−100 = Passive · 0 = Neutral · 100 = Active'
          }
        )
      }
    }
  ],
  // Estas son las columnas que salen al exportar.
  measures: {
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
    No_Aplica: {
      kind: 'const',
      ref: 'No_Aplica',
      label: { en: 'No se aplicó', fr: 'Not administered' }
    },
    Valencia: {
      kind: 'const',
      ref: 'Valencia',
      label: {
        en: 'Valencia (−100 negativa a 100 positiva)',
        fr: 'Valence (−100 negative to 100 positive)'
      }
    },
    Intensidad: {
      kind: 'const',
      ref: 'Intensidad',
      label: {
        en: 'Intensidad o activación (−100 pasiva a 100 activa)',
        fr: 'Intensity or arousal (−100 passive to 100 active)'
      }
    }
  },
  // Reglas que debe cumplir cada respuesta para que ODC la acepte
  validationSchema: z
    .object({
      Sesion: z.number().int().gte(1),
      Aplicador: z.string().trim().min(1),
      No_Aplica: z.boolean().optional(),
      Valencia: z.number().gte(-100).lte(100).optional(),
      Intensidad: z.number().gte(-100).lte(100).optional()
    })
    .superRefine((data, ctx) => {
      // Si el instrumento sí se aplicó, aquí reviso que las dos barras tengan respuesta.
      // Si se marcó "No aplica", se pueden quedar vacías
      if (data.No_Aplica) return;
      if (data.Valencia === undefined) {
        ctx.addIssue({ code: 'custom', path: ['Valencia'], message: OBLIGATORIO });
      }
      if (data.Intensidad === undefined) {
        ctx.addIssue({ code: 'custom', path: ['Intensidad'], message: OBLIGATORIO });
      }
    })
});