import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Activity, Aperture, ArrowUpRight, Bell, BookOpen, Check, ChevronDown, CircleHelp,
  Command, Film, FolderKanban, Image, Layers3, LoaderCircle, LockKeyhole, LogOut,
  Menu, MoreHorizontal, Plus, Settings2, ShieldCheck, Sparkles, WandSparkles, X,
  Zap, Copy, KeyRound, AlertTriangle, RefreshCw, Video, LayoutDashboard,
} from 'lucide-react'
import { api, setAccessToken, type Generation, type Project, type Quote, type User } from './api'

type Page = 'overview' | 'projects' | 'create' | 'queue' | 'library' | 'settings'

const navItems: {id:Page; label:string; icon:any; group:string}[] = [
  {id:'overview', label:'Visão geral', icon:LayoutDashboard, group:'Workspace'},
  {id:'projects', label:'Projetos', icon:FolderKanban, group:'Workspace'},
  {id:'create', label:'Criar vídeo', icon:WandSparkles, group:'Production'},
  {id:'queue', label:'Fila de produção', icon:Activity, group:'Production'},
  {id:'library', label:'Biblioteca', icon:Layers3, group:'Production'},
  {id:'settings', label:'Configurações', icon:Settings2, group:'System'},
]

function prettyStatus(status: string) {
  const map: Record<string,string> = {queued:'Na fila', submitting:'Enviando ao provedor', processing:'Processando', completed:'Concluído', failed:'Falhou', timed_out:'Tempo excedido', canceled:'Cancelado', queue_error:'Fila indisponível', submission_unknown:'Envio a confirmar'}
  return map[status] || status
}
function timeAgo(date: string) {
  const diff = Math.max(0, Date.now() - new Date(date).getTime())
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return 'agora'
  if (mins < 60) return `há ${mins} min`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `há ${hrs} h`
  return new Date(date).toLocaleDateString('pt-BR')
}
function formatMoney(value: number | null | undefined) {
  return value == null ? 'Sem estimativa' : new Intl.NumberFormat('pt-BR', {style:'currency',currency:'USD'}).format(value)
}

