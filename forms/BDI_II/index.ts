// BDI-II: Inventario de Depresión de Beck
//
// Pasé a ODC el HTML que el laboratorio llama BDI-II. Son 21 grupos de 4 afirmaciones, en la versión
// estandarizada para población mexicana de Jurado, Méndez y Villegas (1998). En cada grupo el participante
// elige la afirmación que mejor lo describe en las últimas dos semanas (0 a 3). La suma da el puntaje total
// (0 a 63), que se clasifica en depresión mínima, leve, moderada o severa.
//
// Nota para quien use este instrumento: el laboratorio lo llama BDI-II, pero por su contenido corresponde
// al BDI original en la versión mexicana de Jurado et al. (1998). Tiene los ítems de imagen corporal,
// inhibición laboral, pérdida de peso y preocupación somática, y los puntos de corte de esa versión.
// Lo dejé tal cual lo usa el laboratorio; si se compara con estudios que usaron el BDI-II, hay que tenerlo en cuenta.
//
// Sobre los idiomas: ODC solo acepta 'en' y 'fr'. Como quería que el primer idioma fuera
// el español, usé 'en' para el español y 'fr' para el inglés. Si la interfaz de ODC está
// en "English" el instrumento se ve en español, y si está en "Français" se ve en inglés.

import { defineInstrument } from '/runtime/v1/@opendatacapture/runtime-core';
import { z } from '/runtime/v1/zod@3.x/v4';

// Mensaje que se muestra cuando falta una respuesta. Lo puse en los dos idiomas porque la validación
// no sabe en qué idioma se está mostrando el instrumento.
const OBLIGATORIO = 'Campo obligatorio / Required field';

// Si un campo ya tiene un error (por ejemplo, un número fuera de rango), no le agrego también
// el de "obligatorio", para que no aparezcan dos mensajes en el mismo campo.
const yaTieneError = (ctx: z.RefinementCtx, campo: string) =>
  ctx.issues.some((error) => error.path?.[0] === campo);

// Nombres de columna de los 21 grupos. Dejé los mismos que usa el laboratorio en sus CSV
// (Item_1 a Item_21) para que los datos que ya tienen se puedan importar sin renombrar nada.
const ITEMS = Array.from({ length: 21 }, (_, i) => `Item_${i + 1}`);

type Opciones = { 0: string; 1: string; 2: string; 3: string };

// Con esta función armo cada grupo de afirmaciones. Como en el HTML original, el participante
// solo ve el número del grupo y no el tema, para no influir en su respuesta.
const grupoBDI = (numero: string, opciones: { en: Opciones; fr: Opciones }) => ({
  kind: 'number' as const,
  variant: 'radio' as const,
  label: { en: numero, fr: numero },
  options: opciones
});

// Suma los 21 grupos. Si falta alguno, no calculo nada para no dar un puntaje incompleto.
const sumaBDI = (data: { [key: string]: unknown }) => {
  const valores = ITEMS.map((item) => data[item]);
  if (valores.some((valor) => typeof valor !== 'number')) return undefined;
  return (valores as number[]).reduce((total, valor) => total + valor, 0);
};

// Clasifica el puntaje con los mismos puntos de corte del HTML original
// (0–9 mínima, 10–16 leve, 17–29 moderada, 30–63 severa). Los dejé sin acentos para el CSV.
const nivelBDI = (total: number | undefined) => {
  if (total === undefined) return undefined;
  if (total <= 9) return 'Minima';
  if (total <= 16) return 'Leve';
  if (total <= 29) return 'Moderada';
  return 'Severa';
};

// Quita acentos, para que los datos viejos del laboratorio (que traen "Mínima") se acepten igual
const sinAcentos = (texto: string) => texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '');

// Limpia la etapa: quita espacios y la pasa a mayúsculas ("t 1" queda "T1").
// Lo hago al exportar (en measures) y no en la validación, porque ODC no puede armar
// la plantilla de importación si la validación transforma los datos.
const limpiarEtapa = (etapa: string | undefined) => etapa?.replace(/\s+/g, '').toUpperCase() || undefined;

