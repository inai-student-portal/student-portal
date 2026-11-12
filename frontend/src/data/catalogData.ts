// src/data/catalogData.ts

export interface Instructor {
    name: string;
    position: string;
    email: string;
    avatarUrl?: string;
}

export interface CourseDetails {
    id: string;
    title: string;
    shortDescription: string;
    credits: number | null;
    isPlaceholder?: boolean;
    contactHours: number | null;
    independentHours: number | null;
    semesters: string;
    language: string;
    finalLevel?: string;
    controlForm: string;
    aboutCourse: string[];
    instructor: Instructor;
}

export const directions = [
    'Программные технологии',
    'Прикладной анализ данных',
    'Веб-информатика',
    'Финансовый инжиниринг'
];

// Вспомогательная функция для быстрого создания базовых карточек предметов
const createCourseStub = (id: string, title: string): CourseDetails => ({
    id,
    title,
    shortDescription: 'Официальные сведения о дисциплине пока не опубликованы.',
    isPlaceholder: true,
    credits: null,
    contactHours: null,
    independentHours: null,
    semesters: 'Не опубликовано',
    language: 'Не опубликовано',
    controlForm: 'Не опубликовано',
    aboutCourse: ['Программа дисциплины и данные о преподавателе требуют подтверждения института.'],
    instructor: {
        name: 'Не опубликовано',
        position: '',
        email: ''
    }
});

// База данных всех курсов
export const coursesData: Record<string, CourseDetails> = {
    // Детально заполненные курсы (как пример)
    'german-1': {
        id: 'german-1',
        title: 'Немецкий язык 1',
        shortDescription: 'Вводный курс немецкого языка. За два семестра студент проходит путь от нуля до уровня А2 и получает базу для академического общения с партнерскими вузами Германии.',
        credits: 5,
        contactHours: 90,
        independentHours: 60,
        semesters: '1',
        language: 'Русский/немецкий',
        finalLevel: 'A1',
        controlForm: 'Экзамен',
        aboutCourse: [
            'Курс построен по коммуникативному методу: каждое занятие — это живая практика речи, чтения и письма на немецком.'
        ],
        instructor: {
            name: 'Сарымсакова Аэлита Женишевна',
            position: 'Преподаватель немецкого языка',
            email: 'rector@inai.kg',
            avatarUrl: ''
        }
    },
    'english-1': createCourseStub('english-1', 'Английский язык 1'),

    // 1 курс
    'german-2': createCourseStub('german-2', 'Немецкий язык 2'),
    'english-2': createCourseStub('english-2', 'Английский язык 2'),
    'math-1': createCourseStub('math-1', 'Математика 1'),
    'math-2': createCourseStub('math-2', 'Математика 2 (Анализ)'),
    'programming-1': createCourseStub('programming-1', 'Языки программирования 1'),
    'programming-2': createCourseStub('programming-2', 'Языки программирования 2'),
    'hci': createCourseStub('hci', 'Взаимодействие человека с компьютером'),
    'math-logic': createCourseStub('math-logic', 'Математическая логика'),
    'algorithms': createCourseStub('algorithms', 'Алгоритмы и структуры данных'),
    'software-engineering': createCourseStub('software-engineering', 'Инженерия программного обеспечения'),
    'data-science-1': createCourseStub('data-science-1', 'Наука о данных 1'),
    'data-science-2': createCourseStub('data-science-2', 'Наука о данных 2'),

    // 2 курс
    'german-3': createCourseStub('german-3', 'Немецкий язык 3'),
    'german-4': createCourseStub('german-4', 'Немецкий язык 4'),
    'applied-math': createCourseStub('applied-math', 'Прикладная математика'),
    'db-1': createCourseStub('db-1', 'База данных 1'),
    'db-2': createCourseStub('db-2', 'База данных 2'),
    'programming-3': createCourseStub('programming-3', 'Языки программирования 3'),
    'networks': createCourseStub('networks', 'Компьютерные сети и телекоммуникации'),
    'web-tech': createCourseStub('web-tech', 'Веб-технологии'),
    'oop': createCourseStub('oop', 'ООП'),
    'mobile-dev': createCourseStub('mobile-dev', 'Разработка мобильных приложений'),
    'os-arch': createCourseStub('os-arch', 'Операционные системы и комп архитектура'),
    'comp-graphics': createCourseStub('comp-graphics', 'Компьютерная графика'),
    'web-programming': createCourseStub('web-programming', 'Веб программирование'),
    'data-science-3': createCourseStub('data-science-3', 'Наука о данных 3'),
    'data-science-4': createCourseStub('data-science-4', 'Наука о данных 4'),
    'data-science-5': createCourseStub('data-science-5', 'Наука о данных 5'),
    'numerical-methods': createCourseStub('numerical-methods', 'Численные методы'),
    'stat-learning': createCourseStub('stat-learning', 'Статистическое обучение'),
    'image-processing': createCourseStub('image-processing', 'Обработка изображения'),

    // 3 курс
    'german-5': createCourseStub('german-5', 'Немецкий язык 5'),
    'german-6': createCourseStub('german-6', 'Немецкий язык 6'),
    'app-systems': createCourseStub('app-systems', 'Системы приложений'),
    'system-programming': createCourseStub('system-programming', 'Системное программирование'),
    'big-data': createCourseStub('big-data', 'Введение в большие данные'),
    'ai': createCourseStub('ai', 'Искусственный интеллект'),
    'oos-dev': createCourseStub('oos-dev', 'Разработка объектно-ориентированных систем'),
    'research-tools': createCourseStub('research-tools', 'Инструменты научно-исследовательских работ'),
    'it-security': createCourseStub('it-security', 'IT безопасность'),
    'distributed-apps': createCourseStub('distributed-apps', 'Разработка распределенных приложений'),
    'machine-learning': createCourseStub('machine-learning', 'Машинное обучение'),
    'theoretical-cs': createCourseStub('theoretical-cs', 'Теоретическая информатика'),
    'cms': createCourseStub('cms', 'Система управления контентом'),
    'mobile-ui': createCourseStub('mobile-ui', 'Разработка пользовательских интерфейсов смартфонов'),
    'web-server-management': createCourseStub('web-server-management', 'Управление веб-серверами'),

    // 4 курс (общие предметы)
    'kyrgyz-lang': createCourseStub('kyrgyz-lang', 'Кыргызский язык и литература'),
    'manas': createCourseStub('manas', 'Манасоведение'),
    'kyrgyz-geo': createCourseStub('kyrgyz-geo', 'География Кыргызстана'),
    'kyrgyz-history': createCourseStub('kyrgyz-history', 'История Кыргызстана'),
    'entrepreneurship': createCourseStub('entrepreneurship', 'Основы предпринимательства'),
    'practice-1': createCourseStub('practice-1', 'Производственная практика 1'),
    'practice-2': createCourseStub('practice-2', 'Производственная практика 2'),
    'diploma': createCourseStub('diploma', 'Дипломный проект бакалавриата'),
};

