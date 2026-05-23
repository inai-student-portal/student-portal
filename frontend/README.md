# INAI Student Portal - Frontend

Frontend приложение для студенческого портала ИНАИ / КГИПИ, построенное на Next.js.

## 🚀 Технологии

- **Next.js 14** - React фреймворк
- **TypeScript** - типизация
- **Mantine UI** - компонентная библиотека
- **Tailwind CSS** - стилизация
- **React Icons** - иконки

## 📋 Требования

- Node.js 18+ или Bun
- npm, yarn, pnpm или bun

## 🛠️ Установка и запуск

1. **Установите зависимости:**
   ```bash
   npm install
   # или
   yarn install
   # или
   pnpm install
   # или
   bun install
   ```

2. **Запустите dev сервер:**
   ```bash
   npm run dev
   # или
   yarn dev
   # или
   pnpm dev
   # или
   bun dev
   ```

3. **Откройте в браузере:**
   ```
   http://localhost:3000
   ```

## 🏗️ Сборка для продакшена

```bash
npm run build
npm start
```

## 🗂️ Структура проекта

```
frontend/
├── src/
│   ├── app/              # Next.js App Router страницы
│   │   ├── about/        # О институте
│   │   ├── alumni/       # Выпускники
│   │   ├── applicants/   # Абитуриентам
│   │   ├── contacts/     # Контакты
│   │   ├── events/       # События
│   │   ├── login/        # Авторизация
│   │   ├── news/         # Новости
│   │   ├── search/       # Поиск
│   │   └── students/     # Студенческий портал
│   │       ├── clubs/    # Клубы
│   │       ├── daad/     # DAAD программа
│   │       ├── enactus/  # Enactus
│   │       ├── exams/    # Расписание экзаменов
│   │       ├── profile/  # Профиль студента
│   │       ├── projects/ # Проекты
│   │       ├── rating/   # Рейтинг студентов
│   │       ├── schedule/ # Расписание занятий
│   │       └── senate/   # Студенческий сенат
│   ├── components/       # React компоненты
│   ├── data/            # Статические данные (временно)
│   └── middleware.ts    # Next.js middleware (auth)
├── public/              # Статические файлы
└── lib/                 # Утилиты
```

## 🔐 Авторизация

Текущая реализация использует cookie-based авторизацию:
- Middleware проверяет наличие `auth_token` cookie
- Защищенные роуты: `/students/profile/*`

**⚠️ ВАЖНО:** Текущая авторизация - заглушка для разработки. Требуется интеграция с backend API.

## 🔗 Интеграция с Backend

### Требуется реализовать:

1. **API клиент** - создать `/lib/api.ts` для работы с backend
2. **Environment переменные** - добавить `.env.local`:
   ```env
   NEXT_PUBLIC_API_URL=http://localhost:8000
   ```
3. **Заменить статические данные** из `/src/data/` на API вызовы
4. **Обновить авторизацию** - использовать JWT токены вместо простых cookies

### Endpoints которые нужны от backend:

- `POST /api/auth/login` - авторизация
- `GET /api/auth/me` - текущий пользователь
- `GET /api/students/profile` - профиль студента
- `GET /api/students/clubs` - клубы студента
- `POST /api/students/resume` - отправка резюме
- `GET /api/students/rating` - рейтинг
- `GET /api/students/schedule` - расписание
- `GET /api/students/exams` - экзамены

## 📝 Текущее состояние

### ✅ Готово:
- Все основные страницы и компоненты
- UI/UX дизайн
- Роутинг и навигация
- Базовая авторизация (middleware)
- Формы (профиль, клубы, резюме)

### ⚠️ Требует доработки:
- Интеграция с backend API
- Реальная авторизация (JWT)
- Загрузка динамических данных
- Обработка ошибок API
- Загрузочные состояния (loading states)

## 🤝 Разработка

1. Создайте ветку для вашей функции
2. Внесите изменения
3. Протестируйте локально
4. Создайте Pull Request

## 📄 Лицензия

ИНАИ / КГИПИ - Student Portal Team