export default function App() {
  const [token, setToken] = useState(sessionStorage.getItem('lysglu_access_token') || '')
  const [user, setUser] = useState<User | null>(null)
  const [page, setPage] = useState<Page>('overview')
  const [projects, setProjects] = useState<Project[]>([])
  const [selectedProjectId, setSelectedProjectId] = useState('')
  const [generations, setGenerations] = useState<Generation[]>([])
  const [assets, setAssets] = useState<any[]>([])
  const [providers, setProviders] = useState<any[]>([])
  const [models, setModels] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [toast, setToast] = useState('')
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [authMode, setAuthMode] = useState<'login'|'register'>('register')
  const [showCreateProject, setShowCreateProject] = useState(false)
  const [showSceneEditor, setShowSceneEditor] = useState(false)
  const [newProjectName, setNewProjectName] = useState('')
  const [newProjectDescription, setNewProjectDescription] = useState('')
  const [newProjectFormat, setNewProjectFormat] = useState('series')
  const [sceneTitle, setSceneTitle] = useState('')
  const [sceneSynopsis, setSceneSynopsis] = useState('')
  const [scenes, setScenes] = useState<any[]>([])
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [providerKey, setProviderKey] = useState('')
  const [agentToken, setAgentToken] = useState('')
  const [agentTokens, setAgentTokens] = useState<any[]>([])
  const [quote, setQuote] = useState<Quote | null>(null)
  const [quotePayload, setQuotePayload] = useState<any>(null)
  const [prompt, setPrompt] = useState('')
  const [duration, setDuration] = useState(5)
  const [resolution, setResolution] = useState('480p')
  const [ratio, setRatio] = useState('16:9')
  const [selectedModel, setSelectedModel] = useState('kling_4_5')
  const [refreshing, setRefreshing] = useState(false)

  const selectedProject = useMemo(() => projects.find(p => p.id === selectedProjectId) || null, [projects, selectedProjectId])
  const activeJobs = generations.filter(g => ['queued','submitting','processing'].includes(g.status))

  const notify = useCallback((message: string) => {
    setToast(message)
    window.setTimeout(() => setToast(''), 3600)
  }, [])

  const loadCore = useCallback(async () => {
    if (!token) return
    setRefreshing(true)
    try {
      const [projectRows, providerData, assetRows, tokenRows] = await Promise.all([
        api.projects(), api.providers(), api.assets(), api.agentTokens(),
      ])
      setProjects(projectRows)
      setProviders(providerData.providers)
      setModels(providerData.models)
      setAssets(assetRows)
      setAgentTokens(tokenRows)
      setSelectedProjectId(current => current && projectRows.some(p => p.id === current) ? current : projectRows[0]?.id || '')
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Falha ao carregar o estúdio.'
      if (message.includes('Autenticação') || message.includes('Token inválido')) {
        setAccessToken(''); setToken(''); setUser(null)
      } else notify(message)
    } finally { setRefreshing(false); setLoading(false) }
  }, [token, notify])

  useEffect(() => {
    if (!token) { setLoading(false); return }
    setAccessToken(token)
    api.me().then(setUser).then(loadCore).catch(() => { setAccessToken(''); setToken(''); setUser(null); setLoading(false) })
  }, [token, loadCore])

  const loadProjectData = useCallback(async () => {
    if (!selectedProjectId || !token) { setGenerations([]); setScenes([]); return }
    try {
      const [jobs, sceneRows] = await Promise.all([api.generations(selectedProjectId), api.scenes(selectedProjectId)])
      setGenerations(jobs)
      setScenes(sceneRows)
    } catch (error) { notify(error instanceof Error ? error.message : 'Falha ao carregar projeto.') }
  }, [selectedProjectId, token, notify])

  useEffect(() => { loadProjectData() }, [loadProjectData])
  useEffect(() => {
    if (!token || !selectedProjectId) return
    const timer = window.setInterval(() => { api.generations(selectedProjectId).then(setGenerations).catch(() => undefined) }, 7000)
    return () => window.clearInterval(timer)
  }, [token, selectedProjectId])

  async function handleAuth(event: React.FormEvent) {
    event.preventDefault(); setBusy(true)
    try {
      const result = authMode === 'register' ? await api.register(email, password) : await api.login(email, password)
      setAccessToken(result.access_token); setToken(result.access_token); setUser(result.user); notify('Bem-vindo ao estúdio.')
    } catch (error) { notify(error instanceof Error ? error.message : 'Não foi possível autenticar.') }
    finally { setBusy(false) }
  }

  async function createProject() {
    if (!newProjectName.trim()) return
    setBusy(true)
    try {
      const project = await api.createProject({name:newProjectName.trim(), description:newProjectDescription, format:newProjectFormat})
      setProjects(current => [project, ...current]); setSelectedProjectId(project.id); setShowCreateProject(false)
      setNewProjectName(''); setNewProjectDescription(''); setPage('projects'); notify('Projeto criado no banco de dados.')
    } catch (error) { notify(error instanceof Error ? error.message : 'Falha ao criar projeto.') }
    finally { setBusy(false) }
  }

  async function createScene() {
    if (!selectedProjectId || !sceneTitle.trim()) return
    setBusy(true)
    try {
      await api.createScene(selectedProjectId, {title:sceneTitle, synopsis:sceneSynopsis, prompt:''})
      setSceneTitle(''); setSceneSynopsis(''); setShowSceneEditor(false); await loadProjectData(); notify('Cena adicionada ao projeto.')
    } catch (error) { notify(error instanceof Error ? error.message : 'Falha ao criar cena.') }
    finally { setBusy(false) }
  }

  async function saveRunwayKey() {
    if (!providerKey.trim()) return
    setBusy(true)
    try { await api.saveProvider('runway_dev', providerKey.trim()); setProviderKey(''); await loadCore(); notify('Chave do Runway salva com criptografia no servidor.') }
    catch (error) { notify(error instanceof Error ? error.message : 'Falha ao salvar a chave.') }
    finally { setBusy(false) }
  }

  async function createQuote(event: React.FormEvent) {
    event.preventDefault()
    if (!selectedProjectId || prompt.trim().length < 5) { notify('Escolha um projeto e escreva um prompt mais completo.'); return }
    setBusy(true)
    const payload = {project_id:selectedProjectId, provider:'runway_dev', model:selectedModel, prompt:prompt.trim(), duration, resolution, aspect_ratio:ratio}
    try {
      const result = await api.estimate(payload)
      setQuote(result); setQuotePayload(payload)
    } catch (error) { notify(error instanceof Error ? error.message : 'Não foi possível calcular a estimativa.') }
    finally { setBusy(false) }
  }

  async function approveAndSubmit() {
    if (!quote || !quotePayload) return
    setBusy(true)
    try {
      await api.approveQuote(quote.quote_id)
      const job = await api.createGeneration({...quotePayload, quote_id:quote.quote_id})
      setQuote(null); setQuotePayload(null); setPage('queue'); await loadProjectData()
      notify(`Geração enfileirada. ID ${job.id.slice(0,8)}.`)
    } catch (error) { notify(error instanceof Error ? error.message : 'Não foi possível enviar o job.') }
    finally { setBusy(false) }
  }

  async function generateMcpToken() {
    setBusy(true)
    try { const result = await api.createAgentToken(); setAgentToken(result.token); await loadCore(); notify('Token MCP criado. Copie e guarde com segurança.') }
    catch (error) { notify(error instanceof Error ? error.message : 'Falha ao criar token.') }
    finally { setBusy(false) }
  }

  async function downloadFile(path: string, filename: string) {
    try { const blob = await api.download(path); const objectUrl = URL.createObjectURL(blob); const anchor = document.createElement('a'); anchor.href = objectUrl; anchor.download = filename; document.body.appendChild(anchor); anchor.click(); anchor.remove(); window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500) }
    catch (error) { notify(error instanceof Error ? error.message : 'Falha ao baixar o arquivo.') }
  }

  async function signOut() { setAccessToken(''); setToken(''); setUser(null); setProjects([]); setGenerations([]) }

  if (!token || !user) {
    return <AuthScreen mode={authMode} setMode={setAuthMode} email={email} setEmail={setEmail} password={password} setPassword={setPassword} onSubmit={handleAuth} busy={busy} />
  }
  if (loading) return <div className="boot"><Aperture size={32}/><span>Preparando o estúdio...</span></div>

  return <div className="app-shell">
    <aside className={`sidebar ${sidebarOpen ? 'sidebar-open' : ''}`}>
      <div className="brand"><div className="brand-mark"><Aperture size={19}/></div><div><strong>LYSGLU<span>.</span></strong><small>CREATIVE STUDIO</small></div></div>
      <div className="workspace-switch"><div className="workspace-avatar">S</div><div className="workspace-meta"><strong>Samuel's workspace</strong><span>Personal studio</span></div><ChevronDown size={15}/></div>
      {['Workspace','Production','System'].map(group => <div className="nav-group" key={group}><div className="nav-label">{group}</div>{navItems.filter(item => item.group === group).map(item => <button key={item.id} className={`nav-item ${page === item.id ? 'active' : ''}`} onClick={() => {setPage(item.id); setSidebarOpen(false)}}><item.icon size={17}/><span>{item.label}</span>{item.id === 'queue' && activeJobs.length > 0 && <b className="nav-count">{activeJobs.length}</b>}</button>)}</div>)}
      <div className="sidebar-spacer"/>
      <div className="sidebar-status"><span className="status-dot"/> API conectada <span className="status-separator">·</span> DB ativa</div>
      <div className="sidebar-user"><div className="user-avatar">{user.email.slice(0,1).toUpperCase()}</div><div className="user-meta"><strong>{user.email.split('@')[0]}</strong><span>Owner</span></div><button className="icon-button" aria-label="Sair" onClick={signOut}><LogOut size={16}/></button></div>
    </aside>

    <main className="main-area">
      <header className="topbar"><div className="topbar-left"><button className="icon-button mobile-menu" onClick={() => setSidebarOpen(v=>!v)} aria-label="Abrir navegação"><Menu size={19}/></button><div className="breadcrumb">Studio <span>/</span> <strong>{navItems.find(i=>i.id===page)?.label}</strong></div></div><div className="topbar-actions"><div className="system-indicator"><span className="status-dot"/> Workspace connected</div><button className="icon-button" aria-label="Ajuda"><CircleHelp size={17}/></button><button className="icon-button" aria-label="Notificações"><Bell size={17}/></button><div className="topbar-avatar">{user.email.slice(0,1).toUpperCase()}</div></div></header>
      <div className="page-container">
        {page === 'overview' && <OverviewPage projects={projects} generations={generations} assets={assets} activeJobs={activeJobs} openProjects={()=>setPage('projects')} openCreate={()=>setPage('create')} openQueue={()=>setPage('queue')} />}
        {page === 'projects' && <ProjectsPage projects={projects} selectedProjectId={selectedProjectId} setSelectedProjectId={setSelectedProjectId} onCreate={()=>setShowCreateProject(true)} scenes={scenes} onAddScene={()=>setShowSceneEditor(true)} />}
        {page === 'create' && <CreatePage projects={projects} selectedProjectId={selectedProjectId} setSelectedProjectId={setSelectedProjectId} prompt={prompt} setPrompt={setPrompt} duration={duration} setDuration={setDuration} resolution={resolution} setResolution={setResolution} ratio={ratio} setRatio={setRatio} selectedModel={selectedModel} setSelectedModel={setSelectedModel} models={models} onSubmit={createQuote} busy={busy} configured={providers.some(p=>p.id==='runway_dev' && p.configured)} />}
        {page === 'queue' && <QueuePage generations={generations} projects={projects} refresh={loadProjectData} refreshing={refreshing} onDownload={downloadFile}/ >}
        {page === 'library' && <LibraryPage assets={assets} projects={projects} onDownload={downloadFile} />}
        {page === 'settings' && <SettingsPage providers={providers} providerKey={providerKey} setProviderKey={setProviderKey} saveRunwayKey={saveRunwayKey} busy={busy} agentTokens={agentTokens} agentToken={agentToken} generateMcpToken={generateMcpToken} revokeToken={async(id)=>{await api.revokeAgentToken(id); await loadCore(); notify('Token revogado.')}} />}
      </div>
    </main>

    {showCreateProject && <Modal title="Novo projeto" subtitle="Crie um espaço de produção com dados persistidos." onClose={()=>setShowCreateProject(false)}><div className="form-stack"><label>Nome do projeto<input value={newProjectName} onChange={e=>setNewProjectName(e.target.value)} placeholder="Ex.: Herdeiros do Véu" autoFocus /></label><label>Descrição<textarea value={newProjectDescription} onChange={e=>setNewProjectDescription(e.target.value)} placeholder="Uma frase sobre a história e a direção do projeto." rows={3}/></label><label>Formato<select value={newProjectFormat} onChange={e=>setNewProjectFormat(e.target.value)}><option value="series">Série</option><option value="film">Longa-metragem</option><option value="short">Curta</option><option value="commercial">Comercial</option><option value="music-video">Videoclipe</option></select></label><button className="button-primary full" disabled={busy || !newProjectName.trim()} onClick={createProject}>{busy?<LoaderCircle className="spin" size={16}/>:'Criar projeto'}</button></div></Modal>}
    {showSceneEditor && <Modal title="Adicionar cena" subtitle={selectedProject?.name || 'Projeto selecionado'} onClose={()=>setShowSceneEditor(false)}><div className="form-stack"><label>Título da cena<input value={sceneTitle} onChange={e=>setSceneTitle(e.target.value)} placeholder="Ex.: O jardim responde" autoFocus/></label><label>Resumo dramático<textarea rows={4} value={sceneSynopsis} onChange={e=>setSceneSynopsis(e.target.value)} placeholder="Objetivo, obstáculo e virada da cena."/></label><button className="button-primary full" onClick={createScene} disabled={busy || !sceneTitle.trim()}>{busy?<LoaderCircle className="spin" size={16}/>:'Salvar cena'}</button></div></Modal>}
    {quote && <Modal title="Revisar geração" subtitle="A aprovação é sua. Nenhum job foi enviado ainda." onClose={()=>setQuote(null)} wide><div className="quote-review"><div className="quote-model"><div className="model-icon"><Film size={20}/></div><div><strong>Kling 4.5</strong><span>Via Runway Dev · {resolution} · {duration}s · {ratio}</span></div><span className="quote-state">Estimativa</span></div><div className="quote-price"><div><span>Créditos estimados</span><strong>{quote.estimated_credits?.toFixed(1) ?? 'N/D'}</strong></div><div><span>Equivalente em USD</span><strong>{formatMoney(quote.estimated_usd)}</strong></div></div><div className="notice-box"><AlertTriangle size={17}/><p><strong>Não é uma cotação ao vivo.</strong> {quote.pricing_source} O custo final depende das regras e do saldo do seu projeto no provedor. A estimativa não garante disponibilidade do modelo.</p></div><div className="quote-prompt"><span>Prompt aprovado</span><p>{prompt}</p></div><button className="button-primary full" disabled={busy} onClick={approveAndSubmit}>{busy?<LoaderCircle size={16} className="spin"/>:<><ShieldCheck size={16}/> Aprovar esta estimativa e enfileirar</>}</button><button className="button-ghost full" onClick={()=>setQuote(null)}>Voltar e editar</button></div></Modal>}
    {agentToken && <Modal title="Token do agente MCP" subtitle="Copie agora. O segredo não será exibido novamente." onClose={()=>setAgentToken('')}><div className="token-reveal"><KeyRound size={20}/><code>{agentToken}</code><button className="button-secondary" onClick={()=>navigator.clipboard.writeText(agentToken)}><Copy size={15}/> Copiar token</button><p>Configure <code>STUDIO_MCP_ACCESS_TOKEN</code> no ambiente local do Codex. Nunca envie este token para prompts ou repositórios.</p></div></Modal>}
    {toast && <div className="toast"><Check size={16}/>{toast}</div>}
  </div>
}

