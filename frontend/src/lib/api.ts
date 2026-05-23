// API Base URL
const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

// Helper function to get auth token from cookies
function getAuthToken(): string | null {
  if (typeof document === 'undefined') return null;
  const cookies = document.cookie.split(';');
  const authCookie = cookies.find(c => c.trim().startsWith('auth_token='));
  return authCookie ? authCookie.split('=')[1] : null;
}

// Helper function to make authenticated requests
async function fetchWithAuth(url: string, options: RequestInit = {}) {
  const token = getAuthToken();

  console.log(`[API] Calling: ${url}`);
  console.log(`[API] Token exists: ${!!token}`);

  const headers: HeadersInit = {
    'Content-Type': 'application/json',
    ...options.headers,
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  try {
    const fullUrl = `${API_BASE_URL}${url}`;
    console.log(`[API] Full URL: ${fullUrl}`);

    const response = await fetch(fullUrl, {
      ...options,
      headers,
    });

    console.log(`[API] Response status: ${response.status}`);

    if (!response.ok) {
      const error = await response.json().catch(() => ({ detail: 'Request failed' }));
      console.error(`[API] Error response:`, error);
      throw new Error(error.detail || `HTTP ${response.status}: ${response.statusText}`);
    }

    const data = await response.json();
    console.log(`[API] Success:`, data);
    return data;
  } catch (error: any) {
    console.error(`[API] Exception for ${url}:`, error);
    throw error;
  }
}

// ==================== AUTH API ====================

export const authAPI = {
  async login(email: string, password: string) {
    const response = await fetch(`${API_BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ detail: 'Login failed' }));
      throw new Error(error.detail || 'Login failed');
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

  logout() {
    document.cookie = 'auth_token=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT';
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

// ==================== CLUBS API ====================

export const clubsAPI = {
  async getAllClubs() {
    return fetchWithAuth('/api/clubs');
  },

  async getClubById(id: number) {
    return fetchWithAuth(`/api/clubs/${id}`);
  },

  async getClubBySlug(slug: string) {
    return fetchWithAuth(`/api/clubs/slug/${slug}`);
  },

  async getMyClubs() {
    return fetchWithAuth('/api/clubs/my-clubs');
  },

  async joinClub(clubId: number) {
    return fetchWithAuth('/api/clubs/join', {
      method: 'POST',
      body: JSON.stringify({ club_id: clubId }),
    });
  },

  async leaveClub(clubId: number) {
    return fetchWithAuth(`/api/clubs/leave/${clubId}`, {
      method: 'DELETE',
    });
  },
};

// ==================== ADMIN API ====================

export const adminAPI = {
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

  async listUsers(params?: { skip?: number; limit?: number; role?: string }) {
    const query = new URLSearchParams();
    if (params?.skip) query.append('skip', params.skip.toString());
    if (params?.limit) query.append('limit', params.limit.toString());
    if (params?.role) query.append('role', params.role);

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

  // Clubs
  async createClub(data: {
    name: string;
    description?: string;
    category?: string;
    is_active?: boolean;
  }) {
    return fetchWithAuth('/api/admin/clubs', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async listClubs(params?: { skip?: number; limit?: number; include_inactive?: boolean }) {
    const query = new URLSearchParams();
    if (params?.skip) query.append('skip', params.skip.toString());
    if (params?.limit) query.append('limit', params.limit.toString());
    if (params?.include_inactive) query.append('include_inactive', 'true');

    return fetchWithAuth(`/api/admin/clubs?${query.toString()}`);
  },

  async updateClub(clubId: number, data: any) {
    return fetchWithAuth(`/api/admin/clubs/${clubId}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  async deactivateClub(clubId: number) {
    return fetchWithAuth(`/api/admin/clubs/${clubId}`, {
      method: 'DELETE',
    });
  },
};
