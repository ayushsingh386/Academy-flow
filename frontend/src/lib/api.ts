import { supabase } from './supabase';

/**
 * Fetch with Authentication
 * Refactored to use environment variables for the API base URL.
 * Fallback to localhost:5000 for local development.
 */
/**
 * API Configuration
 * Uses environment variable VITE_API_URL if present, otherwise defaults to localhost.
 */
const rawApiUrl = import.meta.env.VITE_API_URL || 'http://127.0.0.1:5000/api';
// Ensure the URL ends with /api (without trailing slash)
export const API_URL = rawApiUrl.replace(/\/$/, '').endsWith('/api') 
  ? rawApiUrl.replace(/\/$/, '') 
  : `${rawApiUrl.replace(/\/$/, '')}/api`;

// Simple in-memory cache for API GET responses
export const apiCache = new Map<string, { data: any; timestamp: number }>();

// Synchronously check the cache for initializing state
export const getCachedData = <T = any>(endpoint: string): T | null => {
  const cached = apiCache.get(endpoint);
  if (cached && Date.now() - cached.timestamp < 5 * 60 * 1000) { // 5 minutes TTL
    return cached.data as T;
  }
  return null;
};

// Invalidate prefix-based cache entries on writes
const invalidateCache = (endpoint: string) => {
  const match = endpoint.match(/^\/([^/?]+)/);
  if (match) {
    const resource = match[1];
    const relatedResources = new Set([resource]);
    
    // Group related resources that share dependencies
    if (['coaches', 'managers', 'staff'].includes(resource)) {
      relatedResources.add('coaches');
      relatedResources.add('managers');
      relatedResources.add('staff');
    }
    if (['students', 'batches', 'attendance'].includes(resource)) {
      relatedResources.add('students');
      relatedResources.add('batches');
      relatedResources.add('attendance');
    }
    
    for (const key of apiCache.keys()) {
      const keyMatch = key.match(/^\/([^/?]+)/);
      if (keyMatch && relatedResources.has(keyMatch[1])) {
        apiCache.delete(key);
      }
    }
  }
};

/**
 * Fetch Public (No Authentication)
 * Use this for login, signup, and public check-in pages.
 */
export const fetchPublic = async <T = any>(endpoint: string, options: RequestInit = {}): Promise<T> => {
  const response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.message || errorData.error || 'Request Failed');
  }

  const json = await response.json();
  return json.success ? json.data : json;
};

/**
 * Fetch with Authentication
 * Automatically attaches Supabase or Staff tokens.
 */
export const fetchWithAuth = async <T = any>(
  endpoint: string, 
  options: RequestInit & { isBlob?: boolean; bypassCache?: boolean } = {}
): Promise<T> => {
  const method = options.method || 'GET';
  const isGet = method === 'GET';

  // 1. Check cache for GET requests
  if (isGet && !options.bypassCache) {
    const cached = apiCache.get(endpoint);
    if (cached && Date.now() - cached.timestamp < 5 * 60 * 1000) {
      return cached.data as T;
    }
  }

  // 2. Get current session or staff token
  const { data: { session } } = await supabase.auth.getSession();
  let token = session?.access_token;
  let academyId = session?.user?.user_metadata?.academy_id;

  if (!token) {
    const staffToken = localStorage.getItem('staff_token');
    if (staffToken) {
      token = staffToken;
      try {
        const payload = JSON.parse(atob(staffToken.split('.')[1]));
        academyId = payload.academyId;
      } catch (e) {
        console.warn('Failed to parse staff token', e);
      }
    }
  }

  if (!token) {
    throw new Error('No active session. Please log in.');
  }

  // Sanitization: Ensure it's not a mock string or missing
  if (!academyId || academyId === 'undefined' || academyId === 'null') {
    academyId = '00000000-0000-0000-0000-000000000000';
  }

  // 3. Standardize headers
  const headers: Record<string, string> = {
    'Authorization': `Bearer ${token}`,
    'x-academy-id': academyId,
    ...((options.headers as Record<string, string>) || {}),
  };

  // Only set Content-Type if not blob, not FormData, and not already set
  const isFormData = options.body instanceof FormData;
  if (!options.isBlob && !isFormData && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  // 4. Perform request
  const response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers,
  });

  // 5. Handle non-ok responses
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    
    // Global 401 handling
    if (response.status === 401) {
      localStorage.removeItem('staff_token');
    }
    
    throw new Error(errorData.message || errorData.error || 'API Request Failed');
  }

  if (options.isBlob) {
    return response as unknown as T;
  }

  const json = await response.json();
  const data = json.success ? json.data : json;

  // 6. Update cache or invalidate
  if (isGet) {
    apiCache.set(endpoint, { data, timestamp: Date.now() });
  } else {
    invalidateCache(endpoint);
  }

  return data;
};