function AuthScreen({mode,setMode,email,setEmail,password,setPassword,onSubmit,busy}:any) {
  return <div className="auth-shell"><div className="auth-art"><div className="auth-orbit orbit-one"/><div className="auth-orbit orbit-two"/><div className="auth-orbit orbit-three"/><div className="auth-art-copy"><div className="brand auth-brand"><div className="brand-mark"><Aperture size={20}/></div><div><strong>LYSGLU<span>.</span></strong><small>CREATIVE STUDIO</small></div></div><div className="auth-quote"><span>THE CREATIVE ENGINE</span><h1>Da primeira<br/>faísca ao<br/><em>último frame.</em></h1><p>Um ambiente de produção onde histórias, direção e inteligência artificial trabalham na mesma linguagem.</p></div><div className="auth-art-foot"><span>01 / STORY</span><span>02 / DIRECT</span><span>03 / GENERATE</span></div></div></div><div className="auth-panel"><div className="auth-panel-top"><span>LYSGLU STUDIO / PRIVATE WORKSPACE</span><span className="secure-label"><LockKeyhole size={13}/> SECURE ACCESS</span></div><form className="auth-form" onSubmit={onSubmit}><div className="eyebrow">WELCOME TO THE STUDIO</div><h2>{mode==='register'?'Crie seu workspace':'Entre no seu workspace'}</h2><p>{mode==='register'?'Comece com um espaço privado de produção.':'Retome seus projetos e sua fila de produção.'}</p><label>E-mail<input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="voce@estudio.com" required autoComplete="email"/></label><label>Senha<input type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="Mínimo de 12 caracteres" minLength={mode==='register'?12:1} required autoComplete={mode==='register'?'new-password':'current-password'}/></label><button className="button-primary full" disabled={busy}>{busy?<LoaderCircle className="spin" size={17}/>:mode==='register'?'Criar conta':'Entrar no estúdio'} <ArrowUpRight size={16}/></button><div className="auth-switch">{mode==='register'?'Já tem uma conta?':'Ainda não tem conta?'} <button type="button" onClick={()=>setMode(mode==='register'?'login':'register')}>{mode==='register'?'Entrar':'Criar conta'}</button></div><div className="auth-security"><ShieldCheck size={15}/> Senhas protegidas com Argon2id. Sessões autenticadas.</div></form><div className="auth-foot"><span>© 2026 LYSGLU STUDIO</span><span>BUILT FOR STORYTELLERS</span></div></div></div>
}

