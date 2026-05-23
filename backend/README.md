# Student Portal Backend

Backend API для студенческого портала ИНАИ / КГИПИ, построенный на FastAPI.

## 🚀 Технологии

- **FastAPI** - современный веб-фреймворк для создания API
- **Python 3.11+**
- **Uvicorn** - ASGI сервер
- **Pydantic** - валидация данных
- **SQLite** - база данных (временно, планируется переход на PostgreSQL)
- **Docker** - контейнеризация

## 📋 Требования

- Python 3.11 или выше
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

4. **Создайте файл `.env`:**
   ```bash
   cp .env.example .env
   ```

5. **Запустите сервер:**
   ```bash
   python run.py
   ```

API будет доступен по адресу: http://localhost:8000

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
│   ├── config/         # Конфигурация приложения
│   ├── models/         # Модели базы данных
│   ├── routers/        # API роуты
│   ├── schemas/        # Pydantic схемы
│   ├── utils/          # Вспомогательные функции
│   └── main.py         # Главный файл приложения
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
```

## 🧪 Тестирование

```bash
pytest tests/
```

## 📝 API Endpoints

### Основные

- `GET /` - Информация об API
- `GET /health` - Проверка состояния сервера

## 🤝 Разработка

1. Создайте новую ветку для вашей функции:
   ```bash
   git checkout -b feature/your-feature-name
   ```

2. Внесите изменения и закоммитьте:
   ```bash
   git add .
   git commit -m "Описание изменений"
   ```

3. Отправьте изменения:
   ```bash
   git push origin feature/your-feature-name
   ```

4. Создайте Pull Request на GitHub

## 📄 Лицензия

[Укажите лицензию проекта]

## 👥 Авторы

ИНАИ / КГИПИ - Student Portal Team
