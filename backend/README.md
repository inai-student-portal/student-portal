# Student Portal Backend API

Backend API для студенческого портала КГИИПИ (INAI.kg), построенный на FastAPI.

## 🚀 Технологии

- **FastAPI** - современный веб-фреймворк для создания API
- **Python 3.11+**
- **SQLAlchemy** - ORM для работы с базой данных
- **Pydantic** - валидация данных
- **SQLite** - база данных (временно, планируется переход на PostgreSQL)
- **JWT** - аутентификация с токенами
- **Uvicorn** - ASGI сервер
- **Docker** - контейнеризация

## 📋 Требования

- Python 3.11 или выше
- pip (менеджер пакетов Python)
- Docker и Docker Compose (опционально)

## 🛠️ Установка и запуск

### Вариант 1: Локальный запуск (без Docker)

1. **Клонируйте репозиторий:**
   ```bash
   git clone <repository-url>
   cd student-portal/backend
   ```

2. **Создайте виртуальное окружение:**
   ```bash
   python -m venv myenv
   source myenv/bin/activate  # Linux/Mac
   # или
   myenv\Scripts\activate  # Windows
   ```

3. **Установите зависимости:**
   ```bash
   pip install -r req.txt
   ```

4. **Запустите скрипт настройки (создаст необходимые папки):**
   ```bash
   python setup.py
   ```

5. **Создайте файл `.env`:**
   ```bash
   cp .env.example .env
   ```

6. **Запустите сервер:**
   ```bash
   python run.py
   ```

API будет доступен по адресу: **http://localhost:8000**

### Вариант 2: Запуск через Docker

1. **Создайте файл `.env`:**
   ```bash
   cp .env.example .env
   ```

2. **Запустите контейнер:**
   ```bash
   docker-compose up --build
   ```

3. **Остановка:**
   ```bash
   docker-compose down
   ```

## 📚 Документация API

После запуска сервера документация доступна по адресам:

- **Swagger UI:** http://localhost:8000/docs
- **ReDoc:** http://localhost:8000/redoc

## 🗂️ Структура проекта

```
backend/
├── src/
│   ├── config/         # Конфигурация приложения и БД
│   ├── models/         # Модели базы данных (SQLAlchemy)
│   │   ├── user.py
│   │   ├── club.py
│   │   ├── news.py
│   │   ├── event.py
│   │   ├── page.py
│   │   └── setting.py
│   ├── routers/        # API роуты (endpoints)
│   │   ├── auth.py
│   │   ├── admin.py
│   │   ├── news.py
│   │   ├── events.py
│   │   ├── dashboard.py
│   │   ├── upload.py
│   │   ├── pages.py
│   │   └── settings.py
│   ├── schemas/        # Pydantic схемы (валидация)
│   ├── utils/          # Вспомогательные функции
│   └── main.py         # Главный файл приложения
├── uploads/            # Загруженные файлы (создаются автоматически)
│   ├── news/
│   ├── events/
│   ├── clubs/
│   ├── teachers/
│   ├── programs/
│   ├── documents/
│   ├── partners/
│   └── pages/
├── tests/              # Тесты
├── .env.example        # Пример переменных окружения
├── Dockerfile          # Docker конфигурация
├── docker-compose.yml  # Docker Compose конфигурация
├── req.txt             # Зависимости Python
└── run.py              # Скрипт запуска
```

## 🔧 Переменные окружения

Создайте файл `.env` на основе `.env.example`:

```env
APP_NAME=Student Portal
DEBUG=True
HOST=0.0.0.0
PORT=8000
DATABASE_URL=sqlite:///./student_portal.db
SECRET_KEY=your-secret-key-here
```

## 📝 API Endpoints

### Аутентификация
- `POST /api/auth/login` - Вход в систему
- `GET /api/auth/me` - Получить текущего пользователя
- `POST /api/auth/change-password` - Изменить пароль

### Новости (News)
- `GET /api/admin/news` - Список новостей (с фильтрами)
- `POST /api/admin/news` - Создать новость
- `GET /api/admin/news/{id}` - Получить новость по ID
- `PUT /api/admin/news/{id}` - Обновить новость
- `DELETE /api/admin/news/{id}` - Удалить новость
- `GET /api/admin/news/public/list` - Публичный список новостей
- `GET /api/admin/news/slug/{slug}` - Получить новость по slug

### Мероприятия (Events)
- `GET /api/admin/events` - Список мероприятий (с фильтрами)
- `POST /api/admin/events` - Создать мероприятие
- `GET /api/admin/events/{id}` - Получить мероприятие по ID
- `PUT /api/admin/events/{id}` - Обновить мероприятие
- `DELETE /api/admin/events/{id}` - Удалить мероприятие
- `GET /api/admin/events/public/list` - Публичный список мероприятий
- `GET /api/admin/events/slug/{slug}` - Получить мероприятие по slug

### Dashboard
- `GET /api/admin/dashboard/stats` - Статистика
- `GET /api/admin/dashboard/activity` - Последняя активность
- `GET /api/admin/dashboard/messages` - Последние сообщения

### Загрузка файлов (Upload)
- `POST /api/admin/upload/news` - Загрузить изображение для новости
- `POST /api/admin/upload/events` - Загрузить изображение для мероприятия
- `POST /api/admin/upload/clubs` - Загрузить изображение для клуба
- `DELETE /api/admin/upload/file` - Удалить файл
- `GET /uploads/{type}/{filename}` - Доступ к загруженным файлам