function OverviewPage({projects,generations,assets,activeJobs,openProjects,openCreate,openQueue}:any) {
  const finished = generations.filter((g:Generation)=>g.status==='completed').length
  return <div className="page-content"><div className="page-heading"><div><div className="eyebrow">MONDAY / YOUR CREATIVE WORKSPACE</div><h1>Seu próximo frame começa aqui.</h1><p>Visão operacional do estúdio, projetos e renderizações.</p></div><button className="button-primary" onClick={openCreate}><Plus size={16}/> Nova geração</button></div><div className="welcome-strip"><div className="welcome-mark"><Aperture size={21}/></div><div><strong>Creative control room</strong><p>História, ativos, modelos e entregáveis no mesmo fluxo de produção.</p></div><div className="welcome-actions"><span><span className="status-dot"/> API respondeu</span><span><span className="status-dot"/> Dados carregados</span></div></div><div className="metric-grid"><Metric title="Projetos ativos" value={projects.filter((p:Project)=>p.status!=='completed').length} hint={`${projects.length} no workspace`} icon={FolderKanban}/><Metric title="Na fila" value={activeJobs.length} hint="Jobs em execução" icon={Activity}/><Metric title="Concluídos" value={finished} hint="Vídeos arquivados" icon={Film}/><Metric title="Arquivos" value={assets.length} hint="Na biblioteca" icon={Layers3}/></div><div className="section-grid"><section className="panel project-panel"><div className="panel-heading"><div><span className="eyebrow">YOUR WORK</span><h2>Projetos recentes</h2></div><button className="text-button" onClick={openProjects}>Ver todos <ArrowUpRight size={14}/></button></div>{projects.length===0?<EmptyState icon={FolderKanban} title="Seu espaço está pronto" text="Crie o primeiro projeto para começar a organizar histórias, cenas e gerações." action="Criar um projeto" onClick={openProjects}/>:<div className="project-list">{projects.slice(0,4).map((p:Project,i:number)=><div key={p.id} className="project-row"><div className={`project-thumb thumb-${i%4}`}><Film size={20}/></div><div className="project-row-copy"><strong>{p.name}</strong><span>{p.format} · atualizado {timeAgo(p.updated_at)}</span></div><span className={`project-status status-${p.status}`}>{p.status}</span><MoreHorizontal size={17} className="muted-icon"/></div>)}</div>}</section><section className="panel activity-panel"><div className="panel-heading"><div><span className="eyebrow">PIPELINE</span><h2>Atividade recente</h2></div><button className="icon-button" onClick={openQueue} aria-label="Abrir fila"><ArrowUpRight size={16}/></button></div>{generations.length===0?<EmptyState icon={Activity} title="Sem renderizações ainda" text="Os jobs enviados aparecem aqui com status e resultado." action="Abrir fila" onClick={openQueue}/>:<div className="activity-list">{generations.slice(0,5).map((g:Generation)=><div key={g.id} className="activity-row"><div className={`activity-icon ${g.status}`}><Film size={15}/></div><div className="activity-copy"><strong>{g.model.replaceAll('_',' ')}</strong><span>{prettyStatus(g.status)} · {timeAgo(g.created_at)}</span></div><span className={`job-pill ${g.status}`}>{prettyStatus(g.status)}</span></div>)}</div>}</section></div><div className="bottom-note"><div className="note-icon"><ShieldCheck size={17}/></div><div><strong>Human approval stays in control</strong><p>O estúdio exige aprovação explícita de uma cotação antes de enviar qualquer renderização paga.</p></div><button className="text-button" onClick={openQueue}>Ver pipeline <ArrowUpRight size={14}/></button></div></div>
}

