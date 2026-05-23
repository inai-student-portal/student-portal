# Frontend Integration Guide

Руководство по подключению фронтенда к Backend API.

## 🚀 Быстрый старт

### 1. Настройка API клиента

Создайте файл для конфигурации API (например, `lib/api.ts` или `services/api.js`):

```typescript
// lib/api.ts
const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

export const api = {
  baseURL: API_BASE_URL,
  
  // Получить заголовки с токеном
  getHeaders: () => {
    const token = localStorage.getItem('access_token');
    return {
      'Content-Type': 'application/json',
      ...(token && { 'Authorization': `Bearer ${token}` }),
    };
  },
  
  // Базовый fetch wrapper
  async request(endpoint: string, options: RequestInit = {}) {
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      headers: {
        ...this.getHeaders(),
        ...options.headers,
      },
    });
    
    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.detail || 'API Error');
    }
    
    return response.json();
  },
};
```

### 2. Аутентификация

```typescript
// services/auth.ts
import { api } from '@/lib/api';

export const authService = {
  async login(email: string, password: string) {
    const data = await api.request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    
    // Сохранить токен
    localStorage.setItem('access_token', data.access_token);
    return data;
  },
  
  async getCurrentUser() {
    return api.request('/api/auth/me');
  },
  
  logout() {
    localStorage.removeItem('access_token');
  },
};
```

### 3. News Service

```typescript
// services/news.ts
import { api } from '@/lib/api';

export const newsService = {
  // Получить список новостей
  async getAll(params?: {
    status?: 'draft' | 'published' | 'archived';
    category?: string;
    search?: string;
    skip?: number;
    limit?: number;
  }) {
    const query = new URLSearchParams(params as any).toString();
    return api.request(`/api/admin/news?${query}`);
  },
  
  // Получить одну новость
  async getById(id: number) {
    return api.request(`/api/admin/news/${id}`);
  },
  
  // Создать новость
  async create(data: any) {
    return api.request('/api/admin/news', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
  
  // Обновить новость
  async update(id: number, data: any) {
    return api.request(`/api/admin/news/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },
  
  // Удалить новость
  async delete(id: number) {
    return api.request(`/api/admin/news/${id}`, {
      method: 'DELETE',
    });
  },
};
```

### 4. Upload Service

```typescript
// services/upload.ts
import { api } from '@/lib/api';

export const uploadService = {
  async uploadNewsImage(file: File) {
    const formData = new FormData();
    formData.append('file', file);
    
    const token = localStorage.getItem('access_token');
    const response = await fetch(`${api.baseURL}/api/admin/upload/news`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
      },
      body: formData,
    });
    
    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.detail || 'Upload failed');
    }
    
    return response.json();
  },
  
  async uploadEventImage(file: File) {
    const formData = new FormData();
    formData.append('file', file);
    
    const token = localStorage.getItem('access_token');
    const response = await fetch(`${api.baseURL}/api/admin/upload/events`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
      },
      body: formData,
    });
    
    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.detail || 'Upload failed');
    }
    
    return response.json();
  },
};
```

### 5. Dashboard Service

```typescript
// services/dashboard.ts
import { api } from '@/lib/api';

export const dashboardService = {
  async getStats() {
    return api.request('/api/admin/dashboard/stats');
  },
  
  async getActivity(limit = 10) {
    return api.request(`/api/admin/dashboard/activity?limit=${limit}`);
  },
  
  async getMessages(limit = 5) {
    return api.request(`/api/admin/dashboard/messages?limit=${limit}`);
  },
};
```

---

## 🔐 Защита роутов

Создайте middleware для защиты admin страниц:

```typescript
// middleware.ts или hooks/useAuth.ts
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export function useRequireAuth() {
  const router = useRouter();
  
  useEffect(() => {
    const token = localStorage.getItem('access_token');
    if (!token) {
      router.push('/login');
    }
  }, [router]);
}
```

Использование:

```typescript
// app/(admin)/dashboard/page.tsx
'use client';

import { useRequireAuth } from '@/hooks/useAuth';

export default function DashboardPage() {
  useRequireAuth();
  
  // ... остальной код
}
```

---

## 📝 Пример: Страница списка новостей

```typescript
'use client';

import { useState, useEffect } from 'react';
import { newsService } from '@/services/news';

