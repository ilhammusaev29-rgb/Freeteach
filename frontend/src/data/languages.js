import pythonLessons from './python-lessons.json'
import javaLessons from './java-lessons.json'
import cppLessons from './cpp-lessons.json'

/*
 * card — оформление карточки в каталоге (сплошные заливки, без градиентов):
 *   bg — фон, fg — основной текст, sub — второстепенный текст, chip — плашки
 * bar — цвет полоски прогресса
 */
// Карточки курсов в одном нейтральном стиле: цвет языка несёт только его логотип
const CARD = { bg: 'bg-slate-900 border border-slate-800', fg: 'text-slate-100', sub: 'text-slate-400', chip: 'border-slate-800 text-slate-300' }

export const LANGUAGES = {
  python: {
    slug: 'python',
    name: 'Python',
    course: 'Python-разработчик с нуля',
    monaco: 'python',
    level: 'Для новичков',
    tagline: 'Простой синтаксис и огромная экосистема. Лучший первый язык: от print() до классов и модулей.',
    card: CARD,
    bar: 'bg-python',
    audience: 'Тем, кто никогда не программировал и хочет начать с самого понятного языка.',
    outcomes: [
      'Писать программы с вводом и выводом данных',
      'Работать с переменными, условиями и циклами',
      'Хранить данные в списках и словарях',
      'Разбивать код на функции',
      'Создавать классы и использовать наследование',
      'Обрабатывать ошибки, читать и записывать файлы',
    ],
    blockInfo: {
      'Основы': 'Синтаксис Python, переменные, ввод данных, условия, циклы, списки, словари и функции.',
      'ООП': 'Классы и объекты, наследование, инкапсуляция, полиморфизм, магические методы и исключения.',
      'Библиотеки': 'Встроенные модули, работа с файлами и модуль collections.',
      'Реальные кейсы': 'Бизнес-задачи из реальной разработки: обработка выгрузок и валидация данных — то, чему не учат на курсах.',
    },
    lessons: pythonLessons,
  },
  java: {
    slug: 'java',
    name: 'Java',
    course: 'Java-разработчик с нуля',
    monaco: 'java',
    level: 'Для новичков',
    tagline: 'Строгая типизация и ООП. Язык корпоративной разработки и Android-приложений.',
    card: CARD,
    bar: 'bg-java',
    audience: 'Тем, кто хочет в бэкенд-разработку или Android и готов к строгой типизации.',
    outcomes: [
      'Понимать устройство Java-программы и JDK',
      'Работать с примитивными типами, строками и массивами',
      'Получать данные от пользователя через Scanner',
      'Писать методы и перегружать их',
      'Проектировать классы: инкапсуляция, полиморфизм, интерфейсы',
      'Использовать коллекции, исключения и Stream API',
    ],
    blockInfo: {
      'Основы': 'Hello World, примитивные типы, Scanner, условия, циклы, массивы, строки и методы.',
      'ООП': 'Классы и объекты, геттеры и сеттеры, полиморфизм и интерфейсы.',
      'Библиотеки': 'Коллекции ArrayList и LinkedList, обработка исключений и Stream API.',
      'Реальные кейсы': 'Бизнес-задачи из реальной разработки: обработка выгрузок и валидация данных — то, чему не учат на курсах.',
    },
    lessons: javaLessons,
  },
  cpp: {
    slug: 'cpp',
    name: 'C++',
    course: 'Программирование на C++',
    monaco: 'cpp',
    level: 'Базовый уровень',
    tagline: 'Скорость и контроль над памятью. Игры, системное ПО и олимпиадное программирование.',
    card: CARD,
    bar: 'bg-cpp',
    audience: 'Тем, кто хочет понимать, как программа работает с памятью, и готовится к олимпиадам или геймдеву.',
    outcomes: [
      'Писать программы с вводом через cin и выводом через cout',
      'Использовать условия, циклы и массивы',
      'Создавать функции и прототипы',
      'Понимать разницу между ссылками и указателями',
      'Строить классы с конструкторами, наследованием и виртуальными методами',
      'Пользоваться STL: vector, set и алгоритмами сортировки',
    ],
    blockInfo: {
      'Основы': 'Первая программа, типы данных, ввод, условия, циклы, массивы, функции, ссылки и указатели.',
      'ООП': 'Классы, конструкторы и деструкторы, наследование и виртуальные методы.',
      'Стандартная библиотека': 'Контейнеры vector, set и multiset, алгоритмы сортировки и лямбды.',
      'Реальные кейсы': 'Бизнес-задачи из реальной разработки: обработка выгрузок и валидация данных — то, чему не учат на курсах.',
    },
    lessons: cppLessons,
  },
}

export const LANGUAGE_LIST = Object.values(LANGUAGES)

export function getLanguage(slug) {
  return LANGUAGES[slug] ?? null
}

export function getLesson(slug, lessonId) {
  const lang = getLanguage(slug)
  if (!lang) return null
  return lang.lessons.find((l) => String(l.id) === String(lessonId)) ?? null
}

/** Минуты → «4 ч 21 мин» */
export function formatMinutes(total) {
  const h = Math.floor(total / 60)
  const m = total % 60
  return h ? `${h} ч${m ? ` ${m} мин` : ''}` : `${m} мин`
}

/** Суммарная длительность видео курса или списка уроков */
export function courseDuration(langOrLessons) {
  const lessons = Array.isArray(langOrLessons) ? langOrLessons : langOrLessons.lessons
  return formatMinutes(lessons.reduce((s, l) => s + (l.videoMinutes || 0), 0))
}

/** Склонение: plural(5, ['урок', 'урока', 'уроков']) */
export function plural(n, [one, few, many]) {
  const m10 = n % 10
  const m100 = n % 100
  if (m10 === 1 && m100 !== 11) return one
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few
  return many
}

/** Группирует уроки по блокам с сохранением порядка */
export function groupByBlock(lessons) {
  const blocks = []
  for (const lesson of lessons) {
    let block = blocks.find((b) => b.name === lesson.block)
    if (!block) {
      block = { name: lesson.block, lessons: [] }
      blocks.push(block)
    }
    block.lessons.push(lesson)
  }
  return blocks
}
