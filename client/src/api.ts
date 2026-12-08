import type {
  AdminPostRow,
  AdminSettings,
  AiStatus,
  Kind,
  Meta,
  Post,
  PostInput,
  PostSummary,
  ResponseMessage,
  SearchQuery,
  SearchResult,
  Stats,
  Status,
} from './types';

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

interface RequestOptions {
  json?: unknown;
  form?: FormData;
  token?: string;
  admin?: string;
}

async function request<T>(method: string, url: string, { json, form, token, admin }: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = {};
  if (token) headers['x-manage-token'] = token;
  if (admin) headers['x-admin-token'] = admin;
  let body: BodyInit | undefined;
  if (json !== undefined) {
    headers['content-type'] = 'application/json';
    body = JSON.stringify(json);
  } else if (form) {
    body = form;
  }

  let res: Response;
  try {
    res = await fetch(url, { method, headers, body });
  } catch {
    throw new ApiError(0, 'Нема врска со серверот. Провери ја интернет врската и обиди се повторно.');
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, data?.error ?? `Барањето не успеа (${res.status}).`);
  return data as T;
}

function formOf(fields: Record<string, string>, files: File[] = [], fileField = 'images') {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) form.append(key, value);
  for (const file of files) form.append(fileField, file, file.name);
  return form;
}

export const api = {
  meta: () => request<Meta>('GET', '/api/meta'),
  stats: () => request<Stats>('GET', '/api/stats'),
  aiStatus: () => request<AiStatus>('GET', '/api/ai-status'),

  listPosts(params: { kind?: Kind | ''; status?: Status | 'all'; category?: string; offset?: number; limit?: number }) {
    const qs = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) if (value !== undefined && value !== '') qs.set(key, String(value));
    return request<{ items: PostSummary[]; total: number }>('GET', `/api/posts?${qs}`);
  },

  getPost: (id: number | string) => request<{ post: Post }>('GET', `/api/posts/${id}`),
  matches: (id: number | string) => request<{ results: SearchResult[] }>('GET', `/api/posts/${id}/matches`),

  createPost: (kind: Kind, input: PostInput, files: File[]) =>
    request<{ post: Post; manageToken: string }>('POST', '/api/posts', {
      form: formOf({ kind, ...input, alertsEnabled: String(input.alertsEnabled) }, files),
    }),

  respond: (id: number, body: { name: string; contact: string; message: string; verificationAnswer: string }) =>
    request<{ ok: true }>('POST', `/api/posts/${id}/responses`, { json: body }),

  search(q: SearchQuery) {
    const form = formOf(
      { text: q.text, place: q.place, room: q.room, kind: q.kind, status: q.includeResolved ? 'all' : 'open' },
      q.image ? [q.image] : [],
      'image',
    );
    return request<{ usedAi: boolean; ai: AiStatus; results: SearchResult[] }>('POST', '/api/search', { form });
  },

  // ---- Owner only: these need the post's secret manage token ----
  manage: (id: number | string, token: string) =>
    request<{ post: Post; responses: ResponseMessage[] }>('GET', `/api/posts/${id}/manage`, { token }),
  updatePost: (id: number, token: string, input: Partial<PostInput>) =>
    request<{ post: Post }>('PATCH', `/api/posts/${id}`, { token, json: input }),
  setStatus: (id: number, token: string, status: Status, note = '') =>
    request<{ post: Post }>('POST', `/api/posts/${id}/status`, { token, json: { status, note } }),
  addImages: (id: number, token: string, files: File[]) =>
    request<{ post: Post }>('POST', `/api/posts/${id}/images`, { token, form: formOf({}, files) }),
  deleteImage: (id: number, token: string, imageId: number) =>
    request<{ post: Post }>('DELETE', `/api/posts/${id}/images/${imageId}`, { token }),
  deletePost: (id: number, token: string) => request<{ ok: true }>('DELETE', `/api/posts/${id}`, { token }),

  // The token comes from the "stop these emails" link in a match alert.
  alertsOff: (token: string) => request<{ title: string }>('POST', `/api/alerts/off?token=${encodeURIComponent(token)}`),

  // ---- Admin panel: these need the token from adminLogin ----
  adminLogin: (password: string) =>
    request<{ token: string; expiresAt: string }>('POST', '/api/admin/login', { json: { password } }),

  adminPosts(token: string, params: { q?: string; kind?: Kind | ''; status?: Status | 'all'; offset?: number }) {
    const qs = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) if (value !== undefined && value !== '') qs.set(key, String(value));
    return request<{ items: AdminPostRow[]; total: number }>('GET', `/api/admin/posts?${qs}`, { admin: token });
  },
  adminSetStatus: (token: string, id: number, status: Status) =>
    request<{ post: AdminPostRow }>('POST', `/api/admin/posts/${id}/status`, { admin: token, json: { status } }),
  adminDeletePost: (token: string, id: number) =>
    request<{ ok: true }>('DELETE', `/api/admin/posts/${id}`, { admin: token }),

  adminSettings: (token: string) => request<AdminSettings>('GET', '/api/admin/settings', { admin: token }),
  adminSaveSetting: <K extends keyof AdminSettings>(token: string, key: K, value: AdminSettings[K]) =>
    request<{ value: AdminSettings[K] }>('PUT', `/api/admin/settings/${key}`, { admin: token, json: { value } }),
};