### Страницы (Pages)
- `GET /api/admin/pages` - Список страниц
- `POST /api/admin/pages` - Создать страницу
- `GET /api/admin/pages/{id}` - Получить страницу по ID
- `PUT /api/admin/pages/{id}` - Обновить страницу
- `DELETE /api/admin/pages/{id}` - Удалить страницу
- `GET /api/admin/pages/slug/{slug}` - Получить страницу по slug (публичный)

### Настройки (Settings)
- `GET /api/admin/settings` - Список настроек
- `POST /api/admin/settings` - Создать настройку
- `GET /api/admin/settings/{id}` - Получить настройку по ID
- `PUT /api/admin/settings/{id}` - Обновить настройку
- `DELETE /api/admin/settings/{id}` - Удалить настройку
- `GET /api/admin/settings/public` - Публичные настройки (без авторизации)
- `POST /api/admin/settings/bulk-update` - Массовое обновление настроек

### Пользователи (Admin)
- `GET /api/admin/users` - Список пользователей
- `POST /api/admin/users` - Создать пользователя
- `GET /api/admin/users/{id}` - Получить пользователя
- `PUT /api/admin/users/{id}` - Обновить пользователя
- `DELETE /api/admin/users/{id}` - Деактивировать пользователя

### Клубы (Clubs)
- `GET /api/clubs` - Список активных клубов
- `GET /api/clubs/{id}` - Получить клуб по ID
- `GET /api/clubs/slug/{slug}` - Получить клуб по slug
- `GET /api/clubs/my-clubs` - Мои клубы (требует авторизацию)
- `POST /api/clubs/join` - Вступить в клуб
- `DELETE /api/clubs/leave/{id}` - Покинуть клуб

## 🔐 Аутентификация

API использует JWT (JSON Web Tokens) для аутентификации.

### Получение токена:
```bash
curl -X POST http://localhost:8000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email": "your-admin@example.org", "password": "YOUR_ADMIN_PASSWORD"}'
```

### Использование токена:
```bash
curl -X GET http://localhost:8000/api/admin/news \
  -H "Authorization: Bearer YOUR_TOKEN_HERE"
```

## 👥 Роли пользователей

- **admin** - Полный доступ ко всем функциям
- **student** - Доступ к профилю и клубам
- **teacher** - Расширенный доступ (планируется)

## 📤 Загрузка файлов

### Ограничения:
- **Типы файлов:** jpg, jpeg, png, gif, webp
- **Максимальный размер:** 5MB
- **Хранение:** Локальная файловая система (`/uploads`)

### Пример загрузки:
```bash
curl -X POST http://localhost:8000/api/admin/upload/news \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -F "file=@image.jpg"
```

## 🧪 Тестирование

```bash
# Запуск тестов
pytest tests/

# С покрытием кода
pytest --cov=src tests/
```

## 🔄 Миграции базы данных

База данных создается автоматически при первом запуске. Для пересоздания:

```bash
# PostgreSQL: alembic upgrade head
# Never delete a populated SQLite database without an audited backup.
```

## 🛡️ Безопасность

- JWT токены с истечением срока действия
- Хеширование паролей (bcrypt)
- Валидация входных данных (Pydantic)
- Защита от SQL-инъекций (SQLAlchemy ORM)
- CORS настроен для разработки (требует настройки для продакшена)
- Проверка типов и размеров файлов
- Защита от path traversal при загрузке файлов

## 🚀 Деплой в продакшн

### Рекомендации:
1. Смените `SECRET_KEY` на случайную строку
2. Установите `DEBUG=False`
3. Настройте CORS для вашего домена
4. Используйте PostgreSQL вместо SQLite
5. Настройте HTTPS
6. Используйте gunicorn или uvicorn с несколькими воркерами
7. Настройте логирование
8. Используйте облачное хранилище для файлов (AWS S3, Cloudflare R2)

### Пример запуска с gunicorn:
```bash
gunicorn src.main:app -w 4 -k uvicorn.workers.UvicornWorker --bind 0.0.0.0:8000
```

## 🤝 Разработка

### Создание новой ветки:
```bash
git checkout -b feature/your-feature-name
```

### Коммит изменений:
```bash
git add .
git commit -m "Описание изменений"
git push origin feature/your-feature-name
```

### Pull Request:
Создайте Pull Request на GitHub для ревью кода.

## 📊 Статус проекта

✅ **Реализовано:**
- Аутентификация и авторизация
- Управление новостями
- Управление мероприятиями
- Управление страницами
- Управление настройками
- Загрузка файлов
- Dashboard со статистикой
- Управление пользователями
- Управление клубами

🔄 **В разработке:**
- Система сообщений/обратной связи
- Уведомления
- Email рассылки

📅 **Планируется:**
- Миграция на PostgreSQL
- Интеграция с облачным хранилищем
- Расширенная аналитика
- API для мобильного приложения

## 📄 Лицензия

[Укажите лицензию проекта]

## 👥 Команда

КГИИПИ (INAI.kg) - Student Portal Development Team

## 📞 Контакты

- Email: info@inai.kg
- Website: https://inai.kg

---

**Версия:** 1.0.0  
**Последнее обновление:** 23 мая 2026


## Безопасная сессия (SP-010)

Веб-приложение использует HttpOnly cookie с SameSite=Lax. Для браузерных запросов требуется credentials: include. В production обязательны DEBUG=false, COOKIE_SECURE=true и явный список HTTPS источников CORS_ORIGINS. Выход и смена пароля отзывают все ранее выданные JWT пользователя за счёт версии авторизации в БД.

CLI может продолжать использовать Authorization: Bearer при входе без заголовка Origin. Не размещайте токены в localStorage, логах или репозитории.

Миграции PostgreSQL применяются через Alembic; параметры базы и резервного копирования описаны в корневом docs/database.md.