function Metric({title,value,hint,icon:Icon}:any) { return <div className="metric-card"><div className="metric-top"><span>{title}</span><Icon size={17}/></div><strong>{value}</strong><small>{hint}</small></div> }
function EmptyState({icon:Icon,title,text,action,onClick}:any) { return <div className="empty-state"><div className="empty-icon"><Icon size={22}/></div><strong>{title}</strong><p>{text}</p>{action&&<button className="button-secondary" onClick={onClick}>{action}</button>}</div> }

function ProjectsPage({projects,selectedProjectId,setSelectedProjectId,onCreate,scenes,onAddScene}:any) {
  return <div className="page-content"><div className="page-heading"><div><div className="eyebrow">PROJECT MANAGEMENT</div><h1>Projetos</h1><p>Cada história tem seu próprio espaço, cenas e histórico de produção.</p></div><button className="button-primary" onClick={onCreate}><Plus size={16}/> Novo projeto</button></div><div className="projects-layout"><div className="projects-grid">{projects.length===0?<div className="panel empty-project"><EmptyState icon={FolderKanban} title="Nenhum projeto criado" text="Crie o primeiro projeto para abrir seu espaço de produção." action="Novo projeto" onClick={onCreate}/></div>:projects.map((p:Project,i:number)=><button key={p.id} className={`project-card ${selectedProjectId===p.id?'selected':''}`} onClick={()=>setSelectedProjectId(p.id)}><div className={`project-card-art thumb-${i%4}`}><span>{p.format.toUpperCase()}</span><Film size={25}/></div><div className="project-card-info"><div><strong>{p.name}</strong><span>{p.description || 'Sem descrição adicionada.'}</span></div><div className="project-card-meta"><span>{p.status}</span><span>{new Date(p.updated_at).toLocaleDateString('pt-BR')}</span></div></div></button>)}</div>{selectedProjectId&&<div className="panel project-detail"><div className="panel-heading"><div><span className="eyebrow">SELECTED PROJECT</span><h2>{projects.find((p:Project)=>p.id===selectedProjectId)?.name}</h2></div><button className="icon-button" aria-label="Adicionar cena" onClick={onAddScene}><Plus size={17}/></button></div><div className="project-detail-stats"><div><strong>{scenes.length}</strong><span>Cenas</span></div><div><strong>0</strong><span>Personagens</span></div><div><strong>0</strong><span>Ativos visuais</span></div></div><div className="scene-list-heading"><span>SEQUÊNCIA DE CENAS</span><button className="text-button" onClick={onAddScene}>Adicionar <Plus size={13}/></button></div>{scenes.length===0?<div className="scene-empty">Este projeto ainda não tem cenas. Defina a sequência narrativa antes da geração.</div>:scenes.map((scene:any,index:number)=><div key={scene.id} className="scene-row"><div className="scene-number">{String(index+1).padStart(2,'0')}</div><div><strong>{scene.title}</strong><span>{scene.synopsis || 'Cena sem resumo.'}</span></div><span className="project-status">{scene.status}</span></div>)}</div>}</div></div>
}