export default function NewsListPage() {
  const [news, setNews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    status: 'all',
    category: '',
    search: '',
  });
  
  useEffect(() => {
    loadNews();
  }, [filters]);
  
  async function loadNews() {
    try {
      setLoading(true);
      const params = {
        ...(filters.status !== 'all' && { status: filters.status }),
        ...(filters.category && { category: filters.category }),
        ...(filters.search && { search: filters.search }),
      };
      const data = await newsService.getAll(params);
      setNews(data);
    } catch (error) {
      console.error('Failed to load news:', error);
    } finally {
      setLoading(false);
    }
  }
  
  async function handleDelete(id: number) {
    if (!confirm('Удалить новость?')) return;
    
    try {
      await newsService.delete(id);
      loadNews(); // Перезагрузить список
    } catch (error) {
      console.error('Failed to delete:', error);
    }
  }
  
  return (
    <div>
      {/* Фильтры */}
      <div>
        <select 
          value={filters.status} 
          onChange={(e) => setFilters({...filters, status: e.target.value})}
        >
          <option value="all">Все</option>
          <option value="published">Опубликованные</option>
          <option value="draft">Черновики</option>
          <option value="archived">В архиве</option>
        </select>
        
        <input
          type="text"
          placeholder="Поиск..."
          value={filters.search}
          onChange={(e) => setFilters({...filters, search: e.target.value})}
        />
      </div>
      
      {/* Список */}
      {loading ? (
        <div>Загрузка...</div>
      ) : (
        <table>
          <thead>
            <tr>
              <th>Заголовок</th>
              <th>Категория</th>
              <th>Статус</th>
              <th>Дата</th>
              <th>Действия</th>
            </tr>
          </thead>
          <tbody>
            {news.map((item) => (
              <tr key={item.id}>
                <td>{item.title}</td>
                <td>{item.category}</td>
                <td>{item.status}</td>
                <td>{new Date(item.created_at).toLocaleDateString()}</td>
                <td>
                  <button onClick={() => router.push(`/news/${item.id}/edit`)}>
                    Редактировать
                  </button>
                  <button onClick={() => handleDelete(item.id)}>
                    Удалить
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
```

---

## 📤 Пример: Форма создания новости с загрузкой изображения

```typescript
'use client';

import { useState } from 'react';
import { newsService } from '@/services/news';
import { uploadService } from '@/services/upload';

export default function CreateNewsPage() {
  const [formData, setFormData] = useState({
    title: '',
    slug: '',
    excerpt: '',
    content: '',
    category: '',
    status: 'draft',
    cover_image: '',
  });
  const [uploading, setUploading] = useState(false);
  
  async function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    
    try {
      setUploading(true);
      const result = await uploadService.uploadNewsImage(file);
      setFormData({ ...formData, cover_image: result.url });
    } catch (error) {
      alert('Ошибка загрузки изображения');
    } finally {
      setUploading(false);
    }
  }
  
  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    
    try {
      await newsService.create(formData);
      alert('Новость создана!');
      router.push('/news');
    } catch (error) {
      alert('Ошибка создания новости');
    }
  }
  
  return (
    <form onSubmit={handleSubmit}>
      <input
        type="text"
        placeholder="Заголовок"
        value={formData.title}
        onChange={(e) => setFormData({...formData, title: e.target.value})}
        required
      />
      
      <textarea
        placeholder="Содержание"
        value={formData.content}
        onChange={(e) => setFormData({...formData, content: e.target.value})}
        required
      />
      
      <div>
        <label>Обложка:</label>
        <input
          type="file"
          accept="image/*"
          onChange={handleImageUpload}
          disabled={uploading}
        />
        {uploading && <span>Загрузка...</span>}
        {formData.cover_image && (
          <img 
            src={`http://localhost:8000${formData.cover_image}`} 
            alt="Preview" 
            style={{ maxWidth: 200 }}
          />
        )}
      </div>
      
      <select
        value={formData.status}
        onChange={(e) => setFormData({...formData, status: e.target.value})}
      >
        <option value="draft">Черновик</option>
        <option value="published">Опубликовать</option>
      </select>
      
      <button type="submit">Создать новость</button>
    </form>
  );
}
```

---

## 🌐 Environment Variables

Создайте `.env.local` в корне фронтенд проекта:

```env
NEXT_PUBLIC_API_URL=http://localhost:8000
```

Для продакшена:
```env
NEXT_PUBLIC_API_URL=https://api.inai.kg
```

---

## ⚠️ Обработка ошибок

Создайте централизованный обработчик ошибок:

```typescript
// lib/errorHandler.ts
export function handleApiError(error: any) {
  if (error.message.includes('401')) {
    // Токен истек
    localStorage.removeItem('access_token');
    window.location.href = '/login';
  } else if (error.message.includes('403')) {
    alert('Нет доступа');
  } else if (error.message.includes('404')) {
    alert('Не найдено');
  } else {
    alert(error.message || 'Произошла ошибка');
  }
}
```

---

## 🔄 React Query (опционально)

Для более удобной работы с API можно использовать React Query:

```typescript
// hooks/useNews.ts
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { newsService } from '@/services/news';

export function useNews(filters?: any) {
  return useQuery({
    queryKey: ['news', filters],
    queryFn: () => newsService.getAll(filters),
  });
}

export function useCreateNews() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: newsService.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['news'] });
    },
  });
}
```

---

## ✅ Чеклист интеграции

- [ ] Настроить API клиент с базовым URL
- [ ] Реализовать сервис аутентификации
- [ ] Добавить хранение токена (localStorage)
- [ ] Создать защищенные роуты
- [ ] Реализовать сервисы для News, Events, Dashboard
- [ ] Добавить обработку ошибок
- [ ] Реализовать загрузку файлов
- [ ] Протестировать все CRUD операции
- [ ] Добавить loading состояния
- [ ] Настроить CORS на бэкенде для продакшена

---

## 🚀 Готово к работе!

Backend API полностью готов к подключению фронтенда. Все endpoints протестированы и работают корректно.

**Документация:**
- Swagger UI: http://localhost:8000/docs
- API Reference: `API_REFERENCE.md`
- README: `README.md`
