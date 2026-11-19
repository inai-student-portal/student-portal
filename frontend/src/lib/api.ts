export type AdminSort = "default" | "newest" | "oldest";
import { apiSlug } from "./slugs";
import { apiMessageSource } from "./api-messages";

// API Base URL
// In production all browser API/media URLs are same-origin through Caddy.
 // The development fallback stays localhost:8000 for `next dev`.
const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL !== undefined
  ? process.env.NEXT_PUBLIC_API_URL
  : (process.env.NODE_ENV === 'production' ? '' : 'http://localhost:8000');

// FastAPI returns a string for HTTP errors and an array of structured objects
// for request validation (422). Never stringify an object directly in the UI.
export function apiErrorMessage(payload: unknown, status: number, fallback: string): string {
  const body = payload && typeof payload === 'object' ? payload as Record<string, unknown> : {};
  const detail = body.detail;
  if (typeof detail === 'string' && detail.trim()) return apiMessageSource(detail);
  if (Array.isArray(detail)) {
    const fields = detail
      .filter((item): item is Record<string, unknown> => item !== null && typeof item === 'object')
      .flatMap(item => Array.isArray(item.loc) ? item.loc : [])
      .filter((value): value is string => typeof value === 'string');
    if (fields.includes('email')) return 'Некорректный адрес электронной почты. Проверьте email.';
    if (fields.includes('password') || fields.includes('new_password')) {
      return 'Проверьте пароль: он не соответствует требованиям формы.';
    }
    if (fields.includes('otp_code') || fields.includes('recovery_code')) {
      return 'Проверьте формат кода двухфакторной аутентификации.';
    }
    return 'Проверьте введённые данные и попробуйте снова.';
  }
  if (typeof body.message === 'string' && body.message.trim()) return apiMessageSource(body.message);
  return `${fallback} (HTTP ${status})`;
}

// Helper function to get full image URL
export function getImageUrl(path: string | null | undefined): string {
  if (!path) return '';
  if (path.startsWith('http')) return path;
  return `${API_BASE_URL}${path}`;
}

/** Local published PDFs use a document-specific URL so shared files count
 * against the card selected by the visitor. Official external links stay unchanged.
 */
export function getPublicDocumentDownloadUrl(doc: {
  id: number;
  file_path: string | null | undefined;
}): string {
  const filePath = doc.file_path || '';
  if (/^\/?uploads\/documents\/[A-Za-z0-9][A-Za-z0-9_.-]{0,200}$/.test(filePath) &&
      !filePath.includes('..')) {
    return getImageUrl(`/api/admin/documents/public/${doc.id}/file`);
  }
  return getImageUrl(filePath);
}

// All public CMS endpoints must check HTTP status. Otherwise FastAPI 404/500
// error JSON gets mistaken for a published record or empty list.
async function fetchPublicJson(path: string): Promise<any> {
  const response = await fetch(`${API_BASE_URL}${path}`, { cache: 'no-store' });
  if (!response.ok) {
    throw new Error(`Public API request failed: HTTP ${response.status}`);
  }
  return response.json();
}

export class APIRequestError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = 'APIRequestError';
  }
}

// Helper function to make authenticated requests
async function fetchWithAuth(url: string, options: RequestInit = {}) {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  if (options.headers) {
    Object.assign(headers, options.headers);
  }

  try {
    const fullUrl = `${API_BASE_URL}${url}`;

    const response = await fetch(fullUrl, {
      ...options,
      credentials: 'include',
      headers,
    });

    if (!response.ok) {
      const error: unknown = await response.json().catch(() => null);
      throw new APIRequestError(apiErrorMessage(error, response.status, 'Запрос не выполнен'), response.status);
    }

    if (response.status === 204) return null;
    const data = await response.json();
    return data;
  } catch (error: any) {
    throw error;
  }
}

// ==================== AUTH API ====================