function CreatePage({projects,selectedProjectId,setSelectedProjectId,prompt,setPrompt,duration,setDuration,resolution,setResolution,ratio,setRatio,selectedModel,setSelectedModel,models,onSubmit,busy,configured}:any) {
  const availableModels = models.filter((item:any) => item.provider === 'runway_dev' && item.enabled)
  return <div className="page-content"><div className="page-heading"><div><div className="eyebrow">GENERATION WORKSPACE</div><h1>Video composer</h1><p>Prepare, configure and review before generation.</p></div><div className="provider-badge"><span className="provider-led"/> Runway Dev API <span>ADAPTER IMPLEMENTED</span></div></div><div className="composer-layout"><form className="panel composer-main" onSubmit={onSubmit}><div className="composer-section-title"><div className="step-number">01</div><div><h2>Direção da cena</h2><p>Descreva o que acontece, a câmera e o resultado emocional.</p></div></div><label className="field-label">Projeto</label><select className="field-control" value={selectedProjectId} onChange={e=>setSelectedProjectId(e.target.value)} required><option value="">Selecione um projeto</option>{projects.map((p:Project)=><option value={p.id} key={p.id}>{p.name}</option>)}</select><label className="field-label prompt-label">Prompt de geração <span>{prompt.length.toLocaleString('pt-BR')} caracteres</span></label><textarea className="prompt-area" value={prompt} onChange={e=>setPrompt(e.target.value)} rows={9} placeholder="Ex.: Plano médio em uma estufa antiga coberta de rosas vermelhas. O protagonista interrompe o passo quando percebe uma presença fora de quadro. A câmera faz um lento travelling lateral, enquanto pétalas se movem em primeiro plano. Luz fria de fim de tarde, atmosfera de fantasia sombria, animação cinematográfica, movimento orgânico e continuidade física..." required minLength={5}/><div className="prompt-tools"><span><Sparkles size={14}/> Prompt assistido por direção criativa</span><button type="button" className="text-button" onClick={()=>setPrompt(v=>v ? `${v}\n\nContinuidade: preserve identidade, figurino, direção de tela e geografia da cena; movimento físico contínuo e câmera motivada.` : '')}>Adicionar nota de continuidade</button></div><div className="form-divider"/><div className="composer-section-title"><div className="step-number">02</div><div><h2>Modelo e parâmetros</h2><p>Defina a qualidade e o enquadramento do vídeo.</p></div></div><div className="settings-grid"><label>Modelo<select className="field-control" value={selectedModel} onChange={e=>setSelectedModel(e.target.value)}>{availableModels.map((item:any)=><option value={item.model} key={`${item.provider}:${item.model}`}>{item.name}</option>)}</select><small>Modelo habilitado pelo adapter Runway Dev</small></label><label>Duração<select className="field-control" value={duration} onChange={e=>setDuration(Number(e.target.value))}>{[3,4,5,6,8,10,15,20,30,45].map(n=><option value={n} key={n}>{n} segundos</option>)}</select></label><label>Resolução<select className="field-control" value={resolution} onChange={e=>setResolution(e.target.value)}><option value="480p">480p Draft</option><option value="1080p">1080p Final</option></select></label><label>Proporção<select className="field-control" value={ratio} onChange={e=>setRatio(e.target.value)}>{['16:9','9:16','1:1','4:3','3:4','21:9'].map(n=><option key={n}>{n}</option>)}</select></label></div><div className="composer-submit"><div><span className="submit-secure"><ShieldCheck size={14}/> Aprovação humana obrigatória</span><small>Primeiro estimamos. Nada será enviado até você aprovar.</small></div><button className="button-primary" type="submit" disabled={busy || !configured || projects.length===0}>{busy?<LoaderCircle size={16} className="spin"/>:<><Zap size={16}/> Cotar e revisar</>}</button></div>{!configured&&<div className="inline-warning"><AlertTriangle size={16}/> Configure sua chave do Runway Dev em Configurações para habilitar as estimativas.</div>}</form><aside className="composer-aside"><div className="panel aside-panel"><div className="aside-panel-heading"><span className="eyebrow">LIVE CONFIGURATION</span><Aperture size={18}/></div><div className="preview-stage"><div className="preview-frame"><div className="preview-glow"/><div className="preview-orb"/><div className="preview-mountains"/><div className="preview-center"><Aperture size={32}/><span>SCENE PREVIEW</span></div><div className="preview-corner">{ratio} / {resolution}</div></div></div><div className="summary-list"><div><span>Provider</span><strong>Runway Dev</strong></div><div><span>Modelo</span><strong>Kling 4.5</strong></div><div><span>Duração</span><strong>{duration}s</strong></div><div><span>Resolução</span><strong>{resolution}</strong></div><div><span>Aspect ratio</span><strong>{ratio}</strong></div></div><div className="aside-tip"><BookOpen size={15}/><p>A estratégia de produção recomendada é gerar um draft para validar ação e composição antes de finalizar em 1080p.</p></div></div><div className="panel provider-info"><div className="provider-info-icon"><LockKeyhole size={17}/></div><div><strong>Chaves no servidor</strong><p>Credenciais ficam criptografadas no backend e nunca são enviadas ao navegador novamente.</p></div></div></aside></div></div>
}

