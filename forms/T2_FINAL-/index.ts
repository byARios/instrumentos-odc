// T2 Seguimiento
// El archivo tiene estas partes:
//   1. imports
//   2. constantes y funciones de ayuda (para no repetir lo mismo en cada pregunta)
//   3. datos del instrumento (nombre, edicion, titulo, instrucciones)
//   4. content: las preguntas, separadas por secciones (lo que se ve en pantalla)
//   5. measures: lo que sale en la tabla de resultados y en el CSV al exportar
//   6. validationSchema: las reglas que tiene que cumplir cada respuesta
//
// Importante: los nombres de los campos (infeliz, Valencia, Stim_Chills, etc.) son
// los mismos que las columnas del CSV original, para que cuadre al subir y al exportar.

// defineInstrument es la funcion de ODC que arma el instrumento.
// z es Zod, una libreria para decir que tipo de dato y que rango acepta cada campo.
// Las rutas /runtime/v1/... son las que da ODC, no se instalan con npm.
import { defineInstrument } from '/runtime/v1/@opendatacapture/runtime-core';
import { z } from '/runtime/v1/zod@3.x';

// en la sesion 1 y la 30 no van POMS-D, VAS ni BDI-9.
// Esta funcion regresa true si la sesion SI lleva esas preguntas (de la 2 a la 29)
// y false si es la 1, la 30 o si todavia no escriben el numero de sesion.
const aplicaPOMS = (sesion: number | undefined) => sesion !== undefined && sesion !== 1 && sesion !== 30;

// opciones de respuesta que se repiten
// el numero es lo que se guarda y el texto es lo que ve
const OPCIONES_POMS = { 0: 'Nada', 1: 'Poco', 2: 'Moderado', 3: 'Mucho', 4: 'Muchísimo' };
const OPCIONES_TIPO = { act: 'Estimulación Real', sham: 'Estimulación Simulada' };

// reglas de validacion que se repiten:
// VAS = cualquier numero de -100 a 100 (gte = mayor o igual, lte = menor o igual)
// LIKERT_0_4 = numero entero de 0 a 4
const VAS = z.number().gte(-100).lte(100);
const LIKERT_0_4 = z.number().int().gte(0).lte(4);

// los 5 items del POMS-D, los uso para la suma y para revisar que esten completos.
// 'as const' es para que TypeScript sepa que son exactamente esos nombres.

const CAMPOS_POMS = ['infeliz', 'triste', 'desesperanzado(a)', 'solo(a)', 'melancólico(a)'] as const;

// arma una pregunta del POMS-D. Es 'dynamic' porque depende de otra respuesta
// deps: ['Sesion'] le dice a ODC que la vuelva a revisar cada que cambia la sesion
// render decide que mostrar: si la sesion lleva POMS muestra los botones (radio),
// si no regresa null y la pregunta no aparece
const itemPOMS = (label: string) => ({
  kind: 'dynamic' as const,
  deps: ['Sesion'] as const,
  render: (data: { Sesion?: number }) =>
    aplicaPOMS(data.Sesion)
      ? { kind: 'number' as const, variant: 'radio' as const, label, options: OPCIONES_POMS }
      : null
});

// lo mismo pero para las VAS de estado de animo: es una barra (slider) de -100 a 100
// que solo aparece de la sesion 2 a la 29
const vasDinamica = (label: string, description: string) => ({
  kind: 'dynamic' as const,
  deps: ['Sesion'] as const,
  render: (data: { Sesion?: number }) =>
    aplicaPOMS(data.Sesion)
      ? { kind: 'number' as const, variant: 'slider' as const, min: -100, max: 100, label, description }
      : null
});

// VAS normal, que sale en todas las sesiones (la uso en la evaluacion de estimulos
// y en la del aplicador). Solo es para no escribir min, max y variant cada vez.
const vas = (label: string, description: string) => ({
  kind: 'number' as const,
  variant: 'slider' as const,
  min: -100,
  max: 100,
  label,
  description
});