export const authAPI = {
  async login(email: string, password: string, factors?: { otp_code?: string; recovery_code?: string }, audience?: "student" | "staff") {
    const response = await fetch(`${API_BASE_URL}/api/auth/login`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, ...factors, audience }),
    });

    if (!response.ok) {
      const error: unknown = await response.json().catch(() => null);
      throw new Error(apiErrorMessage(error, response.status, 'Не удалось выполнить вход'));
    }

    return response.json();
  },

  async getMe() {
    return fetchWithAuth('/api/auth/me');
  },

  async changePassword(oldPassword: string, newPassword: string) {
    return fetchWithAuth('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ old_password: oldPassword, new_password: newPassword }),
    });
  },

  async logout() {
    await fetchWithAuth('/api/auth/logout', { method: 'POST' });
  },
};

// ==================== STAFF MULTI-FACTOR API ====================

export interface MfaStatus {
  enabled: boolean;
  pending: boolean;
  recovery_codes_remaining: number;
}

export const mfaAPI = {
  status(): Promise<MfaStatus> {
    return fetchWithAuth('/api/auth/mfa/status');
  },
  setup(password: string): Promise<{ secret: string; otpauth_uri: string; expires_in_seconds: number }> {
    return fetchWithAuth('/api/auth/mfa/setup', {
      method: 'POST',
      body: JSON.stringify({ password }),
    });
  },
  confirm(code: string): Promise<{ enabled: boolean; recovery_codes: string[]; message: string }> {
    return fetchWithAuth('/api/auth/mfa/confirm', {
      method: 'POST',
      body: JSON.stringify({ code }),
    });
  },
  disable(password: string, factors: { otp_code?: string; recovery_code?: string }): Promise<{ enabled: boolean; message: string }> {
    return fetchWithAuth('/api/auth/mfa/disable', {
      method: 'POST',
      body: JSON.stringify({ password, ...factors }),
    });
  },
};

// ==================== PROFILE API ====================

