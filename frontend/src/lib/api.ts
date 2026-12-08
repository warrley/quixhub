import type {
  CalendarEvent,
  CommentStatus,
  DayMenu,
  Discipline,
  DisciplineProfessorStats,
  FeedbackComment,
  Material,
  MaterialType,
  MyFeedback,
  MyFeedbackItem,
  Offering,
  OfferingSearchResult,
  OfferingStats,
  OfferingWithDiscipline,
  PendingComment,
  WeekMenu,
} from '@/data/types';

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api';

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

function flattenError(error: unknown): string {
  if (typeof error === 'string') return error;
  if (error && typeof error === 'object') {
    const firstField = Object.values(error as Record<string, unknown>)[0];
    if (Array.isArray(firstField) && typeof firstField[0] === 'string') return firstField[0];
  }
  return 'Algo deu errado.';
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const isFormData = typeof FormData !== 'undefined' && init?.body instanceof FormData;
  const headers = new Headers(init?.headers);
  if (init?.body && !isFormData && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    credentials: 'include',
    headers,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new ApiError(res.status, body.error ? flattenError(body.error) : `Request failed: ${res.status}`);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

function parseFilenameFromDisposition(header: string | null): string | null {
  if (!header) return null;
  const utf8Match = /filename\*=UTF-8''([^;]+)/i.exec(header);
  if (utf8Match?.[1]) {
    try {
      return decodeURIComponent(utf8Match[1].trim());
    } catch {
      return utf8Match[1].trim();
    }
  }
  const plainMatch = /filename="([^"]+)"|filename=([^;]+)/i.exec(header);
  const raw = plainMatch?.[1] ?? plainMatch?.[2];
  return raw ? raw.trim() : null;
}

export interface CurrentUser {
  id: string;
  name: string;
  email: string;
  course: string | null;
  role: string;
}

export interface SubmitFeedbackInput {
  materialQuality?: number;
  examDifficulty?: number;
  workDifficulty?: number;
  attendance?: 'sempre' | 'as_vezes' | 'nao_cobra';
  groupWork?: 'frequente' | 'raro' | 'nao_tem';
  comment?: string | null;
}

