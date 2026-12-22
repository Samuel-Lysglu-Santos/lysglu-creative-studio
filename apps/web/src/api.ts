export type User = { id: string; email: string; created_at: string }
export type Project = { id: string; name: string; description: string; format: string; status: string; created_at: string; updated_at: string }
export type Generation = { id: string; project_id: string; scene_id: string | null; provider: string; model: string; prompt: string; settings_json: Record<string, unknown>; status: string; provider_task_id: string | null; result_url: string | null; error_message: string | null; actual_credits: number | null; created_at: string; updated_at: string }
export type Quote = { quote_id: string; provider: string; model: string; estimated_credits: number | null; estimated_usd: number | null; pricing_source: string; is_live_quote: boolean; expires_at: string; requires_user_approval: boolean }

const API = '/api'
let accessToken = sessionStorage.getItem('lysglu_access_token') || ''
export function setAccessToken(token: string) {
  accessToken = token
  if (token) sessionStorage.setItem('lysglu_access_token', token)
  else sessionStorage.removeItem('lysglu_access_token')
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers || {})
  headers.set('Accept', 'application/json')
  if (options.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json')
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`)
  const response = await fetch(`${API}${path}`, { ...options, headers })
  if (response.status === 204) return undefined as T
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(data.detail || `Erro ${response.status}`)
  return data as T
}

export const api = {
  health: () => fetch(`${API}/health`).then(r => r.json()),
  download: async (path: string) => {
    const url = path.startsWith('/api/') ? path : `${API}${path.startsWith('/') ? '' : '/'}${path}`
    const response = await fetch(url, { headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {} })
    if (!response.ok) { const data = await response.json().catch(() => ({})); throw new Error(data.detail || `Falha no download (${response.status})`) }
    return response.blob()
  },
  register: (email: string, password: string) => request<{access_token: string; user: User}>('/auth/register', {method:'POST', body:JSON.stringify({email,password})}),
  login: (email: string, password: string) => request<{access_token: string; user: User}>('/auth/login', {method:'POST', body:JSON.stringify({email,password})}),
  me: () => request<User>('/auth/me'),
  projects: () => request<Project[]>('/projects'),
  createProject: (payload: {name: string; description: string; format: string}) => request<Project>('/projects', {method:'POST', body:JSON.stringify(payload)}),
  patchProject: (id: string, payload: Partial<Project>) => request<Project>(`/projects/${id}`, {method:'PATCH', body:JSON.stringify(payload)}),
  scenes: (projectId: string) => request<any[]>(`/projects/${projectId}/scenes`),
  createScene: (projectId: string, payload: {title:string; synopsis:string; prompt:string}) => request<any>(`/projects/${projectId}/scenes`, {method:'POST', body:JSON.stringify(payload)}),
  providers: () => request<{providers:any[];models:any[]}>('/providers'),
  saveProvider: (id: string, api_key: string) => request<any>(`/providers/${id}/credentials`, {method:'PUT', body:JSON.stringify({api_key})}),
  deleteProvider: (id: string) => request<void>(`/providers/${id}/credentials`, {method:'DELETE'}),
  estimate: (payload: any) => request<Quote>('/generations/estimate', {method:'POST', body:JSON.stringify(payload)}),
  approveQuote: (quoteId: string) => request<any>(`/generation-quotes/${quoteId}/approve`, {method:'POST'}),
  createGeneration: (payload: any) => request<Generation>('/generations', {method:'POST', body:JSON.stringify(payload)}),
  generation: (id: string) => request<Generation>(`/generations/${id}`),
  generations: (projectId: string) => request<Generation[]>(`/projects/${projectId}/generations`),
  assets: (projectId?: string) => request<any[]>(`/assets${projectId ? `?project_id=${projectId}` : ''}`),
  createAgentToken: () => request<{token:string; label:string; warning:string}>('/settings/agent-token', {method:'POST'}),
  agentTokens: () => request<any[]>('/settings/agent-tokens'),
  revokeAgentToken: (id: string) => request<void>(`/settings/agent-tokens/${id}`, {method:'DELETE'}),
}