export const profileAPI = {
  async getProfile() {
    return fetchWithAuth('/api/students/profile');
  },

  async updateProfile(data: {
    full_name?: string;
    short_name?: string;
    course?: string;
    group?: string;
    direction?: string;
  }) {
    return fetchWithAuth('/api/students/profile', {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },
};

// ==================== PRIVATE RESUMES API ====================

export interface ResumePayload {
  full_name: string;
  city: string;
  linkedin: string | null;
  github: string | null;
  education: Array<Record<string, string>>;
  projects: Array<Record<string, string>>;
  experience: Array<Record<string, string>>;
  skills: Record<string, string>;
  consent_to_publish: boolean;
}

export interface ResumeRecord extends ResumePayload {
  id: number;
  user_id: number;
  status: 'pending' | 'approved' | 'rejected' | 'withdrawn';
  review_note: string | null;
  created_at: string;
  updated_at: string;
}

export const resumeAPI = {
  async getMine(): Promise<ResumeRecord | null> {
    return fetchWithAuth('/api/students/resume');
  },
  async save(data: ResumePayload): Promise<ResumeRecord> {
    return fetchWithAuth('/api/students/resume', {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },
  async withdraw(): Promise<void> {
    await fetchWithAuth('/api/students/resume', { method: 'DELETE' });
  },
};

export interface ClubPayload {
  name: string;
  slug?: string | null;
  description?: string | null;
  category?: string | null;
  activities?: string[] | null;
  quote?: string | null;
  image_url?: string | null;
  benefits?: string[] | null;
  leader_teacher_id?: number | null;
  leader_name?: string | null;
  leader_role?: string | null;
  leader_email?: string | null;
  leader_image?: string | null;
  is_active: boolean;
}

export interface ClubRecord extends ClubPayload {
  id: number;
  slug: string | null;
  created_at: string;
}

// ==================== CLUBS API ====================

export const clubsAPI = {
  async managedClubs(): Promise<{ id: number; name: string }[]> {
    return fetchWithAuth('/api/clubs/moderation/scope');
  },
  async decisions(): Promise<{ club_id: number; club_name: string; status: "active" | "rejected" | "removed" | "club_closed" }[]> {
    return fetchWithAuth('/api/clubs/my/decisions');
  },
  async members(clubId: number): Promise<{ id: number; student_name: string }[]> {
    return fetchWithAuth('/api/clubs/moderation/' + clubId + '/members');
  },
  async removeMember(clubId: number, membershipId: number) {
    return fetchWithAuth('/api/clubs/moderation/' + clubId + '/members/' + membershipId, { method: 'DELETE' });
  },
  async moderators(clubId: number): Promise<{ id: number; name: string }[]> {
    return fetchWithAuth('/api/clubs/moderation/' + clubId + '/moderators');
  },
  async setModerator(clubId: number, userId: number, enabled: boolean) {
    return fetchWithAuth('/api/clubs/moderation/' + clubId + '/moderators/' + userId, { method: enabled ? 'PUT' : 'DELETE' });
  },
  async getAllClubs() {
    return fetchWithAuth('/api/clubs');
  },

  async getClubById(id: number) {
    return fetchWithAuth(`/api/clubs/${id}`);
  },

  async getClubBySlug(slug: string) {
    return fetchWithAuth(`/api/clubs/slug/${apiSlug(slug)}`);
  },

  async getMyClubs() {
    return fetchWithAuth('/api/clubs/my-clubs');
  },

  async joinClub(clubId: number, contact?: string) {
    return fetchWithAuth('/api/clubs/join', {
      method: 'POST',
      body: JSON.stringify({ club_id: clubId, contact }),
    });
  },

  async cancelApplication(clubId: number) {
    return fetchWithAuth(`/api/clubs/applications/${clubId}`, { method: 'DELETE' });
  },

  async leaveClub(clubId: number) {
    return fetchWithAuth(`/api/clubs/leave/${clubId}`, {
      method: 'DELETE',
    });
  },
};

// ==================== MODERATION API ====================

export interface ClubApplicationRecord {
  id: number;
  user_id: number;
  student_name: string;
  club_id: number;
  club_name: string;
  contact: string | null;
  status: string;
  joined_at: string;
}

export const moderationAPI = {
  async clubApplications(options?: { history?: boolean; clubId?: string | null; skip?: number; limit?: number }): Promise<ClubApplicationRecord[]> {
    const q = new URLSearchParams();
    if (options?.history) q.set("history", "true");
    if (options?.clubId) q.set("club_id", options.clubId);
    if (options?.skip) q.set("skip", String(options.skip));
    if (options?.limit) q.set("limit", String(options.limit));
    return fetchWithAuth('/api/clubs/admin/applications' + (q.size ? '?' + q : ''));
  },
  async decideClub(id: number, decision: 'approve' | 'reject') {
    return fetchWithAuth(`/api/clubs/admin/applications/${id}/${decision}`, {
      method: 'POST',
    });
  },
  async resumes(
    status?: 'pending' | 'approved' | 'rejected' | 'withdrawn',
    options: { skip?: number; limit?: number } = {},
  ): Promise<ResumeRecord[]> {
    const params = new URLSearchParams();
    if (status) params.set('review_status', status);
    if (options.skip !== undefined) params.set('skip', String(options.skip));
    if (options.limit !== undefined) params.set('limit', String(options.limit));
    return fetchWithAuth(`/api/admin/resumes?${params.toString()}`);
  },
  async reviewResume(id: number, decision: 'approve' | 'reject', reviewNote?: string) {
    return fetchWithAuth(`/api/admin/resumes/${id}/review`, {
      method: 'POST',
      body: JSON.stringify({ decision, review_note: reviewNote || null }),
    });
  },
};

// ==================== ADMIN API ====================

export const adminAPI = {
  async previewHtml(fragments: string[]): Promise<string[]> {
    return fetchWithAuth('/api/admin/preview-html', { method: 'POST', body: JSON.stringify({ fragments }) });
  },
  async getDirections(): Promise<string[]> {
    return fetchWithAuth('/api/admin/academic-directions');
  },
  async deleteUserPermanently(id: number) {
    return fetchWithAuth('/api/admin/users/' + id + '/permanent', { method: 'DELETE' });
  },
  // Users
  async createUser(data: {
    email: string;
    password: string;
    full_name: string;
    short_name?: string;
    role?: string;
    course?: string;
    group?: string;
    direction?: string;
    is_active?: boolean;
  }) {
    return fetchWithAuth('/api/admin/users', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async listUsers(params?: { skip?: number; limit?: number; role?: string; search?: string; sort?: AdminSort; is_active?: boolean; group?: string; direction?: string }) {
    const query = new URLSearchParams();
    if (params?.skip) query.append('skip', params.skip.toString());
    if (params?.limit) query.append('limit', params.limit.toString());
    if (params?.role) query.append('role', params.role);
    if (params?.search) query.append('search', params.search);
    if (params?.sort) query.set('sort', params.sort);

    if (params?.is_active !== undefined) query.set("is_active", String(params.is_active));
    if (params?.group) query.set("group", params.group);
    if (params?.direction) query.set("direction", params.direction);

    return fetchWithAuth(`/api/admin/users?${query.toString()}`);
  },

  async getUser(userId: number) {
    return fetchWithAuth(`/api/admin/users/${userId}`);
  },

  async updateUser(userId: number, data: any) {
    return fetchWithAuth(`/api/admin/users/${userId}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  async deactivateUser(userId: number) {
    return fetchWithAuth(`/api/admin/users/${userId}`, {
      method: 'DELETE',
    });
  },

  async resetUserPassword(userId: number, operatorPassword: string, newPassword: string) {
    return fetchWithAuth(`/api/admin/users/${userId}/reset-password`, {
      method: 'POST',
      body: JSON.stringify({
        operator_password: operatorPassword,
        new_password: newPassword,
      }),
    });
  },

  // Clubs
  async createClub(data: ClubPayload): Promise<ClubRecord> {
    return fetchWithAuth('/api/admin/clubs', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async listClubs(params?: { skip?: number; limit?: number; include_inactive?: boolean; search?: string; sort?: AdminSort }): Promise<ClubRecord[]> {
    const query = new URLSearchParams();
    if (params?.skip) query.append('skip', params.skip.toString());
    if (params?.limit) query.append('limit', params.limit.toString());
    if (params?.include_inactive) query.append('include_inactive', 'true');

    if (params?.search) query.set("search", params.search);
    if (params?.sort) query.set("sort", params.sort);
    return fetchWithAuth(`/api/admin/clubs?${query.toString()}`);
  },

  async updateClub(clubId: number, data: Partial<ClubPayload>): Promise<ClubRecord> {
    return fetchWithAuth(`/api/admin/clubs/${clubId}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  async deactivateClub(clubId: number): Promise<{ message: string }> {
    return fetchWithAuth(`/api/admin/clubs/${clubId}`, {
      method: 'DELETE',
    });
  },
};

// ==================== PUBLIC SEARCH API ====================

export interface PublicSearchHit {
  kind: 'news' | 'event' | 'page';
  id: number;
  title: string;
  description: string;
  link: string;
  date: string | null;
}

export const searchAPI = {
  async search(query: string, signal?: AbortSignal): Promise<PublicSearchHit[]> {
    const params = new URLSearchParams({ q: query, limit: '30' });
    const response = await fetch(`${API_BASE_URL}/api/search?${params.toString()}`, {
      signal,
      cache: 'no-store',
    });
    if (!response.ok) {
      throw new Error(`Search API failed: HTTP ${response.status}`);
    }
    return response.json();
  },
};

// ==================== NEWS API ====================

export const newsAPI = {
  async getRelated(id: number) {
    return fetchPublicJson('/api/admin/news/public/' + id + '/related');
  },
  async getAll(params?: { archived_items?: boolean;
    status?: 'draft' | 'published' | 'archived' | 'scheduled';
    category?: string;
    search?: string;
    sort?: AdminSort;
    skip?: number;
    limit?: number;
  }) {
    const query = new URLSearchParams();
    if (params?.status) query.append('status', params.status);
    if (params?.category) query.append('category', params.category);
    if (params?.search) query.append('search', params.search);
    if (params?.sort) query.set('sort', params.sort);
    if (params?.archived_items) query.set("archived_items", "true");
    if (params?.skip) query.append('skip', params.skip.toString());
    if (params?.limit) query.append('limit', params.limit.toString());

    return fetchWithAuth(`/api/admin/news?${query.toString()}`);
  },

  async restore(id: number) {
    return fetchWithAuth('/api/admin/news/' + id + '/restore', { method: 'POST' });
  },

  async getById(id: number) {
    return fetchWithAuth(`/api/admin/news/${id}`);
  },

  async create(data: any) {
    return fetchWithAuth('/api/admin/news', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async update(id: number, data: any) {
    return fetchWithAuth(`/api/admin/news/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  async delete(id: number) {
    return fetchWithAuth(`/api/admin/news/${id}`, {
      method: 'DELETE',
    });
  },

  async getPublicList(params?: { skip?: number; limit?: number; category?: string }) {
    const query = new URLSearchParams();
    if (params?.skip) query.append('skip', params.skip.toString());
    if (params?.limit) query.append('limit', params.limit.toString());
    if (params?.category) query.append('category', params.category);

    return fetchPublicJson(`/api/admin/news/public/list?${query.toString()}`);
  },

  async getByIdPublic(id: number) {
    return fetchPublicJson(`/api/admin/news/public/${id}`);
  },

  async getPublicCatalog(params?: { skip?: number; limit?: number; category?: string; search?: string }) {
    const query = new URLSearchParams();
    query.set('skip', String(params?.skip ?? 0));
    query.set('limit', String(params?.limit ?? 10));
    if (params?.category && params.category !== 'Все') query.set('category', params.category);
    if (params?.search?.trim()) query.set('search', params.search.trim());
    return fetchPublicJson('/api/admin/news/public/catalog?' + query.toString());
  },
};

// ==================== EVENTS API ====================

export const eventsAPI = {
  async getAll(params?: { archived_items?: boolean;
    status?: 'draft' | 'published' | 'archived';
    category?: string;
    search?: string;
    sort?: AdminSort;
    skip?: number;
    limit?: number;
  }) {
    const query = new URLSearchParams();
    if (params?.status) query.append('status', params.status);
    if (params?.category) query.append('category', params.category);
    if (params?.search) query.append('search', params.search);
    if (params?.sort) query.set('sort', params.sort);
    if (params?.archived_items) query.set("archived_items", "true");
    if (params?.skip) query.append('skip', params.skip.toString());
    if (params?.limit) query.append('limit', params.limit.toString());

    return fetchWithAuth(`/api/admin/events?${query.toString()}`);
  },

  async restore(id: number) {
    return fetchWithAuth('/api/admin/events/' + id + '/restore', { method: 'POST' });
  },

  async getById(id: number) {
    return fetchWithAuth(`/api/admin/events/${id}`);
  },

  async create(data: any) {
    return fetchWithAuth('/api/admin/events', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async update(id: number, data: any) {
    return fetchWithAuth(`/api/admin/events/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  async delete(id: number) {
    return fetchWithAuth(`/api/admin/events/${id}`, {
      method: 'DELETE',
    });
  },

  async getPublicList(params?: { skip?: number; limit?: number; category?: string; upcoming?: boolean }) {
    const query = new URLSearchParams();
    if (params?.skip) query.append('skip', params.skip.toString());
    if (params?.limit) query.append('limit', params.limit.toString());
    if (params?.category) query.append('category', params.category);
    if (params?.upcoming) query.append('upcoming', 'true');

    return fetchPublicJson(`/api/admin/events/public/list?${query.toString()}`);
  },

  async getByIdPublic(id: number) {
    return fetchPublicJson(`/api/admin/events/public/${id}`);
  },

  async getPublicCatalog(params?: { skip?: number; limit?: number; category?: string; search?: string; period?: "all" | "upcoming" | "past" }) {
    const query = new URLSearchParams();
    query.set('skip', String(params?.skip ?? 0));
    query.set('limit', String(params?.limit ?? 10));
    if (params?.category && params.category !== 'Все') query.set('category', params.category);
    if (params?.search?.trim()) query.set('search', params.search.trim());
    if (params?.period) query.set('period', params.period);
    return fetchPublicJson('/api/admin/events/public/catalog?' + query.toString());
  },
};

// ==================== DASHBOARD API ====================

export const dashboardAPI = {
  async getStats() {
    return fetchWithAuth('/api/admin/dashboard/stats');
  },

  async getActivity(limit = 10) {
    return fetchWithAuth(`/api/admin/dashboard/activity?limit=${limit}`);
  },

  async getMessages(limit = 5) {
    return fetchWithAuth(`/api/admin/dashboard/messages?limit=${limit}`);
  },
};

// ==================== UPLOAD API ====================

export const uploadAPI = {
  async uploadNewsImage(file: File) {
    const formData = new FormData();
    formData.append('file', file);

    const response = await fetch(`${API_BASE_URL}/api/admin/upload/news`, {
      method: 'POST',
      credentials: 'include',
      body: formData,
    });

    if (!response.ok) {
      const error: unknown = await response.json().catch(() => null);
      throw new Error(apiErrorMessage(error, response.status, 'Не удалось загрузить файл'));
    }

    return response.json();
  },

  async uploadEventImage(file: File) {
    const formData = new FormData();
    formData.append('file', file);

    const response = await fetch(`${API_BASE_URL}/api/admin/upload/events`, {
      method: 'POST',
      credentials: 'include',
      body: formData,
    });

    if (!response.ok) {
      const error: unknown = await response.json().catch(() => null);
      throw new Error(apiErrorMessage(error, response.status, 'Не удалось загрузить файл'));
    }

    return response.json();
  },

  async uploadClubImage(file: File) {
    const formData = new FormData();
    formData.append('file', file);

    const response = await fetch(`${API_BASE_URL}/api/admin/upload/clubs`, {
      method: 'POST',
      credentials: 'include',
      body: formData,
    });

    if (!response.ok) {
      const error: unknown = await response.json().catch(() => null);
      throw new Error(apiErrorMessage(error, response.status, 'Не удалось загрузить файл'));
    }

    return response.json();
  },

  async uploadTeacherPhoto(file: File) {
    const formData = new FormData();
    formData.append('file', file);

    const response = await fetch(`${API_BASE_URL}/api/admin/upload/teachers`, {
      method: 'POST',
      credentials: 'include',
      body: formData,
    });

    if (!response.ok) {
      const error: unknown = await response.json().catch(() => null);
      throw new Error(apiErrorMessage(error, response.status, 'Не удалось загрузить файл'));
    }

    const result = await response.json();
    return { ...result, file_url: result.url }; // Map url to file_url for consistency
  },

  async uploadProgramImage(file: File) {
    const formData = new FormData();
    formData.append('file', file);

    const response = await fetch(`${API_BASE_URL}/api/admin/upload/programs`, {
      method: 'POST',
      credentials: 'include',
      body: formData,
    });

    if (!response.ok) {
      const error: unknown = await response.json().catch(() => null);
      throw new Error(apiErrorMessage(error, response.status, 'Не удалось загрузить файл'));
    }

    return response.json();
  },

  async uploadDocument(file: File) {
    const formData = new FormData();
    formData.append('file', file);

    const response = await fetch(`${API_BASE_URL}/api/admin/upload/documents`, {
      method: 'POST',
      credentials: 'include',
      body: formData,
    });

    if (!response.ok) {
      const error: unknown = await response.json().catch(() => null);
      throw new Error(apiErrorMessage(error, response.status, 'Не удалось загрузить файл'));
    }

    return response.json();
  },

  async uploadPartnerLogo(file: File) {
    const formData = new FormData();
    formData.append('file', file);

    const response = await fetch(`${API_BASE_URL}/api/admin/upload/partners`, {
      method: 'POST',
      credentials: 'include',
      body: formData,
    });

    if (!response.ok) {
      const error: unknown = await response.json().catch(() => null);
      throw new Error(apiErrorMessage(error, response.status, 'Не удалось загрузить файл'));
    }

    return response.json();
  },

  async uploadPageImage(file: File) {
    const formData = new FormData();
    formData.append('file', file);

    const response = await fetch(`${API_BASE_URL}/api/admin/upload/pages`, {
      method: 'POST',
      credentials: 'include',
      body: formData,
    });

    if (!response.ok) {
      const error: unknown = await response.json().catch(() => null);
      throw new Error(apiErrorMessage(error, response.status, 'Не удалось загрузить файл'));
    }

    return response.json();
  },

  async deleteFile(filePath: string) {
    return fetchWithAuth('/api/admin/upload/file', {
      method: 'DELETE',
      body: JSON.stringify({ file_path: filePath }),
    });
  },
};

// ==================== PAGES API ====================

export const pagesAPI = {
  async getAll(params?: { archived_items?: boolean; sort?: AdminSort;
    is_published?: boolean;
    template_type?: string;
    search?: string;
    skip?: number;
    limit?: number;
  }) {
    const query = new URLSearchParams();
    if (params?.is_published !== undefined) query.append('is_published', params.is_published.toString());
    if (params?.template_type) query.append('template_type', params.template_type);
    if (params?.search) query.append('search', params.search);
    if (params?.sort) query.set('sort', params.sort);
    if (params?.archived_items) query.set("archived_items", "true");
    if (params?.skip) query.append('skip', params.skip.toString());
    if (params?.limit) query.append('limit', params.limit.toString());

    return fetchWithAuth(`/api/admin/pages?${query.toString()}`);
  },

  async restore(id: number) {
    return fetchWithAuth('/api/admin/pages/' + id + '/restore', { method: 'POST' });
  },

  async getById(id: number) {
    return fetchWithAuth(`/api/admin/pages/${id}`);
  },

  async create(data: any) {
    return fetchWithAuth('/api/admin/pages', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async update(id: number, data: any) {
    return fetchWithAuth(`/api/admin/pages/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  async delete(id: number) {
    return fetchWithAuth(`/api/admin/pages/${id}`, {
      method: 'DELETE',
    });
  },

  async getBySlug(slug: string) {
    // Next's router can expose an already-percent-encoded Unicode segment.
    // Normalize exactly once before constructing the API URL.
    let decoded = slug;
    try { decoded = decodeURIComponent(slug); } catch { /* reject server-side if malformed */ }
    return fetchPublicJson('/api/admin/pages/slug/' + encodeURIComponent(decoded));
  },

  async getMenuPages() {
    return fetchPublicJson(`/api/admin/pages/menu/all`);
  },
};

// ==================== SETTINGS API ====================

export const settingsAPI = {
  async getAll(category?: string) {
    const query = category ? `?category=${category}` : '';
    return fetchWithAuth(`/api/admin/settings${query}`);
  },

  async getPublic() {
    return fetchPublicJson(`/api/admin/settings/public`);
  },

  async getById(id: number) {
    return fetchWithAuth(`/api/admin/settings/${id}`);
  },

  async create(data: {
    key: string;
    value?: string;
    category?: string;
    description?: string;
  }) {
    return fetchWithAuth('/api/admin/settings', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async update(id: number, data: any) {
    return fetchWithAuth(`/api/admin/settings/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  async bulkUpdate(settings: Record<string, string>) {
    return fetchWithAuth('/api/admin/settings/bulk-update', {
      method: 'POST',
      body: JSON.stringify({ settings }),
    });
  },

  async delete(id: number) {
    return fetchWithAuth(`/api/admin/settings/${id}`, {
      method: 'DELETE',
    });
  },
};

// ==================== TEACHERS API ====================

export const teachersAPI = {
  async getAll(params?: { sort?: AdminSort;
    category?: string;
    search?: string;
    skip?: number;
    limit?: number;
    includeInactive?: boolean;
  }) {
    const query = new URLSearchParams();
    if (params?.includeInactive) query.append('include_inactive', 'true');
    if (params?.category) query.append('category', params.category);
    if (params?.search) query.append('search', params.search);
    if (params?.sort) query.set('sort', params.sort);
    if (params?.skip) query.append('skip', params.skip.toString());
    if (params?.limit) query.append('limit', params.limit.toString());

    return fetchWithAuth(`/api/admin/teachers?${query.toString()}`);
  },

  async getPublic(category?: string) {
    const query = category ? `?category=${category}` : '';
    return fetchPublicJson(`/api/admin/teachers/public${query}`);
  },

  async getById(id: number) {
    return fetchWithAuth(`/api/admin/teachers/${id}`);
  },

  async create(data: any) {
    return fetchWithAuth('/api/admin/teachers', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async update(id: number, data: any) {
    return fetchWithAuth(`/api/admin/teachers/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  async delete(id: number) {
    return fetchWithAuth(`/api/admin/teachers/${id}`, {
      method: 'DELETE',
    });
  },
  async restore(id: number) {
    return fetchWithAuth(`/api/admin/teachers/${id}/restore`, {
      method: 'POST',
    });
  },
};

// ==================== PROGRAMS API ====================

export const programsAPI = {
  async getAll(params?: { sort?: AdminSort;
    category?: string;
    search?: string;
    skip?: number;
    limit?: number;
  }) {
    const query = new URLSearchParams();
    if (params?.category) query.append('category', params.category);
    if (params?.search) query.append('search', params.search);
    if (params?.sort) query.set('sort', params.sort);
    if (params?.skip) query.append('skip', params.skip.toString());
    if (params?.limit) query.append('limit', params.limit.toString());

    return fetchWithAuth(`/api/admin/programs?${query.toString()}`);
  },

  async getPublic(category?: string) {
    const query = category ? `?category=${category}` : '';
    return fetchPublicJson(`/api/admin/programs/public${query}`);
  },

  async getBySlugPublic(slug: string) {
    return fetchPublicJson(`/api/admin/programs/public/${apiSlug(slug)}`);
  },

  async getById(id: number) {
    return fetchWithAuth(`/api/admin/programs/${id}`);
  },

  async create(data: any) {
    return fetchWithAuth('/api/admin/programs', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async update(id: number, data: any) {
    return fetchWithAuth(`/api/admin/programs/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  async delete(id: number) {
    return fetchWithAuth(`/api/admin/programs/${id}`, {
      method: 'DELETE',
    });
  },
};

// ==================== DOCUMENTS API ====================

export const documentsAPI = {
  async getAll(params?: { sort?: AdminSort;
    category?: string;
    search?: string;
    skip?: number;
    limit?: number;
  }) {
    const query = new URLSearchParams();
    if (params?.category) query.append('category', params.category);
    if (params?.search) query.append('search', params.search);
    if (params?.sort) query.set('sort', params.sort);
    if (params?.skip) query.append('skip', params.skip.toString());
    if (params?.limit) query.append('limit', params.limit.toString());

    return fetchWithAuth(`/api/admin/documents?${query.toString()}`);
  },

  async getPublic(category?: string) {
    const query = category ? `?category=${category}` : '';
    return fetchPublicJson(`/api/admin/documents/public${query}`);
  },

  async getById(id: number) {
    return fetchWithAuth(`/api/admin/documents/${id}`);
  },

  async create(data: any) {
    return fetchWithAuth('/api/admin/documents', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async update(id: number, data: any) {
    return fetchWithAuth(`/api/admin/documents/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  async delete(id: number) {
    return fetchWithAuth(`/api/admin/documents/${id}`, {
      method: 'DELETE',
    });
  },

  async incrementDownload(id: number) {
    return fetch(`${API_BASE_URL}/api/admin/documents/public/${id}/download`, {
      method: 'POST',
    });
  },
};

// ==================== PARTNERS API ====================

export const partnersAPI = {
  async getAll(params?: { sort?: AdminSort; search?: string; skip?: number; limit?: number }) {
    const query = new URLSearchParams();
    if (params?.search) query.append('search', params.search);
    if (params?.sort) query.set('sort', params.sort);
    if (params?.skip) query.append('skip', String(params.skip));
    if (params?.limit) query.append('limit', String(params.limit));
    return fetchWithAuth('/api/admin/partners?' + query.toString());
  },

  async getPublic() {
    return fetchPublicJson(`/api/admin/partners/public`);
  },

  async getById(id: number) {
    return fetchWithAuth(`/api/admin/partners/${id}`);
  },

  async create(data: any) {
    return fetchWithAuth('/api/admin/partners', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async update(id: number, data: any) {
    return fetchWithAuth(`/api/admin/partners/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  async delete(id: number) {
    return fetchWithAuth(`/api/admin/partners/${id}`, {
      method: 'DELETE',
    });
  },
};