function QueuePage({generations,projects,refresh,refreshing,onDownload}:any) {
  return <div className="page-content"><div className="page-heading"><div><div className="eyebrow">RENDER ORCHESTRATION</div><h1>Fila de produção</h1><p>Acompanhe cada tarefa, estado do provedor e resultado arquivado.</p></div><button className="button-secondary" onClick={refresh} disabled={refreshing}><RefreshCw size={15} className={refreshing?'spin':''}/> Atualizar</button></div><div className="queue-summary"><div><span>TRABALHOS</span><strong>{generations.length}</strong></div><div><span>ATIVOS</span><strong>{generations.filter((g:Generation)=>['queued','submitting','processing'].includes(g.status)).length}</strong></div><div><span>CONCLUÍDOS</span><strong>{generations.filter((g:Generation)=>g.status==='completed').length}</strong></div><div><span>COM FALHA</span><strong>{generations.filter((g:Generation)=>['failed','timed_out','queue_error','submission_unknown'].includes(g.status)).length}</strong></div></div><div className="panel queue-panel"><div className="panel-heading"><div><span className="eyebrow">JOB HISTORY</span><h2>Execuções</h2></div><span className="live-label"><span className="status-dot"/> Auto refresh</span></div>{generations.length===0?<EmptyState icon={Activity} title="A fila está vazia" text="Quando você aprovar e enviar uma geração, o job vai aparecer aqui."/>:<div className="table-wrap"><table className="data-table"><thead><tr><th>MODELO</th><th>PROJETO</th><th>STATUS</th><th>CRIADO</th><th>ENTREGA</th></tr></thead><tbody>{generations.map((g:Generation)=><tr key={g.id}><td><div className="table-title"><div className="table-icon"><Film size={15}/></div><div><strong>{g.model.replaceAll('_',' ')}</strong><span>{g.provider}</span></div></div></td><td>{projects.find((p:Project)=>p.id===g.project_id)?.name || 'Projeto'}</td><td><span className={`job-pill ${g.status}`}>{prettyStatus(g.status)}</span>{g.error_message&&<small className="error-inline">{g.error_message}</small>}</td><td>{timeAgo(g.created_at)}</td><td>{g.result_url ? <button className="table-link table-button" onClick={() => onDownload(g.result_url, `${g.model}-${g.id.slice(0,8)}.mp4`)}>Baixar vídeo <ArrowUpRight size={13}/></button> : <span className="muted-text">Aguardando</span>}</td></tr>)}</tbody></table></div>}</div></div>
}

function LibraryPage({assets,projects,onDownload}:any) {
  return <div className="page-content"><div className="page-heading"><div><div className="eyebrow">MEDIA LIBRARY</div><h1>Biblioteca</h1><p>Arquivos gerados e copiados para o armazenamento do estúdio.</p></div><span className="provider-badge"><Layers3 size={15}/> OBJECT STORAGE</span></div>{assets.length===0?<div className="panel library-empty"><EmptyState icon={Image} title="Sua biblioteca ainda está vazia" text="Os vídeos concluídos serão arquivados aqui depois de serem copiados do provedor para seu storage próprio."/></div>:<div className="library-grid">{assets.map((a:any)=><button className="asset-card asset-button" key={a.id} onClick={() => onDownload(`/assets/${a.id}/download`, a.filename)}><div className="asset-preview"><Video size={32}/><span>MP4</span></div><div className="asset-meta"><strong>{a.filename}</strong><span>{projects.find((p:Project)=>p.id===a.project_id)?.name || 'Projeto'} · {new Date(a.created_at).toLocaleDateString('pt-BR')}</span></div><ArrowUpRight size={15}/></button>)}</div>}</div>
}

