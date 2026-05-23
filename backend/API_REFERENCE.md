# API Quick Reference

Быстрый справочник по API endpoints для разработчиков фронтенда.

## 🔗 Base URL

```
http://localhost:8000
```

## 🔐 Аутентификация

Все admin endpoints требуют JWT токен в заголовке:
```
Authorization: Bearer YOUR_TOKEN_HERE
```

### Получить токен:
```http
POST /api/auth/login
Content-Type: application/json

{
  "email": "admin@inai.kg",
  "password": "admin123"
}
```

**Response:**
```json
{
  "access_token": "eyJhbGc...",
  "token_type": "bearer"
}
```

---

## 📰 News API

### Список новостей (Admin)
```http
GET /api/admin/news?status=published&category=События&search=текст&skip=0&limit=10
Authorization: Bearer TOKEN
```

**Query Parameters:**
- `status` - draft | published | archived
- `category` - название категории
- `search` - поиск по заголовку
- `skip` - пропустить N записей (пагинация)
- `limit` - количество записей (макс 100)

**Response:**
```json
[
  {
    "id": 1,
    "title": "Заголовок",
    "category": "События",
    "status": "published",
    "publish_date": "2026-05-23T10:00:00",
    "views": 0,
    "is_pinned": true,
    "created_at": "2026-05-23T19:47:41.984981"
  }
]
```

### Создать новость
```http
POST /api/admin/news
Authorization: Bearer TOKEN
Content-Type: application/json

{
  "title": "Заголовок новости",
  "slug": "zagolovok-novosti",
  "excerpt": "Краткое описание",
  "content": "Полный текст новости",
  "category": "События",
  "tags": ["новости", "события"],
  "status": "published",
  "publish_date": "2026-05-23T10:00:00",
  "cover_image": "/uploads/news/image.jpg",
  "is_pinned": false,
  "seo_title": "SEO заголовок",
  "seo_description": "SEO описание",
  "seo_keywords": "ключевые, слова"
}
```

### Получить новость
```http
GET /api/admin/news/{id}
Authorization: Bearer TOKEN
```

### Обновить новость
```http
PUT /api/admin/news/{id}
Authorization: Bearer TOKEN
Content-Type: application/json

{
  "status": "published",
  "is_pinned": true
}
```

### Удалить новость
```http
DELETE /api/admin/news/{id}
Authorization: Bearer TOKEN
```

### Публичный список (без авторизации)
```http
GET /api/admin/news/public/list?skip=0&limit=10&category=События
```

### Получить по slug (без авторизации)
```http
GET /api/admin/news/slug/zagolovok-novosti
```

---

## 📅 Events API

Аналогично News API, но с дополнительными полями:

### Создать мероприятие
```http
POST /api/admin/events
Authorization: Bearer TOKEN
Content-Type: application/json

{
  "title": "Название мероприятия",
  "slug": "nazvanie-meropriyatiya",
  "excerpt": "Краткое описание",
  "content": "Полное описание программы",
  "category": "Хакатоны",
  "tags": ["IT", "хакатон"],
  "status": "published",
  "event_date": "2026-06-05",
  "event_time": "09:00",
  "location": "IT-лаборатория (2 этаж)",
  "organizer": "Студсовет",
  "cover_image": "/uploads/events/poster.jpg",
  "is_featured": true,
  "seo_title": "SEO заголовок",
  "seo_description": "SEO описание"
}
```

**Endpoints:** Аналогичны News API
- `GET /api/admin/events`
- `POST /api/admin/events`
- `GET /api/admin/events/{id}`
- `PUT /api/admin/events/{id}`
- `DELETE /api/admin/events/{id}`
- `GET /api/admin/events/public/list`
- `GET /api/admin/events/slug/{slug}`

---

## 📊 Dashboard API

### Статистика
```http
GET /api/admin/dashboard/stats
Authorization: Bearer TOKEN
```

**Response:**
```json
{
  "pages_count": 12,
  "news_count": 84,
  "events_count": 23,
  "messages_count": 17,
  "users_count": 8,
  "views_count": 4281,
  "pages_change": "+2",
  "news_change": "+12",
  "events_change": "+3",
  "messages_change": "+5",
  "users_change": "0",
  "views_change": "+18%"
}
```

### Последняя активность
```http
GET /api/admin/dashboard/activity?limit=10
Authorization: Bearer TOKEN
```

### Последние сообщения
```http
GET /api/admin/dashboard/messages?limit=5
Authorization: Bearer TOKEN
```

---

## 📤 Upload API

### Загрузить изображение для новости
```http
POST /api/admin/upload/news
Authorization: Bearer TOKEN
Content-Type: multipart/form-data

file: [binary data]
```

