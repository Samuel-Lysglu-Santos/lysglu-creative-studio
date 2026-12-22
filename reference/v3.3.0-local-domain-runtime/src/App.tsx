import { useEffect, useMemo, useState } from 'react';

type Any = any;
const api = async (path: string, init?: RequestInit) => {
  const r = await fetch(path, { headers: { 'content-type': 'application/json', ...(init?.headers || {}) }, ...init });
  const text = await r.text();
  let j: Any = {};
  try { j = text ? JSON.parse(text) : {}; } catch { j = { error: text || r.statusText }; }
  if (!r.ok) throw new Error(j.error || r.statusText);
  return j;
};
const labelStatus = (status: string) => ({
  approved: 'Aprovada', pending: 'Pendente', ready_to_submit: 'Pronto para envio', blocked_not_connected: 'Provedor desconectado',
  candidate_ready: 'Candidato pronto', submission_unknown: 'Envio não reconciliado', not_connected: 'Não conectado',
  key_present_policy_blocked: 'Chave detectada · envio travado', connected_local: 'Local', manual_activation_required: 'Ativação manual',
}[status] || status || '—');

export default function App() {
  const [state, setState] = useState<Any>(null);
  const [scene, setScene] = useState<Any>(null);
  const [provider, setProvider] = useState('local-dry-run');
  const [model, setModel] = useState('');
  const [brief, setBrief] = useState<Any>(null);
  const [route, setRoute] = useState<Any>(null);
  const [graph, setGraph] = useState<Any>(null);
  const [promptPack, setPromptPack] = useState<Any>(null);
  const [sequenceModel, setSequenceModel] = useState('runway-kling-4-5');
  const [sequencePlan, setSequencePlan] = useState<Any>(null);
  const [candidate, setCandidate] = useState<string>('');
  const [msg, setMsg] = useState('Conectando ao núcleo do estúdio…');
  const [tab, setTab] = useState('visao');
  const [uploading, setUploading] = useState(false);
  const [uploadAsset, setUploadAsset] = useState('char-samuel');
  const [firstRef, setFirstRef] = useState('');
  const [lastRef, setLastRef] = useState('');

  const load = async () => {
    try {
      const [s, sc] = await Promise.all([api('/api/state'), api('/api/scenes/scene-001')]);
      setState(s); setScene(sc); setGraph(s.director?.shot_graph || null);
      setMsg('Núcleo conectado · SQLite local · sem submissão automática');
    } catch (e: Any) { setMsg('Backend indisponível: ' + e.message + ' · execute npm run serve'); }
  };
  useEffect(() => { load(); }, []);
  const act = async (fn: () => Promise<void>) => { try { await fn(); await load(); } catch (e: Any) { setMsg('Falha controlada: ' + e.message); } };
  const models = useMemo(() => { const catalogProvider = provider === 'veo' ? 'google-cloud' : provider; return (state?.model_catalog || []).filter((m: Any) => m.provider === catalogProvider); }, [state, provider]);
  const selectedModel = model || models[0]?.model_id || '';

  const compile = () => act(async () => {
    const r = await api('/api/brief', { method: 'POST', body: JSON.stringify({ provider_id: provider, model: selectedModel || undefined }) });
    setBrief(r); setMsg(`Director Brief compilado · ${r.model_id || provider} · nada foi enviado`);
  });
  const routeModels = () => act(async () => {
    const r = await api('/api/director/route', { method: 'POST', body: JSON.stringify({}) });
    setRoute(r); setMsg('Model Router executado com o catálogo de capacidades');
  });
  const runSequencePlanner = () => act(async () => {
    const r = await api('/api/director/sequence-plan', { method: 'POST', body: JSON.stringify({ model_id: sequenceModel }) });
    setSequencePlan(r);
    setMsg(r.compatible ? `Sequence Plan compatível · ${r.segments.length} segmento(s) · sem geração` : `Sequence Plan bloqueado · ${r.blocked.length} incompatibilidade(s) · sem geração`);
  });

  const loadDirector = () => act(async () => {
    const [g, p, r] = await Promise.all([
      api('/api/director/shot-graph/scene-001'), api('/api/director/prompt-pack/scene-001'), api('/api/director/report/scene-001'),
    ]);
    setGraph(g.graph); setPromptPack(p); setRoute(await api('/api/director/route', { method: 'POST', body: '{}' }));
    setMsg(`Direção validada · cânone ${r.canon.ok ? 'OK' : 'pendente'} · ${r.shot_graph.shot_count} planos`);
  });
  const enqueue = () => act(async () => {
    const r = await api('/api/jobs', { method: 'POST', body: JSON.stringify({ provider_id: provider, model: selectedModel || undefined }) });
    setMsg(`Job ${r.job.id}: ${labelStatus(r.job.status)}`);
    if (r.job.status === 'candidate_ready' || r.processed?.length) {
      const j = await api('/api/jobs/' + r.job.id);
      if (j.result?.svg) setCandidate(j.result.svg);
    }
  });
  const approve = (decision: string) => act(async () => {
    await api('/api/approval', { method: 'POST', body: JSON.stringify({ decision, scope: 'decisão humana pela console local' }) });
    setMsg('Decisão registrada: ' + labelStatus(decision));
  });
  const qa = () => act(async () => { const r = await api('/api/qa', { method: 'POST', body: '{}' }); setMsg(`QA ${r.score}% · relatório persistido`); });
  const submit = (jobId: string) => act(async () => {
    if (!window.confirm('Enviar este trabalho ao provedor externo? A geração pode consumir recursos da sua conta.')) return;
    const reference_ids: Any = {};
    if (firstRef) reference_ids.first_frame = firstRef;
    if (lastRef) reference_ids.last_frame = lastRef;
    const r = await api(`/api/jobs/${jobId}/submit`, { method: 'POST', body: JSON.stringify({ reference_ids }) });
    setMsg(`Envio confirmado pelo servidor · ${r.status} · ${r.external_id}`);
  });
  const confirmRights = (referenceId: string) => act(async () => {
    if (!window.confirm('Confirmo que tenho os direitos ou autorização necessários para usar este arquivo nesta produção?')) return;
    await api(`/api/references/${referenceId}/rights`, { method: 'POST', body: JSON.stringify({ confirmed: true }) });
    setMsg('Direitos de referência confirmados e auditados.');
  });
  const canonAction = (action: 'lock'|'unlock') => act(async () => {
    if (!window.confirm(action === 'lock' ? 'Travar a versão atual do cânone?' : 'Destravar o cânone e exigir nova aprovação da cena?')) return;
    await api(`/api/scenes/scene-001/canon/${action}`, { method: 'POST', body: JSON.stringify({ expected_version: scene?.version }) });
    setMsg(action === 'lock' ? 'Cânone travado em uma nova revisão.' : 'Cânone desbloqueado. A cena voltou para aprovação pendente.');
  });
  const poll = (jobId: string) => act(async () => {
    const r = await api(`/api/jobs/${jobId}/poll`, { method: 'POST', body: '{}' });
    setMsg(`Estado externo: ${labelStatus(r.status)}`);
  });
  const uploadReference = async (file?: File) => {
    if (!file) return;
    try {
      setUploading(true);
      const role = file.type.startsWith('image/') ? 'character_reference' : file.type.startsWith('video/') ? 'motion_reference' : 'audio_reference';
      const qs = new URLSearchParams({ scene_id: 'scene-001', asset_id: uploadAsset, role, rights_confirmed: 'false' });
      const r = await fetch('/api/references/upload?' + qs.toString(), { method: 'POST', headers: { 'content-type': file.type || 'application/octet-stream', 'x-file-name': encodeURIComponent(file.name) }, body: file });
      const result = await r.json(); if (!r.ok) throw new Error(result.error || 'Upload recusado');
      setMsg(`Arquivo guardado na biblioteca local · ${result.reference.id} · confirme os direitos antes de usar em geração`);
      await load();
    } catch (e: Any) { setMsg('Upload não concluído: ' + e.message); } finally { setUploading(false); }
  };

  const d = scene?.data;
  return (
    <main>
      <header className="hero">
        <div>
          <p className="kicker">LYSGLU ANIME STUDIO · DIRECTOR SYSTEM</p>
          <h1>O Jardim que Lembra</h1>
          <p className="sub">Um sistema original de direção, cânone, continuidade, roteamento multimodelo e controle de produção para anime.</p>
        </div>
        <div className="hero-meta"><span className="badge">{scene ? `Cena ${scene.id} · v${scene.version}` : 'Carregando'}</span><span className="badge badge-muted">{labelStatus(scene?.approval_status)}</span></div>
      </header>
      <p className="status" role="status">{msg}</p>
      <nav aria-label="Áreas do estúdio">
        {[['visao','Visão geral'],['direcao','Director System'],['cena','Cânone'],['timeline','Shot Graph'],['modelos','Model Router'],['biblioteca','Biblioteca'],['provedores','Provedores'],['producao','Produção'],['qa','QA']].map(([id, title]) =>
          <button key={id} aria-pressed={tab===id} onClick={() => setTab(id)}>{title}</button>)}
      </nav>

      {tab==='visao' && state && d && <section>
        <div className="section-head"><div><p className="eyebrow">WORKSPACE / PROJECT 001</p><h2>Centro de produção</h2><p>O sistema organiza intenção criativa em especificações executáveis, verifica a compatibilidade e só então libera um provedor.</p></div><button onClick={loadDirector}>Atualizar diagnóstico</button></div>
        <div className="metric-grid">
          <article><small>Runtime da cena</small><strong>45s</strong><span>24 fps · 16:9 · take contínuo</span></article>
          <article><small>Cânone</small><strong>{state.director?.canon?.ok ? 'Travado' : 'Pendente'}</strong><span>{state.director?.canon?.manifest?.assets?.length || 0} ativos referenciáveis</span></article>
          <article><small>Continuidade</small><strong>{state.director?.shot_graph?.ok ? 'Validada' : 'Pendente'}</strong><span>{state.director?.shot_graph?.shot_count || 0} planos · {state.director?.shot_graph?.edge_count || 0} handoffs</span></article>
          <article><small>Model Router</small><strong>{state.director?.routing?.best_fit?.name || 'Em análise'}</strong><span>Compatibilidade criativa, não autorização de conta</span></article>
        </div>
        <div className="grid"><article><p className="eyebrow">PRODUCTION RULE</p><h3>O cânone pertence ao estúdio</h3><p>Os provedores recebem um pacote de direção; eles não decidem quem é o personagem, como a cena termina ou que continuidade deve ser preservada.</p></article>
          <article><p className="eyebrow">HUMAN IN THE LOOP</p><h3>Aprovação antes de gerar</h3><p>Uma aprovação da cena não autoriza cada cobrança automaticamente. O job externo ainda exige uma ação separada de envio.</p></article></div>
        <h3>Fila recente</h3>{state.jobs.length ? state.jobs.slice(0,5).map((j:Any)=><article className="job-row" key={j.id}><strong>{j.provider_id}</strong><span>{j.mode}</span><span className="pill">{labelStatus(j.status)}</span><small>{j.id}</small></article>) : <p>Nenhum trabalho criado ainda.</p>}
      </section>}

      {tab==='direcao' && d && <section>
        <div className="section-head"><div><p className="eyebrow">LYSGLU ORIGINAL IP</p><h2>Director System</h2><p>Compilador de cena para cânone, planos, câmera, keyframes, áudio e regras de continuidade.</p></div><button onClick={loadDirector}>Compilar sistema</button></div>
        <div className="grid">
          <article><h3>Canon Vault</h3><strong className="large-status">{state?.director?.canon?.ok ? 'LOCKED' : 'NEEDS REVIEW'}</strong><p>Fingerprint: <code>{state?.director?.canon?.manifest?.manifest_fingerprint || '—'}</code></p><p>{d.canon?.invariants?.length || 0} regras invariantes e {d.canon?.locked_asset_ids?.length || 0} ativos travados.</p><div className="row"><button onClick={()=>canonAction('lock')}>Travar cânone</button><button onClick={()=>canonAction('unlock')}>Destravar revisão</button></div></article>
          <article><h3>Shot Graph</h3><strong className="large-status">{state?.director?.shot_graph?.shot_count || d.beats.length} SHOTS</strong><p>{state?.director?.shot_graph?.total_frames || d.runtime_seconds*24} quadros na timeline de 24 fps.</p><p>Os estados de saída e entrada são comparados como objetos estruturados.</p></article>
          <article><h3>Prompt Compiler</h3><strong className="large-status">{state?.director?.prompt_pack?.shot_count || d.beats.length} PROMPTS</strong><p>Um prompt global de cânone e um prompt específico por plano.</p><p>Adaptação de provedor não pode alterar o sentido da direção.</p></article>
        </div>
        {promptPack && <><h3>Prompt Pack · preview</h3>{promptPack.shots.map((s:Any)=><article key={s.shot_id}><strong>{s.shot_id}</strong><pre>{s.prompt}</pre></article>)}</>}
        <div className="row"><button onClick={()=>act(async()=>{const r=await api('/api/director/canon/scene-001'); setMsg(`Cânone ${r.ok?'validado':'com pendências'} · ${r.errors.length} erro(s)`);})}>Validar cânone</button><button onClick={()=>act(async()=>{const r=await api('/api/director/shot-graph/scene-001'); setGraph(r.graph); setMsg(`Shot Graph ${r.ok?'válido':'com erro'} · ${r.errors.length} pendência(s)`);})}>Validar Shot Graph</button><button onClick={()=>act(async()=>{const r=await api('/api/director/prompt-pack/scene-001'); setPromptPack(r); setMsg('Prompt Pack compilado');})}>Compilar Prompt Pack</button></div>
      </section>}

      {tab==='cena' && d && <section><div className="section-head"><div><p className="eyebrow">CANON VAULT · REVISION {d.canon?.revision || 1}</p><h2>Bíblia visual e narrativa</h2><p>Identidade, cenário e objetos são ativos versionados. Qualquer mudança exige nova revisão do cânone.</p></div><span className="pill pill-good">{d.canon?.status?.toUpperCase() || 'UNLOCKED'}</span></div>
        <div className="grid">{d.characters.map((c:Any)=><article key={c.asset_id}><small>CHARACTER · @{c.asset_id}</small><h3>{c.name}</h3><p>{c.state}</p><span className="pill">look: {c.look_id}</span></article>)}
          <article><small>ENVIRONMENT · @{d.location.asset_id}</small><h3>{d.location.name}</h3><p>{d.location.anchors.join(' · ')}</p><span className="pill">{d.location.time_of_day}</span></article>
          {d.props.map((p:Any)=><article key={p.asset_id}><small>PROP · @{p.asset_id}</small><h3>{p.name}</h3><p>{p.state}</p></article>)}</div>
        <h3>Invariantes do cânone</h3>{(d.canon?.invariants||[]).map((x:string,i:number)=><p key={i} className="invariant"><span>0{i+1}</span>{x}</p>)}
        <article><h3>Quadro final obrigatório</h3><p>{d.final_frame.description}</p><small>Hold: {d.final_frame.hold_seconds}s</small></article>
      </section>}

      {tab==='timeline' && d && <section><div className="section-head"><div><p className="eyebrow">TEMPORAL GRAPH · 1080 FRAMES</p><h2>Shot Graph</h2><p>Os cinco beats são compilados em nós temporais com entrada/saída e transições de câmera.</p></div><button onClick={loadDirector}>Recompilar</button></div>
        {(graph?.shots || d.beats).map((b:Any,i:number)=><article key={b.id || i} className="timeline-card"><div className="timecode">{b.start_seconds}s <span>→</span> {b.end_seconds}s</div><div><strong>{b.title || b.title}</strong><p>{b.action}</p><small>{b.camera?.movement || b.camera_note} · {b.camera?.focus_target || b.shot_size}</small>{b.continuity?.exit && <details><summary>Contrato de continuidade</summary><pre>{JSON.stringify(b.continuity,null,2)}</pre></details>}</div></article>)}
        <h3>Câmera contínua</h3><p>{d.camera_plan.primary_move}</p><small>{d.camera_plan.axis}</small>
        <div className="section-head sequence-head"><div><p className="eyebrow">NARRATIVE-AWARE SEGMENTATION</p><h2>Sequence Planner</h2><p>Planeja por limites narrativos, sem cortar uma ação no meio. Cada segmento recebe um contrato de entrada/saída e depende da aprovação do frame anterior.</p></div></div>
        <article className="sequence-planner">
          <div className="field-row"><label htmlFor="sequence-model">Modelo para planejar</label><select id="sequence-model" value={sequenceModel} onChange={e=>setSequenceModel(e.target.value)}>{(state?.model_catalog || []).map((m:Any)=><option key={m.id} value={m.id}>{m.name} · {m.provider_name}</option>)}</select><button onClick={runSequencePlanner}>Compilar sequência</button></div>
          {sequencePlan && <>
            <p><span className={`pill ${sequencePlan.compatible?'pill-good':'pill-warn'}`}>{sequencePlan.compatible?'Compatível para revisão':'Bloqueado para revisão'}</span> <span className="pill">{sequencePlan.segments.length} segmento(s)</span> <span className="pill">{sequencePlan.runtime_seconds}s · {sequencePlan.fps} fps</span></p>
            <div className="grid">{sequencePlan.segments.map((segment:Any)=><article key={segment.id} className="sequence-segment"><small>SEGMENTO {String(segment.index+1).padStart(2,'0')}</small><h3>{segment.start_seconds}s → {segment.end_seconds}s</h3><strong>{segment.duration_seconds}s · {segment.shot_count} beat(s)</strong><p>Shots: {segment.shot_ids.join(', ')}</p><p>Dependência: {segment.depends_on || 'Abertura da sequência'}</p><small>{segment.handoff_input ? 'Aguardando último frame aprovado do segmento anterior' : 'Entrada pelo estado inicial da cena'}</small><details><summary>Contrato de saída</summary><pre>{JSON.stringify(segment.output_contract,null,2)}</pre></details></article>)}</div>
            {sequencePlan.blocked.length>0 && <article><h3>Incompatibilidades</h3>{sequencePlan.blocked.map((item:Any,i:number)=><p className="invariant" key={i}>{item.shot_id || item.segment_id || 'Sequência'} · {item.reason}</p>)}</article>}
            <p className="muted">Planejamento não envia tarefas. O executor sequencial ainda não está habilitado; cada handoff precisa de imagem final verificada e aprovação humana.</p>
          </>}
        </article>
      </section>}

      {tab==='modelos' && state && <section><div className="section-head"><div><p className="eyebrow">CAPABILITY GRAPH · 2026.12</p><h2>Model Router</h2><p>Não escolhe pelo nome mais famoso. Escolhe pelo encaixe entre duração, áudio, referências, keyframes e continuidade.</p></div><button onClick={routeModels}>Analisar compatibilidade</button></div>
        {route?.best_fit && <article className="best-fit"><small>BEST TECHNICAL FIT</small><h3>{route.best_fit.name}</h3><strong>{route.best_fit.score}/100</strong><p>{route.best_fit.notes}</p><span className="pill">{labelStatus(route.best_fit.connection)}</span></article>}
        <div className="model-list">{(route?.candidates || state.model_catalog).map((m:Any)=><article key={m.model_id || m.id}><div className="model-title"><div><small>{m.provider_name || m.provider}</small><h3>{m.name}</h3></div><span className="pill">{m.score !== undefined ? `${m.score}/100` : m.max_seconds ? `até ${m.max_seconds}s` : 'variável'}</span></div>
          <p>{m.notes}</p><div className="tag-row">{(m.strengths || m.strengths || []).map((x:string)=><span className="tag" key={x}>{x.replaceAll('_',' ')}</span>)}</div>
          {m.unsupported_capabilities?.length>0 && <small>Não cobre: {m.unsupported_capabilities.join(', ')}</small>}
          {m.source_urls?.[0] && <p><a href={m.source_urls[0]} target="_blank" rel="noreferrer">Fonte técnica</a></p>}
        </article>)}</div>
        {route?.warning && <p className="sub">{route.warning}</p>}
      </section>}

      {tab==='biblioteca' && state && <section><div className="section-head"><div><p className="eyebrow">ASSET LIBRARY</p><h2>Biblioteca de ativos</h2><p>Arquivos e referências com hash, tipo MIME, tamanho e estado de direitos.</p></div></div>
        <div className="upload-panel"><label htmlFor="asset-target">Vincular arquivo ao ativo do cânone</label><select id="asset-target" value={uploadAsset} onChange={e=>setUploadAsset(e.target.value)}>{state.assets.map((a:Any)=><option key={a.id} value={a.id}>@{a.id} · {a.name}</option>)}</select><label htmlFor="reference-file">Adicionar referência local (até 200 MB)</label><input id="reference-file" type="file" accept="image/png,image/jpeg,image/webp,video/mp4,audio/wav,audio/mpeg" disabled={uploading} onChange={e=>uploadReference(e.target.files?.[0])}/><small>{uploading?'Enviando e calculando SHA-256…':'Upload privado. O backend valida o conteúdo real e calcula SHA-256; direitos ficam pendentes.'}</small></div>
        <div className="grid">{state.assets.map((a:Any)=><article key={a.id}><small>{a.kind} · @{a.id}</small><h3>{a.name}</h3><p>{a.state}</p><span className="pill">v{a.version}</span></article>)}</div>
        <h3>Referências</h3>{state.references.map((r:Any)=><article key={r.id} className="job-row"><strong>{r.asset_id}</strong><span>{r.role}</span><span>{r.mime}</span><span>{r.bytes} bytes</span><span className="pill">{r.rights_confirmed?'Direitos confirmados':'Direitos pendentes'}</span>{!r.rights_confirmed&&<button onClick={()=>confirmRights(r.id)}>Confirmar direitos</button>}</article>)}
      </section>}

      {tab==='provedores' && state && <section><div className="section-head"><div><p className="eyebrow">PROVIDER CENTER</p><h2>Conexões e adapters</h2><p>Credenciais são lidas exclusivamente no servidor. Nenhuma chave é solicitada no navegador.</p></div></div>
        <div className="grid">{state.providers.map((p:Any)=><article key={p.id} className={provider===p.id?'sel':''}><small>PROVIDER ADAPTER</small><h3>{p.name}</h3><p>{p.notes}</p><span className="pill">{labelStatus(p.connection)}</span><p><small>{p.max_seconds ? `Até ${p.max_seconds}s por segmento` : 'Duração conforme referência'} · refs imagem {p.references.image} / vídeo {p.references.video} / áudio {p.references.audio}</small></p>
          <p><small>{p.next_step}</small></p>{p.env_required?.length>0 && <p><small>Variáveis do servidor: {p.env_required.join(', ')} · configuradas: {p.key_present?'sim':'não'}</small></p>}
          {p.contract?.docs && <p><a href={p.contract.docs} target="_blank" rel="noreferrer">Documentação oficial ↗</a></p>}
          <button onClick={()=>{setProvider(p.id);setModel('');setBrief(null);}}>Selecionar adapter</button></article>)}</div>
        <article><h3>Preparar uma geração</h3><div className="field-row"><label>Provedor</label><strong>{provider}</strong></div>
          <div className="field-row"><label htmlFor="model-select">Modelo</label><select id="model-select" value={selectedModel} onChange={e=>setModel(e.target.value)}><option value="">Padrão do adapter</option>{models.map((m:Any)=><option key={m.id} value={m.model_id}>{m.name} · {m.model_id}</option>)}</select></div>
          <div className="row"><button onClick={compile}>Compilar brief</button><button onClick={enqueue}>Criar job</button><button onClick={()=>act(async()=>{const e=await api('/api/export/scene-001'); const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([JSON.stringify(e,null,2)],{type:'application/json'})); a.download='lysglu-scene-001-export.json'; a.click(); setMsg('Pacote JSON exportado');})}>Exportar projeto</button></div>
          {brief && <><p><span className="pill">{labelStatus(brief.connection)}</span> <span className="pill">{brief.submittable?'Adapter elegível':'Não pode submeter ainda'}</span></p><pre>{JSON.stringify(brief,null,2)}</pre></>}
        </article>
        {candidate && <article><h3>Storyboard candidato · dry-run local</h3><div dangerouslySetInnerHTML={{__html:candidate}}/></article>}
      </section>}

      {tab==='producao' && state && <section><div className="section-head"><div><p className="eyebrow">JOB CONTROL</p><h2>Produção e fila</h2><p>Fila local e submissão externa são operações separadas. O envio externo precisa de autorização explícita em cada job.</p></div></div>
        <div className="row"><button onClick={()=>approve('approved')}>Aprovar cena</button><button onClick={()=>approve('changes_requested')}>Solicitar alterações</button><button onClick={()=>approve('rejected')}>Rejeitar cena</button></div>
        <article><h3>Quadros de referência para geração</h3><p>A cena de demonstração exige primeiro e último quadro. Só arquivos com direitos confirmados entram neste fluxo.</p><div className="field-row"><label htmlFor="first-ref">First frame</label><select id="first-ref" value={firstRef} onChange={e=>setFirstRef(e.target.value)}><option value="">Selecionar imagem aprovada</option>{state.references.filter((r:Any)=>r.rights_confirmed&&r.mime.startsWith('image/')).map((r:Any)=><option value={r.id} key={r.id}>{r.asset_id} · {r.id}</option>)}</select></div><div className="field-row"><label htmlFor="last-ref">Last frame</label><select id="last-ref" value={lastRef} onChange={e=>setLastRef(e.target.value)}><option value="">Selecionar imagem aprovada</option>{state.references.filter((r:Any)=>r.rights_confirmed&&r.mime.startsWith('image/')).map((r:Any)=><option value={r.id} key={r.id}>{r.asset_id} · {r.id}</option>)}</select></div><small>Para enviar arquivos locais, o servidor precisa de STUDIO_PUBLIC_URL HTTPS e STUDIO_MEDIA_SIGNING_SECRET.</small></article>
        {state.jobs.length===0?<p>Nenhum job ainda.</p>:state.jobs.map((j:Any)=><article key={j.id} className="job-card"><div className="model-title"><div><small>{j.provider_id} · {j.mode}</small><h3>{j.id}</h3></div><span className="pill">{labelStatus(j.status)}</span></div><p>{j.error || 'Sem erro registrado.'}</p><small>Externo: {j.external_id || '—'} · criado {j.created_at}</small>
          <div className="row">{j.status==='ready_to_submit' && <button className="button-danger" onClick={()=>submit(j.id)}>Enviar geração paga</button>}{j.external_id && !['candidate_ready','failed'].includes(j.status) && <button onClick={()=>poll(j.id)}>Consultar status</button>}</div>
          {j.status==='submission_unknown' && <p className="warn">O provedor pode ter aceitado o pedido. Não tente novamente até reconciliar no painel da conta.</p>}
        </article>)}
        <h3>Auditoria</h3>{state.audit.slice(0,12).map((a:Any)=><p key={a.id} className="audit-line"><small>{a.created_at} · {a.actor} · {a.action} · {a.entity} · {a.detail}</small></p>)}
      </section>}

      {tab==='qa' && <section><div className="section-head"><div><p className="eyebrow">QUALITY CONTROL</p><h2>QA de produção</h2><p>Uma geração externa chega como candidato, não como peça aprovada.</p></div><button onClick={qa}>Executar QA</button></div>
        {state?.qa?.[0] && <article><p className="large-status">{state.qa[0].score}%</p><p>Último relatório persistido</p><div className="check-grid">{Object.entries(state.qa[0].checks).map(([k,v]:Any)=><div key={k} className="check-item"><span>{v?'✓':'×'}</span>{k.replaceAll('_',' ')}</div>)}</div></article>}
        <div className="grid"><article><h3>Identidade</h3><p>Comparar rosto, cabelo, roupa, silhueta e proporção com os ativos travados.</p></article><article><h3>Continuidade</h3><p>Comparar estado de entrada/saída, geografia, eixo e posição de objetos.</p></article><article><h3>Áudio</h3><p>Revisar diálogo autorizado, lip sync, ambiência, foley e silêncio.</p></article><article><h3>Direitos</h3><p>Qualquer referência sem direitos confirmados bloqueia uso em geração.</p></article></div>
        <p className="warn">A referência de Samuel está descrita no cânone, mas os direitos dos arquivos de mídia ainda precisam ser confirmados. QA não transforma pendências em aprovação.</p>
      </section>}
      <footer><small>LYSGLU dirige, versiona e verifica. Os modelos são motores intercambiáveis. Nenhum candidato se torna cânone automaticamente.</small></footer>
    </main>
  );
}