function SettingsPage({providers,providerKey,setProviderKey,saveRunwayKey,busy,agentTokens,agentToken,generateMcpToken,revokeToken}:any) {
  const runway = providers.find((p:any)=>p.id==='runway_dev')
  return <div className="page-content"><div className="page-heading"><div><div className="eyebrow">STUDIO CONFIGURATION</div><h1>Configurações</h1><p>Gerencie provedores, acesso dos agentes e infraestrutura.</p></div><span className="provider-badge"><ShieldCheck size={15}/> PRIVATE WORKSPACE</span></div><div className="settings-layout"><div className="settings-main"><section className="panel settings-panel"><div className="panel-heading"><div><span className="eyebrow">PROVIDER CONNECTIONS</span><h2>Provedores de geração</h2></div><span className="small-caption">SERVER SIDE ONLY</span></div><div className="provider-card"><div className="provider-brand runway-brand">R</div><div className="provider-card-content"><div className="provider-card-title"><strong>Runway Dev</strong><span className={`connection-chip ${runway?.configured?'connected':'disconnected'}`}>{runway?.configured?'Chave salva':'Não configurado'}</span></div><p>Gateway de geração para modelos de vídeo e imagem. O catálogo funcional desta build começa com Kling 4.5.</p><div className="provider-config-row"><input type="password" value={providerKey} onChange={e=>setProviderKey(e.target.value)} placeholder={runway?.configured?'••••••••••••••••  (chave já armazenada)':'Cole sua API key do Runway Dev'} autoComplete="off"/><button className="button-secondary" onClick={saveRunwayKey} disabled={busy || !providerKey.trim()}>{busy?<LoaderCircle size={15} className="spin"/>:'Salvar chave'}</button></div><small className="security-foot"><LockKeyhole size={12}/> Criptografada no banco; leitura não disponível pelo frontend.</small></div></div><div className="provider-card provider-disabled"><div className="provider-brand kling-brand">K</div><div className="provider-card-content"><div className="provider-card-title"><strong>Kling AI Open Platform</strong><span className="connection-chip planned">Adapter em validação</span></div><p>Adapter ainda não habilitado. Autenticação, parâmetros, estados terminais, consulta de tarefa e persistência precisam ser implementados e testados antes de aceitar jobs.</p></div></div><div className="provider-card provider-disabled"><div className="provider-brand hf-brand">H</div><div className="provider-card-content"><div className="provider-card-title"><strong>Higgsfield API</strong><span className="connection-chip planned">Adapter em validação</span></div><p>Integração pendente. Falta implementar e testar autenticação, contratos por modelo, polling, erros, download de resultados e gestão de credenciais.</p></div></div></section><section className="panel settings-panel"><div className="panel-heading"><div><span className="eyebrow">AGENT ACCESS</span><h2>Conexão MCP</h2></div><div className="agent-icon"><Command size={17}/></div></div><p className="settings-description">Permita que o Codex ou outros agentes autorizados leiam projetos e cotações e consultem gerações. O MCP não possui ferramenta para aprovar uma cotação.</p><div className="mcp-info"><div><strong>LYSGLU Studio MCP</strong><code>services/mcp/server.py</code></div><button className="button-primary" onClick={generateMcpToken} disabled={busy}><Plus size={15}/> Gerar token de agente</button></div>{agentTokens.length>0&&<div className="token-list">{agentTokens.map((t:any)=><div className="token-row" key={t.id}><div><strong>{t.label}</strong><span>Criado em {new Date(t.created_at).toLocaleDateString('pt-BR')} {t.revoked?'· revogado':''}</span></div>{!t.revoked&&<button className="text-button danger" onClick={()=>revokeToken(t.id)}>Revogar</button>}</div>)}</div>}</section></div><aside className="settings-aside"><div className="panel infrastructure-panel"><span className="eyebrow">INFRASTRUCTURE</span><h3>Runtime status</h3><div className="infra-row"><span>API / FastAPI</span><b><i/> Defined</b></div><div className="infra-row"><span>Database / PostgreSQL</span><b><i/> Defined</b></div><div className="infra-row"><span>Queue / Redis + Celery</span><b><i/> Defined</b></div><div className="infra-row"><span>Storage / S3 + MinIO</span><b><i/> Defined</b></div><div className="infra-row"><span>MCP service</span><b><i/> Local process</b></div><p>O status de infraestrutura reflete os serviços definidos no compose; os provedores externos são verificados na primeira chamada real.</p></div><div className="panel security-panel"><ShieldCheck size={20}/><strong>Production safety</strong><p>Autenticação individual, senhas Argon2id, segredo de provedor criptografado e aprovação humana antes de jobs pagos.</p></div></aside></div></div>
}

function Modal({title,subtitle,onClose,children,wide}:any) { return <div className="modal-backdrop" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget)onClose()}}><section className={`modal ${wide?'modal-wide':''}`} role="dialog" aria-modal="true" aria-labelledby="modal-title"><div className="modal-head"><div><h2 id="modal-title">{title}</h2><p>{subtitle}</p></div><button className="icon-button" onClick={onClose} aria-label="Fechar"><X size={18}/></button></div>{children}</section></div> }