// Estos campos nunca se muestran en el formulario: al capturar en ODC se calculan solos.
// Los dejé declarados porque los CSV que ya tiene el laboratorio (del HTML original) traen
// estas columnas, y ODC solo acepta al importar las columnas que el instrumento declara.
const campoOculto = { kind: 'dynamic' as const, deps: ['Sesion'] as const, render: () => null };

const RESPUESTA_0_3 = z.number().int().gte(0).lte(3);

export default defineInstrument({
  kind: 'FORM',
  language: ['en', 'fr'],
  tags: {
    en: ['Depresión', 'BDI', 'Autoreporte'],
    fr: ['Depression', 'BDI', 'Self-report']
  },
  internal: {
    name: 'BDI_II',
    edition: 1
  },
  details: {
    title: {
      en: 'Inventario de Depresión de Beck (BDI-II)',
      fr: 'Beck Depression Inventory (BDI-II)'
    },
    description: {
      en: 'Evalúa la intensidad de los síntomas de depresión que ha tenido el participante durante las últimas dos semanas, con 21 grupos de afirmaciones del Inventario de Depresión de Beck en su versión estandarizada para población mexicana (Jurado, Méndez y Villegas, 1998). Cada grupo se califica de 0 a 3 y la suma da un puntaje de 0 a 63, que se clasifica en depresión mínima, leve, moderada o severa. Es útil cuando quieres conocer el nivel de depresión del participante.',
      fr: "Assesses the intensity of the depressive symptoms the participant has experienced during the last two weeks, using 21 groups of statements from the Beck Depression Inventory in its version standardized for the Mexican population (Jurado, Méndez and Villegas, 1998). Each group is rated from 0 to 3, and their sum gives a score from 0 to 63, classified as minimal, mild, moderate or severe depression. Useful when you want to know the participant's level of depression."
    },
    authors: ['Aaron T. Beck', 'Samuel Jurado Cárdenas', 'Lourdes Méndez Salvatore', 'Enedina Villegas Hernández'],
    license: 'UNLICENSED'
  },
  clientDetails: {
    title: {
      en: 'Inventario de Depresión de Beck (BDI-II)',
      fr: 'Beck Depression Inventory (BDI-II)'
    },
    estimatedDuration: 10,
    instructions: {
      en: [
        'A continuación encontrarás 21 grupos de afirmaciones sobre cómo te has sentido. No hay respuestas correctas ni incorrectas; contesta con sinceridad.'
      ],
      fr: [
        'You will find 21 groups of statements about how you have been feeling. There are no right or wrong answers; please answer honestly.'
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
    // Segundo bloque: lo contesta el participante
    {
      title: { en: 'Cómo te has sentido', fr: 'How you have been feeling' },
      description: {
        en: 'Este cuestionario consta de 21 grupos de afirmaciones. Por favor, lee con atención cada uno de ellos cuidadosamente. Luego elige una de cada grupo, la que mejor describa el modo como te has sentido las últimas dos semanas, incluyendo el día de hoy. Asegúrate de leer todas las oraciones de cada grupo antes de hacer tu elección. Si varios enunciados de un mismo grupo te parecen igualmente apropiados, de entre ellos, marca el que se encuentre más abajo de la lista.',
        fr: 'This questionnaire consists of 21 groups of statements. Please read each one carefully. Then choose one statement from each group, the one that best describes how you have been feeling during the last two weeks, including today. Make sure you read all the statements in each group before making your choice. If several statements in a group seem equally appropriate, choose the one that is lowest on the list.'
      },
      fields: {
        Item_1: grupoBDI('1.', {
          en: { 0: 'Yo no me siento triste', 1: 'Me siento triste', 2: 'Me siento triste todo el tiempo y no puedo evitarlo', 3: 'Estoy tan triste o infeliz que no puedo soportarlo' },
          fr: { 0: 'I do not feel sad', 1: 'I feel sad', 2: 'I am sad all the time and I can\'t snap out of it', 3: 'I am so sad or unhappy that I can\'t stand it' }
        }),
        Item_2: grupoBDI('2.', {
          en: { 0: 'En general no me siento descorazonado(a) por el futuro', 1: 'Me siento descorazonado(a) por mi futuro', 2: 'Siento que no tengo nada que esperar del futuro', 3: 'Siento que el futuro no tiene esperanza y que las cosas no pueden mejorar' },
          fr: { 0: 'In general I am not discouraged about the future', 1: 'I feel discouraged about my future', 2: 'I feel I have nothing to look forward to', 3: 'I feel the future is hopeless and that things cannot improve' }
        }),
        Item_3: grupoBDI('3.', {
          en: { 0: 'Yo no me siento como un(a) fracasado(a)', 1: 'Siento que he fracasado más que las personas en general', 2: 'Al repasar lo que he vivido, todo lo que veo son muchos fracasos', 3: 'Siento que soy un(a) completo(a) fracasado(a) como persona' },
          fr: { 0: 'I do not feel like a failure', 1: 'I feel I have failed more than people in general', 2: 'As I look back on my life, all I can see is a lot of failures', 3: 'I feel I am a complete failure as a person' }
        }),
        Item_4: grupoBDI('4.', {
          en: { 0: 'Obtengo tanta satisfacción de las cosas como solía hacerlo', 1: 'Yo no disfruto de las cosas de la manera como solía hacerlo', 2: 'Ya no obtengo verdadera satisfacción de nada', 3: 'Estoy insatisfecho(a) o aburrido(a) con todo' },
          fr: { 0: 'I get as much satisfaction out of things as I used to', 1: 'I don\'t enjoy things the way I used to', 2: 'I don\'t get real satisfaction out of anything anymore', 3: 'I am dissatisfied or bored with everything' }
        }),
        Item_5: grupoBDI('5.', {
          en: { 0: 'En realidad yo no me siento culpable', 1: 'Me siento culpable una gran parte del tiempo', 2: 'Me siento culpable la mayor parte del tiempo', 3: 'Me siento culpable todo el tiempo' },
          fr: { 0: 'I don\'t feel particularly guilty', 1: 'I feel guilty a good part of the time', 2: 'I feel guilty most of the time', 3: 'I feel guilty all of the time' }
        }),
        Item_6: grupoBDI('6.', {
          en: { 0: 'Yo no me siento que esté siendo castigado(a)', 1: 'Siento que podría ser castigado(a)', 2: 'Espero ser castigado(a)', 3: 'Siento que he sido castigado(a)' },
          fr: { 0: 'I don\'t feel I am being punished', 1: 'I feel I may be punished', 2: 'I expect to be punished', 3: 'I feel I have been punished' }
        }),
        Item_7: grupoBDI('7.', {
          en: { 0: 'Yo no me siento desilusionado(a) de mí mismo(a)', 1: 'Estoy desilusionado(a) de mí mismo(a)', 2: 'Estoy disgustado(a) conmigo mismo(a)', 3: 'Me odio' },
          fr: { 0: 'I don\'t feel disappointed in myself', 1: 'I am disappointed in myself', 2: 'I am disgusted with myself', 3: 'I hate myself' }
        }),
        Item_8: grupoBDI('8.', {
          en: { 0: 'Yo no me siento que sea peor que otras personas', 1: 'Me critico a mí mismo(a) por mis debilidades o errores', 2: 'Me culpo todo el tiempo por mis fallas', 3: 'Me culpo por todo lo malo que sucede' },
          fr: { 0: 'I don\'t feel I am any worse than other people', 1: 'I criticize myself for my weaknesses or mistakes', 2: 'I blame myself all the time for my faults', 3: 'I blame myself for everything bad that happens' }
        }),
        Item_9: grupoBDI('9.', {
          en: { 0: 'Yo no tengo pensamientos suicidas', 1: 'Tengo pensamientos suicidas pero no los llevaría a cabo', 2: 'Me gustaría suicidarme', 3: 'Me suicidaría si tuviera la oportunidad' },
          fr: { 0: 'I don\'t have any thoughts of killing myself', 1: 'I have thoughts of killing myself, but I would not carry them out', 2: 'I would like to kill myself', 3: 'I would kill myself if I had the chance' }
        }),
        Item_10: grupoBDI('10.', {
          en: { 0: 'Yo no lloro más de lo usual', 1: 'Lloro más ahora de lo que solía hacerlo', 2: 'Actualmente lloro todo el tiempo', 3: 'Antes podía llorar, pero ahora no lo puedo hacer a pesar de que lo deseo' },
          fr: { 0: 'I don\'t cry any more than usual', 1: 'I cry more now than I used to', 2: 'I cry all the time now', 3: 'I used to be able to cry, but now I can\'t cry even though I want to' }
        }),
        Item_11: grupoBDI('11.', {
          en: { 0: 'Yo no estoy más irritable de lo que solía estar', 1: 'Me enojo o irrito más fácilmente que antes', 2: 'Me siento irritado(a) todo el tiempo', 3: 'Ya no me irrito de las cosas por las que solía hacerlo' },
          fr: { 0: 'I am no more irritated than I ever was', 1: 'I get annoyed or irritated more easily than I used to', 2: 'I feel irritated all the time', 3: 'I don\'t get irritated at all by the things that used to irritate me' }
        }),
        Item_12: grupoBDI('12.', {
          en: { 0: 'Yo no he perdido el interés en la gente', 1: 'Estoy menos interesado(a) en la gente de lo que solía estar', 2: 'He perdido en gran medida el interés en la gente', 3: 'He perdido todo el interés en la gente' },
          fr: { 0: 'I have not lost interest in other people', 1: 'I am less interested in other people than I used to be', 2: 'I have lost most of my interest in other people', 3: 'I have lost all of my interest in other people' }
        }),
        Item_13: grupoBDI('13.', {
          en: { 0: 'Tomo decisiones tan bien como siempre lo he hecho', 1: 'Pospongo tomar decisiones más que antes', 2: 'Tengo más dificultad en tomar decisiones que antes', 3: 'Ya no puedo tomar decisiones' },
          fr: { 0: 'I make decisions about as well as I ever could', 1: 'I put off making decisions more than I used to', 2: 'I have greater difficulty in making decisions than before', 3: 'I can\'t make decisions at all anymore' }
        }),
        Item_14: grupoBDI('14.', {
          en: { 0: 'Yo no siento que me vea peor de como me veía', 1: 'Estoy preocupado(a) de verme viejo(a) o poco atractivo(a)', 2: 'Siento que hay cambios permanentes en mi apariencia que me hacen ver poco atractivo(a)', 3: 'Creo que me veo feo(a)' },
          fr: { 0: 'I don\'t feel I look any worse than I used to', 1: 'I am worried that I am looking old or unattractive', 2: 'I feel there are permanent changes in my appearance that make me look unattractive', 3: 'I believe that I look ugly' }
        }),
        Item_15: grupoBDI('15.', {
          en: { 0: 'Puedo trabajar tan bien como antes', 1: 'Requiero de más esfuerzo para iniciar algo', 2: 'Tengo que obligarme para hacer algo', 3: 'Yo no puedo hacer ningún trabajo' },
          fr: { 0: 'I can work about as well as before', 1: 'It takes extra effort to get started at doing something', 2: 'I have to push myself very hard to do anything', 3: 'I can\'t do any work at all' }
        }),
        Item_16: grupoBDI('16.', {
          en: { 0: 'Puedo dormir tan bien como antes', 1: 'Ya no duermo tan bien como solía hacerlo', 2: 'Me despierto una o dos horas más temprano de lo normal y me cuesta trabajo volverme a dormir', 3: 'Me despierto muchas horas antes de lo que solía hacerlo y no me puedo volver a dormir' },
          fr: { 0: 'I can sleep as well as usual', 1: 'I don\'t sleep as well as I used to', 2: 'I wake up 1–2 hours earlier than usual and find it hard to get back to sleep', 3: 'I wake up several hours earlier than I used to and cannot get back to sleep' }
        }),
        Item_17: grupoBDI('17.', {
          en: { 0: 'Yo no me canso más de lo habitual', 1: 'Me canso más fácilmente de lo que solía hacerlo', 2: 'Con cualquier cosa que haga me canso', 3: 'Estoy muy cansado(a) para hacer cualquier cosa' },
          fr: { 0: 'I don\'t get more tired than usual', 1: 'I get tired more easily than I used to', 2: 'I get tired from doing almost anything', 3: 'I am too tired to do anything' }
        }),
        Item_18: grupoBDI('18.', {
          en: { 0: 'Mi apetito no es peor de lo habitual', 1: 'Mi apetito no es tan bueno como solía serlo', 2: 'Mi apetito está muy mal ahora', 3: 'No tengo apetito de nada' },
          fr: { 0: 'My appetite is no worse than usual', 1: 'My appetite is not as good as it used to be', 2: 'My appetite is much worse now', 3: 'I have no appetite at all anymore' }
        }),
        Item_19: grupoBDI('19.', {
          en: { 0: 'Yo no he perdido mucho peso últimamente', 1: 'He perdido más de dos kilogramos', 2: 'He perdido más de cinco kilogramos', 3: 'He perdido más de ocho kilogramos' },
          fr: { 0: 'I haven\'t lost much weight lately', 1: 'I have lost more than two kilograms', 2: 'I have lost more than five kilograms', 3: 'I have lost more than eight kilograms' }
        }),
        Item_20: grupoBDI('20.', {
          en: { 0: 'Yo no estoy más preocupado(a) de mi salud que antes', 1: 'Estoy preocupado(a) acerca de problemas físicos como dolores, malestar estomacal o constipación', 2: 'Estoy muy preocupado(a) por problemas físicos y es difícil pensar en algo más', 3: 'Estoy tan preocupado(a) por mis problemas físicos que no puedo pensar en ninguna otra cosa' },
          fr: { 0: 'I am no more worried about my health than usual', 1: 'I am worried about physical problems like aches, upset stomach or constipation', 2: 'I am very worried about physical problems and it\'s hard to think of much else', 3: 'I am so worried about my physical problems that I cannot think of anything else' }
        }),
        Item_21: grupoBDI('21.', {
          en: { 0: 'Yo no he notado ningún cambio reciente en mi interés por el sexo', 1: 'Estoy menos interesado(a) en el sexo de lo que estaba', 2: 'Estoy mucho menos interesado(a) en el sexo ahora', 3: 'He perdido completamente el interés por el sexo' },
          fr: { 0: 'I have not noticed any recent change in my interest in sex', 1: 'I am less interested in sex than I used to be', 2: 'I am much less interested in sex now', 3: 'I have lost interest in sex completely' }
        }),
        Puntaje_Total: campoOculto,
        Nivel_Sintomatologia: campoOculto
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
    Item_1: { kind: 'const', ref: 'Item_1', label: { en: 'Grupo 1 (0–3)', fr: 'Group 1 (0–3)' } },
    Item_2: { kind: 'const', ref: 'Item_2', label: { en: 'Grupo 2 (0–3)', fr: 'Group 2 (0–3)' } },
    Item_3: { kind: 'const', ref: 'Item_3', label: { en: 'Grupo 3 (0–3)', fr: 'Group 3 (0–3)' } },
    Item_4: { kind: 'const', ref: 'Item_4', label: { en: 'Grupo 4 (0–3)', fr: 'Group 4 (0–3)' } },
    Item_5: { kind: 'const', ref: 'Item_5', label: { en: 'Grupo 5 (0–3)', fr: 'Group 5 (0–3)' } },
    Item_6: { kind: 'const', ref: 'Item_6', label: { en: 'Grupo 6 (0–3)', fr: 'Group 6 (0–3)' } },
    Item_7: { kind: 'const', ref: 'Item_7', label: { en: 'Grupo 7 (0–3)', fr: 'Group 7 (0–3)' } },
    Item_8: { kind: 'const', ref: 'Item_8', label: { en: 'Grupo 8 (0–3)', fr: 'Group 8 (0–3)' } },
    Item_9: { kind: 'const', ref: 'Item_9', label: { en: 'Grupo 9 (0–3)', fr: 'Group 9 (0–3)' } },
    Item_10: { kind: 'const', ref: 'Item_10', label: { en: 'Grupo 10 (0–3)', fr: 'Group 10 (0–3)' } },
    Item_11: { kind: 'const', ref: 'Item_11', label: { en: 'Grupo 11 (0–3)', fr: 'Group 11 (0–3)' } },
    Item_12: { kind: 'const', ref: 'Item_12', label: { en: 'Grupo 12 (0–3)', fr: 'Group 12 (0–3)' } },
    Item_13: { kind: 'const', ref: 'Item_13', label: { en: 'Grupo 13 (0–3)', fr: 'Group 13 (0–3)' } },
    Item_14: { kind: 'const', ref: 'Item_14', label: { en: 'Grupo 14 (0–3)', fr: 'Group 14 (0–3)' } },
    Item_15: { kind: 'const', ref: 'Item_15', label: { en: 'Grupo 15 (0–3)', fr: 'Group 15 (0–3)' } },
    Item_16: { kind: 'const', ref: 'Item_16', label: { en: 'Grupo 16 (0–3)', fr: 'Group 16 (0–3)' } },
    Item_17: { kind: 'const', ref: 'Item_17', label: { en: 'Grupo 17 (0–3)', fr: 'Group 17 (0–3)' } },
    Item_18: { kind: 'const', ref: 'Item_18', label: { en: 'Grupo 18 (0–3)', fr: 'Group 18 (0–3)' } },
    Item_19: { kind: 'const', ref: 'Item_19', label: { en: 'Grupo 19 (0–3)', fr: 'Group 19 (0–3)' } },
    Item_20: { kind: 'const', ref: 'Item_20', label: { en: 'Grupo 20 (0–3)', fr: 'Group 20 (0–3)' } },
    Item_21: { kind: 'const', ref: 'Item_21', label: { en: 'Grupo 21 (0–3)', fr: 'Group 21 (0–3)' } },
    // El puntaje y el nivel siempre los calculo a partir de los grupos. En los datos importados
    // la validación ya revisó que el valor que traían coincida, así que el resultado es el mismo.
    Puntaje_Total: {
      kind: 'computed',
      label: { en: 'Puntaje total (suma de los 21 grupos, 0–63)', fr: 'Total score (sum of the 21 groups, 0–63)' },
      value: (data) => sumaBDI(data)
    },
    Nivel_Sintomatologia: {
      kind: 'computed',
      label: {
        en: 'Nivel de sintomatología (Minima, Leve, Moderada, Severa)',
        fr: 'Symptom level (Minima = minimal, Leve = mild, Moderada = moderate, Severa = severe)'
      },
      value: (data) => nivelBDI(sumaBDI(data))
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
      Puntaje_Total: z.number().int().gte(0).lte(63).optional(),
      // Lo dejo como texto (y no como lista cerrada) para aceptar también "Mínima" con acento
      Nivel_Sintomatologia: z.string().optional()
    })
    .superRefine((data, ctx) => {
      // Aquí reviso que los 21 grupos tengan respuesta
      for (const item of ITEMS) {
        if (data[item as keyof typeof data] === undefined && !yaTieneError(ctx, item)) {
          ctx.addIssue({ code: 'custom', path: [item], message: OBLIGATORIO });
        }
      }
      // Si vienen el puntaje o el nivel (datos importados), reviso que coincidan con los grupos.
      // Así detecto filas donde se capturó mal la suma o la clasificación.
      const suma = sumaBDI(data);
      if (suma === undefined) return;
      if (data.Puntaje_Total !== undefined && data.Puntaje_Total !== suma && !yaTieneError(ctx, 'Puntaje_Total')) {
        ctx.addIssue({
          code: 'custom',
          path: ['Puntaje_Total'],
          message: `No coincide con la suma de los grupos (${suma}) / Does not match the sum of the groups (${suma})`
        });
      }
      const nivel = nivelBDI(suma);
      if (data.Nivel_Sintomatologia !== undefined && sinAcentos(data.Nivel_Sintomatologia.trim()) !== nivel) {
        ctx.addIssue({
          code: 'custom',
          path: ['Nivel_Sintomatologia'],
          message: `No coincide con el puntaje (${suma} = ${nivel}) / Does not match the score (${suma} = ${nivel})`
        });
      }
    })
});