// Общие предметы 4 курса для переиспользования
const commonYear4 = [
    "kyrgyz-lang", "manas", "kyrgyz-geo", "kyrgyz-history", "entrepreneurship",
    "practice-1", "practice-2", "diploma"
];

// Структура каталога по направлениям (семестры объединены по курсам)
export const catalogsByDirection: Record<string, Record<string, string[]>> = {
    'Программные технологии': {
        "1 КУРС": [
            "german-1", "english-1", "math-1", "programming-1", "hci", "math-logic",
            "german-2", "english-2", "math-2", "programming-2", "algorithms", "software-engineering"
        ],
        "2 КУРС": [
            "german-3", "applied-math", "db-1", "programming-3", "networks", "web-tech",
            "german-4", "oop", "db-2", "mobile-dev", "os-arch", "comp-graphics"
        ],
        "3 КУРС": [
            "german-5", "app-systems", "system-programming", "big-data", "ai", "oos-dev",
            "german-6", "research-tools", "it-security", "distributed-apps", "machine-learning", "theoretical-cs"
        ],
        "4 КУРС": commonYear4
    },
    'Веб-информатика': {
        "1 КУРС": [
            "german-1", "english-1", "math-1", "programming-1", "hci", "math-logic",
            "german-2", "english-2", "math-2", "programming-2", "algorithms", "software-engineering"
        ],
        "2 КУРС": [
            "german-3", "applied-math", "db-1", "programming-3", "networks", "web-tech",
            "german-4", "oop", "db-2", "mobile-dev", "os-arch", "web-programming"
        ],
        "3 КУРС": [
            "german-5", "app-systems", "cms", "big-data", "ai", "mobile-ui",
            "german-6", "research-tools", "it-security", "distributed-apps", "machine-learning", "web-server-management"
        ],
        "4 КУРС": commonYear4
    },
    'Прикладной анализ данных': {
        "1 КУРС": [
            "german-1", "english-1", "math-1", "data-science-1",
            "german-2", "english-2", "math-2", "data-science-2"
        ],
        "2 КУРС": [
            "german-3", "data-science-3", "db-1", "numerical-methods", "data-science-4",
            "german-4", "algorithms", "data-science-5", "stat-learning", "image-processing"
        ],
        // 3 курс для ПАД не был предоставлен в списке, оставляем пустым или добавляем по мере появления
        "3 КУРС": [],
        "4 КУРС": commonYear4
    },
    'Финансовый инжиниринг': {
        "1 КУРС": [],
        "2 КУРС": [],
        "3 КУРС": [],
        "4 КУРС": [],
    }
};

// Функция для получения названия
export const getCourseTitleById = (id: string): string => {
    return coursesData[id]?.title || id;
};