**Response:**
```json
{
  "filename": "211b9eabfe28.jpg",
  "url": "/uploads/news/211b9eabfe28.jpg",
  "size": 159234,
  "content_type": "image/jpeg"
}
```

**Ограничения:**
- Типы: jpg, jpeg, png, gif, webp
- Макс размер: 5MB

### Загрузить для мероприятия
```http
POST /api/admin/upload/events
Authorization: Bearer TOKEN
Content-Type: multipart/form-data
```

### Загрузить для клуба
```http
POST /api/admin/upload/clubs
Authorization: Bearer TOKEN
Content-Type: multipart/form-data
```

### Удалить файл
```http
DELETE /api/admin/upload/file
Authorization: Bearer TOKEN
Content-Type: application/json

{
  "file_path": "uploads/news/211b9eabfe28.jpg"
}
```

### Доступ к файлам (публичный)
```http
GET /uploads/news/211b9eabfe28.jpg
GET /uploads/events/poster.jpg
GET /uploads/clubs/logo.jpg
```

---

## 📄 Pages API

### Список страниц
```http
GET /api/admin/pages?is_published=true&template_type=about
Authorization: Bearer TOKEN
```

### Создать страницу
```http
POST /api/admin/pages
Authorization: Bearer TOKEN
Content-Type: application/json

{
  "title": "О нас",
  "slug": "about",
  "content": "Содержимое страницы",
  "template_type": "about",
  "meta_title": "О нас - КГИИПИ",
  "meta_description": "Описание",
  "meta_keywords": "ключевые слова",
  "is_published": true
}
```

### Получить страницу по slug (публичный)
```http
GET /api/admin/pages/slug/about
```

---

## ⚙️ Settings API

### Список настроек
```http
GET /api/admin/settings?category=contacts
Authorization: Bearer TOKEN
```

### Создать настройку
```http
POST /api/admin/settings
Authorization: Bearer TOKEN
Content-Type: application/json

{
  "key": "site_name",
  "value": "КГИИПИ - Студенческий портал",
  "category": "general",
  "description": "Название сайта"
}
```

### Массовое обновление
```http
POST /api/admin/settings/bulk-update
Authorization: Bearer TOKEN
Content-Type: application/json

{
  "settings": {
    "contact_phone": "+996 312 123456",
    "contact_email": "info@inai.kg",
    "facebook_url": "https://facebook.com/inai.kg"
  }
}
```

### Публичные настройки (без авторизации)
```http
GET /api/admin/settings/public
```

**Response:**
```json
{
  "general": {
    "site_name": "КГИИПИ - Студенческий портал"
  },
  "contacts": {
    "contact_email": "info@inai.kg",
    "contact_phone": "+996 312 123456"
  }
}
```

---

## 👥 Users API

### Список пользователей
```http
GET /api/admin/users?role=student&skip=0&limit=100
Authorization: Bearer TOKEN
```

### Создать пользователя
```http
POST /api/admin/users
Authorization: Bearer TOKEN
Content-Type: application/json

{
  "email": "student@inai.kg",
  "password": "password123",
  "full_name": "Иван Иванов",
  "short_name": "И. Иванов",
  "role": "student",
  "course": "2 курс",
  "group": "АИН-1-24",
  "direction": "Программные технологии",
  "is_active": true
}
```

---

## 🎯 Clubs API

### Список клубов (публичный)
```http
GET /api/clubs
```

### Мои клубы
```http
GET /api/clubs/my-clubs
Authorization: Bearer TOKEN
```

### Вступить в клуб
```http
POST /api/clubs/join
Authorization: Bearer TOKEN
Content-Type: application/json

{
  "club_id": 1
}
```

### Покинуть клуб
```http
DELETE /api/clubs/leave/{club_id}
Authorization: Bearer TOKEN
```

---

## 🔍 Фильтрация и пагинация

Большинство list endpoints поддерживают:

**Пагинация:**
- `skip` - пропустить N записей (default: 0)
- `limit` - количество записей (default: 10-100)

**Фильтры:**
- `status` - статус записи
- `category` - категория
- `search` - поиск по тексту
- `is_published` - опубликовано/не опубликовано

**Пример:**
```http
GET /api/admin/news?status=published&category=События&search=хакатон&skip=0&limit=20
```

---

## ❌ Коды ошибок

- `200` - OK
- `201` - Created
- `400` - Bad Request (неверные данные)
- `401` - Unauthorized (нет токена)
- `403` - Forbidden (нет прав доступа)
- `404` - Not Found (не найдено)
- `500` - Internal Server Error

**Формат ошибки:**
```json
{
  "detail": "Описание ошибки"
}
```

---

## 📚 Полная документация

**Swagger UI:** http://localhost:8000/docs  
**ReDoc:** http://localhost:8000/redoc