export const api = {
  register: (data: { name: string; email: string; password: string; course?: string }) =>
    request<{ user: CurrentUser }>('/auth/register', { method: 'POST', body: JSON.stringify(data) }).then(
      (r) => r.user,
    ),
  login: (data: { email: string; password: string }) =>
    request<{ user: CurrentUser }>('/auth/login', { method: 'POST', body: JSON.stringify(data) }).then((r) => r.user),
  logout: () => request<void>('/auth/logout', { method: 'POST' }),
  me: () => request<{ user: CurrentUser }>('/auth/me').then((r) => r.user),

  getDisciplines: () => request<{ disciplines: Discipline[] }>('/disciplines').then((r) => r.disciplines),
  getDiscipline: (id: string) => request<{ discipline: Discipline }>(`/disciplines/${id}`).then((r) => r.discipline),

  getMaterials: (params?: { disciplineId?: string; type?: MaterialType }) => {
    const qs = new URLSearchParams();
    if (params?.disciplineId) qs.set('disciplineId', params.disciplineId);
    if (params?.type) qs.set('type', params.type);
    const suffix = qs.toString();
    return request<{ materials: Material[] }>(`/materials${suffix ? `?${suffix}` : ''}`).then((r) => r.materials);
  },
  getMaterialsByDiscipline: (disciplineId: string) =>
    request<{ materials: Material[] }>(`/materials?disciplineId=${encodeURIComponent(disciplineId)}`).then(
      (r) => r.materials,
    ),
  getMyMaterials: () => request<{ materials: Material[] }>('/materials/mine').then((r) => r.materials),
  getMaterial: (id: string) =>
    request<{ material: Material }>(`/materials/${encodeURIComponent(id)}`).then((r) => r.material),
  uploadMaterial: (formData: FormData) =>
    request<{ material: Material }>('/materials', { method: 'POST', body: formData }).then((r) => r.material),
  markMaterialHelpful: (id: string) =>
    request<void>(`/materials/${encodeURIComponent(id)}/helpful`, { method: 'POST' }),
  fetchMaterialPreview: async (id: string) => {
    const res = await fetch(`${API_BASE}/materials/${encodeURIComponent(id)}/preview`, {
      credentials: 'include',
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new ApiError(res.status, body.error ? flattenError(body.error) : `Request failed: ${res.status}`);
    }
    const contentType = res.headers.get('Content-Type') ?? '';
    const blob = await res.blob();
    return { blob, contentType };
  },
  downloadMaterial: async (id: string, fallbackName: string) => {
    const res = await fetch(`${API_BASE}/materials/${encodeURIComponent(id)}/download`, {
      credentials: 'include',
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new ApiError(res.status, body.error ? flattenError(body.error) : `Request failed: ${res.status}`);
    }
    const blob = await res.blob();
    const filename = parseFilenameFromDisposition(res.headers.get('Content-Disposition')) || fallbackName;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },
  getPendingMaterials: () => request<{ materials: Material[] }>('/materials/pending').then((r) => r.materials),
  approveMaterial: (id: string) =>
    request<{ material: Material }>(`/materials/${encodeURIComponent(id)}/approve`, { method: 'POST' }).then(
      (r) => r.material,
    ),
  rejectMaterial: (id: string) =>
    request<{ material: Material }>(`/materials/${encodeURIComponent(id)}/reject`, { method: 'POST' }).then(
      (r) => r.material,
    ),

  getOfferingsByDiscipline: (disciplineId: string) =>
    request<{ offerings: Offering[] }>(`/offerings?disciplineId=${encodeURIComponent(disciplineId)}`).then(
      (r) => r.offerings,
    ),
  searchOfferings: (query: string) =>
    request<{ offerings: OfferingSearchResult[] }>(`/offerings/search?q=${encodeURIComponent(query)}`).then(
      (r) => r.offerings,
    ),
  getOffering: (id: string) =>
    request<{ offering: OfferingWithDiscipline }>(`/offerings/${id}`).then((r) => r.offering),
  findOrCreateOffering: (data: { disciplineId: string; professor: string; semester: string }) =>
    request<{ offering: Offering }>('/offerings', { method: 'POST', body: JSON.stringify(data) }).then(
      (r) => r.offering,
    ),

  submitFeedback: (offeringId: string, data: SubmitFeedbackInput) =>
    request<{ ok: true; commentStatus: CommentStatus | null }>('/feedback', {
      method: 'POST',
      body: JSON.stringify({ offeringId, ...data }),
    }),
  getPendingComments: () =>
    request<{ comments: PendingComment[] }>('/feedback/pending').then((r) => r.comments),
  approveComment: (id: string) =>
    request<{ ok: true }>(`/feedback/${encodeURIComponent(id)}/approve`, { method: 'POST' }),
  rejectComment: (id: string) =>
    request<{ ok: true }>(`/feedback/${encodeURIComponent(id)}/reject`, { method: 'POST' }),
  getOfferingStats: (offeringId: string) =>
    request<{ stats: OfferingStats }>(`/feedback/offering/${offeringId}/stats`).then((r) => r.stats),
  getOfferingComments: (offeringId: string) =>
    request<{ comments: FeedbackComment[] }>(`/feedback/offering/${offeringId}/comments`).then((r) => r.comments),
  getMyFeedback: (offeringId: string) =>
    request<{ feedback: MyFeedback | null }>(`/feedback/offering/${offeringId}/mine`).then((r) => r.feedback),
  getMyFeedbackList: () =>
    request<{ feedback: MyFeedbackItem[] }>('/feedback/mine').then((r) => r.feedback),
  deleteMyFeedback: (offeringId: string) =>
    request<void>(`/feedback/offering/${offeringId}/mine`, { method: 'DELETE' }),
  getDisciplineStats: (disciplineId: string) =>
    request<{ professors: DisciplineProfessorStats[] }>(`/feedback/discipline/${disciplineId}`).then(
      (r) => r.professors,
    ),
  getDisciplineStatsBulk: (disciplineIds: string[]) =>
    request<{ stats: Record<string, DisciplineProfessorStats[]> }>(
      `/feedback/discipline-stats?ids=${encodeURIComponent(disciplineIds.join(','))}`,
    ).then((r) => r.stats),

  /** `week` is any date in the wanted week (YYYY-MM-DD); omitted → the backend's default week. */
  getWeekMenu: (week?: string) =>
    request<{ menu: WeekMenu }>(week ? `/menu?week=${encodeURIComponent(week)}` : '/menu').then((r) => r.menu),
  getTodayMenu: () => request<{ day: DayMenu }>('/menu/today').then((r) => r.day),

  getCalendarEvents: (from: string, to: string) =>
    request<{ events: CalendarEvent[] }>(
      `/calendar?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
    ).then((r) => r.events),
  getCalendarEvent: (id: string) =>
    request<{ event: CalendarEvent }>(`/calendar/${encodeURIComponent(id)}`).then((r) => r.event),
  createCalendarEvent: (data: {
    disciplineId: string;
    title: string;
    date: string;
    kind: CalendarEvent['kind'];
    linkedMaterialId?: string;
  }) =>
    request<{ event: CalendarEvent }>('/calendar', {
      method: 'POST',
      body: JSON.stringify(data),
    }).then((r) => r.event),
  setCalendarConfirmation: (id: string, confirmed: boolean) =>
    request<void>(`/calendar/${encodeURIComponent(id)}/confirmation`, {
      method: 'POST',
      body: JSON.stringify({ confirmed }),
    }),
  deleteCalendarEvent: (id: string) =>
    request<void>(`/calendar/${encodeURIComponent(id)}`, { method: 'DELETE' }),
};