// suma los 5 items del POMS-D para sacar el Estado_deprimido (de 0 a 20).
// Si falta alguno (o es sesion 1 o 30) regresa undefined en vez de una suma incompleta.
const sumaPOMS = (data: { [k: string]: unknown }) => {
  const valores = CAMPOS_POMS.map((k) => data[k]);
  if (valores.some((v) => typeof v !== 'number')) return undefined;
  return (valores as number[]).reduce((a, b) => a + b, 0);
};


// DATOS DEL INSTRUMENTO

export default defineInstrument({
  kind: 'FORM',
  language: 'en', // solo deja 'en' o 'fr', para fines estara en 'en' escrito en español 
  tags: ['POR PONER', 'DUDA'],
  // name + edition es como ODC identifica el instrumento. Si se cambian preguntas o
  // measures y ya hay datos capturados, hay que subir la edicion (4, 5...) en vez de
  // pisar la que ya existe
  internal: {
    name: 'T2_Seguimiento',
    edition: 1
  },
  // lo que ve el aplicador antes de empezar
  clientDetails: {
    title: 'Evaluación de Seguimiento T2 ',
    estimatedDuration: 10,
    instructions: [
      'El aplicador llena primero los datos de la sesión.',
      'La sección "Aplicador" la responde únicamente el aplicador, sin que el participante la vea.'
    ]
  },
  // la ficha del instrumento dentro de ODC (titulo, descripcion, autores)
  details: {
    title: 'Evalucaion de Seguimiento T2',
    description:
      'Evaluación por sesión del protocolo ... : POMS-D, escalas VAS de estado de ánimo, BDI-II, hábitos de escucha musical, evaluación de estímulos.',
    authors: ['........'],
    license: 'UNLICENSED'
  },
  // PREGUNTAS
 
  // Cada { title, fields } es una seccion. ODC las muestra en este orden.
  // La clave de cada campo (Aplicador, Sesion, infeliz...) es el nombre con el
  // que se guarda el dato.
  content: [
    {
      // la llena el aplicador antes de pasarlo al participante
      // La sesion es importante porque de ahi depende si salen POMS, VAS y BDI.
      title: 'Datos de la sesión',
      fields: {
        Aplicador: {
          kind: 'string',
          variant: 'input',
          label: 'Aplicador'
        },
        Sesion: {
          kind: 'number',
          variant: 'input',
          label: 'Número de sesión',
          description: '1 a 30',
        }
      }
    },
    {
      // 5 items de depresion del POMS, del 0 (Nada) al 4 (Muchisimo)
      title: 'POMS-D',
      description: 'Califica tu estado de ánimo predominante desde la última sesión hasta ahora.',
      fields: {
        infeliz: itemPOMS('1. Infeliz'),
        triste: itemPOMS('2. Triste'),
        'desesperanzado(a)': itemPOMS('3. Desesperanzado(a)'),
        'solo(a)': itemPOMS('4. Solo(a)'),
        'melancólico(a)': itemPOMS('5. Melancólico(a)'),
        // se calcula con la suma de los 5 items
        Estado_deprimido: {
          kind: 'dynamic',
          deps: ['Sesion'],
          render: () => null
        }
      }
    },
    {
      // como se ha sentido desde la ultima sesion
      title: 'Escalas VAS',
      fields: {
        Valencia: vasDinamica(
          '1. ¿Qué tan negativa o positiva es la emoción que ha predominado desde la última sesión hasta ahora?',
          '-100 = Negativa · 0 = Neutra · 100 = Positiva'
        ),
        Intensidad: vasDinamica(
          '2. Esa emoción predominante, ¿qué tan activadora/enérgica es?',
          '-100 = Pasiva · 0 = Neutra · 100 = Activa'
        )
      }
    },
    {
      // item 9 del BDI-II . Aqui no use itemPOMS porque las
      // opciones son otras, pero funciona igual: solo sale de la sesion 2 a la 29.
      title: 'BDI-II',
      description:
        'Escoge la opción que más se acerque a los pensamientos predominantes que has tenido desde la última sesión hasta ahora.',
      fields: {
        BDI9: {
          kind: 'dynamic',
          deps: ['Sesion'],
          render: (data) =>
            aplicaPOMS(data.Sesion)
              ? {
                  kind: 'number',
                  variant: 'radio',
                  label: 'pensamientos Suicidas',
                  options: {
                    0: 'No tengo ningún pensamiento de matarme.',
                    1: 'He tenido pensamientos de matarme, pero no lo haría.',
                    2: 'Me gustaría matarme.',
                    3: 'Me mataría si tuviera la oportunidad.'
                  }
                }
              : null
        }
      }
    },
    {
      // estas salen en todas las sesiones
      title: 'Hábitos de escucha musical',
      fields: {
        HM1_Tiempo_escucha: {
          kind: 'number',
          variant: 'radio',
          label: '1. Desde la última sesión hasta hoy, ¿cuánto tiempo dedicaste a escuchar música?',
          options: {
            0: 'Casi nada, escucho música muy poco.',
            1: 'Solo un rato breve, en momentos específicos del día.',
            2: 'Una cantidad moderada, lo suficiente para relajarme o entretenerme.',
            3: 'Gran parte del día, es una actividad frecuente para mí.',
            4: 'Casi todo el día, siempre tengo música de fondo o como actividad principal.'
          }
        },
        // es input (se escribe el numero)
        HM2_Horas_dia: {
          kind: 'number',
          variant: 'input',
          label:
            '2. Desde la última sesión hasta el día de hoy, en promedio, ¿cuántas horas al día has escuchado música?',
          description: 'De 0 a 24, en pasos de 0.5'
        },
        HM3_Aporte_animo: {
          kind: 'number',
          variant: 'radio',
          label:
            '3. Desde la última sesión hasta hoy, ¿en qué medida el escuchar música ha contribuido a mejorar tu estado de ánimo?',
          options: { 0: 'Nada', 1: 'Poco', 2: 'Moderadamente', 3: 'Bastante', 4: 'Mucho' }
        }
      }
    },
    {
      // se contesta despues de la estimulacion
      title: 'Evaluación de Estímulos',
      description: 'Responder después de la estimulación, cuando el aplicador lo indique.',
      fields: {
        Stim_Valencia: vas(
          '1. ¿Qué tan negativa o positiva fue la emoción que te produjo la música o el sonido que escuchaste durante la estimulación?',
          '-100 = Muy Negativa · 0 = Neutra · 100 = Muy Positiva'
        ),
        Stim_Activacion: vas(
          '2. Esa emoción que sentiste, ¿qué tan activadora/enérgica fue?',
          '-100 = Pasiva · 0 = Neutra · 100 = Activa'
        ),
        Stim_Placer: vas(
          '3. ¿Qué tan placentera fue la música o el sonido que escuchaste durante la estimulación?',
          '-100 = Nada Placentera · 0 = Neutra · 100 = Muy Placentera'
        ),
        Stim_Chills: {
          kind: 'number',
          variant: 'input',
          label:
            '4. ¿En cuántas ocasiones se te puso la "piel de gallina" (se te erizó/enchinó la piel) a causa del sonido o de la música?',
          description: 'Número entero de 0 a 100'
        },
        Stim_Involucramiento: {
          kind: 'number',
          variant: 'radio',
          label:
            '5. Durante la escucha del sonido o de la música, sentí que me involucré tanto en la experiencia que por momentos dejé de prestar atención a lo que ocurría a mi alrededor.',
          options: {
            0: 'Completamente en desacuerdo',
            1: 'En desacuerdo',
            2: 'Ni de acuerdo ni en desacuerdo',
            3: 'De acuerdo',
            4: 'Completamente de acuerdo'
          }
        },
        Dolor_Placer: vas(
          '6. ¿Qué tan dolorosa o placentera fue la sensación durante la estimulación?',
          '-100 = Muy Dolorosa · 0 = Neutra · 100 = Muy Placentera'
        ),
        Desagrado_Agradable: vas(
          '7. En general, ¿qué tan desagradable o agradable fue tu experiencia durante esta sesión de estimulación?',
          '-100 = Muy Desagradable · 0 = Neutra · 100 = Muy Agradable'
        ),
        Placebo: vas(
          '8. ¿En qué medida crees que este tratamiento te está ayudando a reducir los síntomas depresivos?',
          '-100 = En Nada · 0 = Neutra · 100 = En Gran Medida'
        ),
        // se guarda 'act' o 'sham' (Real o Simulada)
        Tipo_Estimulo: {
          kind: 'string',
          variant: 'radio',
          label: '9. ¿Qué tipo de estimulación consideras que recibiste durante esta sesión?',
          options: OPCIONES_TIPO
        }
      }
    },
    {
      // la contesta solo el aplicador
      title: 'Aplicador',
      description: 'No mostrar al participante',
      fields: {
        Placebo_Aplicador: vas(
          '1. ¿En qué medida crees que este tratamiento le está ayudando al paciente a reducir sus síntomas depresivos?',
          '-100 = En Nada · 0 = Neutra · 100 = En Gran Medida'
        ),
        Tipo_Estimulo_Aplicador: {
          kind: 'string',
          variant: 'radio',
          label: '2. ¿Qué tipo de estimulación consideras que recibió el paciente durante esta sesión?',
          options: OPCIONES_TIPO
        }
      }
    }
  ],
 
  // MEASURES: LO QUE SE EXPORTA
 
  // Lo que pongo aqui es lo que aparece en la tabla de resultados de ODC y en el
  // CSV al exportar. Si un campo no esta aqui, se guarda pero NO sale en el export.
  // En este orden salen las columnas (despues de las que ODC pone siempre:
  // groupID, subjectID, instrumentName, date, username, etc.).
  //   const    -> copia tal cual la respuesta del campo que dice ref
  //   computed -> calcula el valor con una funcion
  measures: {
    // sesion
    Aplicador: { kind: 'const', ref: 'Aplicador' },
    Sesion: { kind: 'const', ref: 'Sesion' },
    // POMS-D
    infeliz: { kind: 'const', ref: 'infeliz' },
    triste: { kind: 'const', ref: 'triste' },
    'desesperanzado(a)': { kind: 'const', ref: 'desesperanzado(a)' },
    'solo(a)': { kind: 'const', ref: 'solo(a)' },
    'melancólico(a)': { kind: 'const', ref: 'melancólico(a)' },
    // si viene del CSV usa ese valor, si no lo calcula
    Estado_deprimido: {
      kind: 'computed',
      label: 'Estado deprimido (suma POMS-D, 0–20)',
      value: (data) => data.Estado_deprimido ?? sumaPOMS(data)
    },
    // VAS y BDI
    Valencia: { kind: 'const', ref: 'Valencia' },
    Intensidad: { kind: 'const', ref: 'Intensidad' },
    BDI9: { kind: 'const', ref: 'BDI9' },
    // habitos musicales
    HM1_Tiempo_escucha: { kind: 'const', ref: 'HM1_Tiempo_escucha' },
    HM2_Horas_dia: { kind: 'const', ref: 'HM2_Horas_dia' },
    HM3_Aporte_animo: { kind: 'const', ref: 'HM3_Aporte_animo' },
    // estimulos
    Stim_Valencia: { kind: 'const', ref: 'Stim_Valencia' },
    Stim_Activacion: { kind: 'const', ref: 'Stim_Activacion' },
    Stim_Placer: { kind: 'const', ref: 'Stim_Placer' },
    Stim_Chills: { kind: 'const', ref: 'Stim_Chills' },
    Stim_Involucramiento: { kind: 'const', ref: 'Stim_Involucramiento' },
    Dolor_Placer: { kind: 'const', ref: 'Dolor_Placer' },
    Desagrado_Agradable: { kind: 'const', ref: 'Desagrado_Agradable' },
    Placebo: { kind: 'const', ref: 'Placebo' },
    Tipo_Estimulo: { kind: 'const', ref: 'Tipo_Estimulo' },
    // aplicador
    Placebo_Aplicador: { kind: 'const', ref: 'Placebo_Aplicador' },
    Tipo_Estimulo_Aplicador: { kind: 'const', ref: 'Tipo_Estimulo_Aplicador' }
  },

  // VALIDACION
  
  // ODC no deja guardar si algo no cumple estas reglas, ni capturando ni subiendo CSV.
  // Tambien de aqui saca ODC la plantilla para subir CSV (en este mismo orden).
  // .optional() = puede ir vacio. Los del POMS, VAS y BDI son opcionales porque en
  // la sesion 1 y 30 no se contestan; que sean obligatorios en las demas lo reviso
  // en el superRefine.
  validationSchema: z
    .object({
      Aplicador: z.string().min(1),
      Sesion: z.number().int().gte(1).lte(30),
      infeliz: LIKERT_0_4.optional(),
      triste: LIKERT_0_4.optional(),
      'desesperanzado(a)': LIKERT_0_4.optional(),
      'solo(a)': LIKERT_0_4.optional(),
      'melancólico(a)': LIKERT_0_4.optional(),
      Estado_deprimido: z.number().int().gte(0).lte(20).optional(),
      Valencia: VAS.optional(),
      Intensidad: VAS.optional(),
      BDI9: z.number().int().gte(0).lte(3).optional(),
      HM1_Tiempo_escucha: LIKERT_0_4,
      HM2_Horas_dia: z.number().gte(0).lte(24),
      HM3_Aporte_animo: LIKERT_0_4,
      Stim_Valencia: VAS,
      Stim_Activacion: VAS,
      Stim_Placer: VAS,
      Stim_Chills: z.number().int().gte(0).lte(100),
      Stim_Involucramiento: LIKERT_0_4,
      Dolor_Placer: VAS,
      Desagrado_Agradable: VAS,
      Placebo: VAS,
      Tipo_Estimulo: z.enum(['act', 'sham']),
      Placebo_Aplicador: VAS,
      Tipo_Estimulo_Aplicador: z.enum(['act', 'sham'])
    })
    // superRefine son revisiones extra que dependen de varios campos a la vez.
    // Cada ctx.addIssue marca un error en el campo que dice path, con ese mensaje.
    // (no se puede poner .refine en cada campo porque truena la plantilla del CSV)
    .superRefine((data, ctx) => {
      // horas en pasos de 0.5: si al multiplicar por 2 no da entero, esta mal (2.3 * 2 = 4.6)
      if (!Number.isInteger(data.HM2_Horas_dia * 2)) {
        ctx.addIssue({ code: 'custom', path: ['HM2_Horas_dia'], message: 'Debe ir en pasos de 0.5' });
      }
      // si suben Estado_deprimido tiene que dar lo mismo que la suma de los items
      const suma = sumaPOMS(data);
      if (data.Estado_deprimido !== undefined && suma !== undefined && data.Estado_deprimido !== suma) {
        ctx.addIssue({
          code: 'custom',
          path: ['Estado_deprimido'],
          message: `No coincide con la suma de los ítems POMS-D (${suma})`
        });
      }
      // de la sesion 2 a la 29 estos son obligatorios
      if (!aplicaPOMS(data.Sesion)) return;
      const obligatorios = [...CAMPOS_POMS, 'Valencia', 'Intensidad', 'BDI9'] as const;
      for (const campo of obligatorios) {
        if (data[campo] === undefined) {
          ctx.addIssue({ code: 'custom', path: [campo], message: 'Obligatorio en las sesiones 2 a 29' });
        }
      }
    })
});