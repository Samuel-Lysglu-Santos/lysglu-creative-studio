// LYSGLU Anime Studio — núcleo de domínio (sem provedor externo, sem gasto).
// Fonte da verdade: SQLite local. Geração externa NUNCA é fingida:
// adapters externos nascem "not_connected" e só compilam o brief.
import { DatabaseSync } from 'node:sqlite';
import { randomUUID, createHash } from 'node:crypto';
import { providerCenter, segmentPlan, buildProviderRequest, authHeadersFor, mapExternalStatus, extractExternalId, extractOutputUrls, PROVIDER_CONTRACTS } from './providers.mjs';
import { MODEL_CAPABILITIES, validateCanon, compileShotGraph, validateShotGraph, compilePromptPack, routeScene, directorSystemReport, sceneAssets } from './director-engine.mjs';
export { providerCenter, segmentPlan, buildProviderRequest } from './providers.mjs';

export const FORBIDDEN_KEYS = ['quote','credits','approved_credits','actual_credits','balance','saldo','cotacao','cotação','price','billing'];
export function containsForbidden(value){
  if(Array.isArray(value)) return value.some(containsForbidden);
  if(value && typeof value==='object') return Object.entries(value).some(([k,v])=>FORBIDDEN_KEYS.includes(k.toLowerCase())||containsForbidden(v));
  return false;
}
export const now = () => new Date().toISOString();
export const id = (p) => `${p}-${randomUUID().slice(0,8)}`;
export const fingerprint = (obj) => createHash('sha256').update(JSON.stringify(obj)).digest('hex').slice(0,16);

export function openDb(path=':memory:'){
  const db = new DatabaseSync(path);
  db.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;
  CREATE TABLE IF NOT EXISTS projects(id TEXT PRIMARY KEY,title TEXT NOT NULL,logline TEXT,created_at TEXT,updated_at TEXT);
  CREATE TABLE IF NOT EXISTS scenes(id TEXT PRIMARY KEY,project_id TEXT REFERENCES projects(id),title TEXT NOT NULL,runtime_seconds REAL,approval_status TEXT DEFAULT 'pending',data_json TEXT NOT NULL,version INTEGER DEFAULT 1,created_at TEXT,updated_at TEXT);
  CREATE TABLE IF NOT EXISTS assets(id TEXT PRIMARY KEY,project_id TEXT,kind TEXT,name TEXT,look_id TEXT,state TEXT,notes TEXT,version INTEGER DEFAULT 1,created_at TEXT);
  CREATE TABLE IF NOT EXISTS jobs(id TEXT PRIMARY KEY,scene_id TEXT,provider_id TEXT,mode TEXT,status TEXT,brief_json TEXT,result_json TEXT,error TEXT,created_at TEXT,updated_at TEXT);
  CREATE TABLE IF NOT EXISTS approvals(id TEXT PRIMARY KEY,scene_id TEXT,decision TEXT,by_whom TEXT,scope TEXT,created_at TEXT);
  CREATE TABLE IF NOT EXISTS qa_reports(id TEXT PRIMARY KEY,scene_id TEXT,checks_json TEXT,score INTEGER,created_at TEXT);
  CREATE TABLE IF NOT EXISTS audit_log(id INTEGER PRIMARY KEY AUTOINCREMENT,actor TEXT,action TEXT,entity TEXT,detail TEXT,created_at TEXT);
  CREATE TABLE IF NOT EXISTS media_references(id TEXT PRIMARY KEY,scene_id TEXT,asset_id TEXT,role TEXT,mime TEXT,bytes INTEGER,sha256 TEXT,source_url TEXT,rights_confirmed INTEGER DEFAULT 0,storage_path TEXT,created_at TEXT);`);
  const refCols=db.prepare("PRAGMA table_info(media_references)").all().map(c=>c.name);
  if(!refCols.includes('storage_path')) db.exec('ALTER TABLE media_references ADD COLUMN storage_path TEXT');
  const cols=db.prepare("PRAGMA table_info(jobs)").all().map(c=>c.name);
  for(const [col,type] of [['external_id','TEXT'],['idempotency_key','TEXT'],['attempts','INTEGER DEFAULT 0'],['segment_index','INTEGER DEFAULT 0']])
    if(!cols.includes(col)) db.exec(`ALTER TABLE jobs ADD COLUMN ${col} ${type}`);
  return db;
}
export function audit(db,actor,action,entity,detail=''){
  db.prepare('INSERT INTO audit_log(actor,action,entity,detail,created_at) VALUES(?,?,?,?,?)').run(actor,action,entity,String(detail).slice(0,500),now());
}

export function validateScene(scene){
  const errors=[];
  if(!scene?.scene_id) errors.push('scene_id ausente');
  if(!scene?.title?.trim()) errors.push('título ausente');
  if(!Array.isArray(scene?.beats)||!scene.beats.length) errors.push('timeline vazia');
  const beats=[...(scene?.beats||[])].sort((a,b)=>a.start_seconds-b.start_seconds);
  beats.forEach((b,i)=>{
    if(!(b.end_seconds>b.start_seconds)) errors.push(`beat ${i+1} duração inválida`);
    if(i===0&&b.start_seconds!==0) errors.push('timeline não começa em 0s');
    if(i>0&&b.start_seconds!==beats[i-1].end_seconds) errors.push(`lacuna/sobreposição antes do beat ${i+1}`);
    if(!b.action?.trim()) errors.push(`beat ${i+1} sem ação`);
    if(!b.camera_note?.trim()) errors.push(`beat ${i+1} sem câmera`);
    if(!b.continuity_handoff?.trim()) errors.push(`beat ${i+1} sem continuidade`);
  });
  if(beats.length&&beats.at(-1).end_seconds!==scene.runtime_seconds) errors.push('timeline não fecha no runtime');
  if(!scene?.characters?.length) errors.push('nenhum personagem');
  if(!scene?.location?.name) errors.push('cenário ausente');
  if(containsForbidden(scene)) errors.push('campo financeiro proibido');
  return {ok:errors.length===0,errors};
}

// --- Adapters de provedor: capacidades estudadas, conexão honesta ---
export const PROVIDERS = [
 {id:'local-dry-run',name:'Local Dry-Run · Storyboard',modes:['storyboard','prompt-pack','qa'],max_seconds:45,references:{image:99,video:0,audio:0},native_audio:false,notes:'Gera storyboard e documentos de direção locais; nunca se apresenta como vídeo de IA.'},
 {id:'runway',name:'Runway Dev · Model Hub',modes:['text-to-video','image-to-video','first-last-frame','multi-model'],default_model:'kling_4_5',max_seconds:45,references:{image:2,video:0,audio:0},native_audio:true,notes:'Hub principal. Kling 4.5 para takes longos com áudio nativo; Seedance 2.6 e Veo disponíveis como alternativas quando autorizados no workspace.'},
 {id:'seedance',name:'BytePlus ModelArk · Seedance 2.6',modes:['text-to-video','image-to-video','omni-reference','video-edit','video-extend','native-audio'],max_seconds:30,references:{image:30,video:10,audio:10},native_audio:true,notes:'Referências tipadas de imagem/vídeo/áudio, edição e extensão. Model ID é configurado por região/conta.'},
 {id:'veo',name:'Google Cloud · Veo 3.1',modes:['text-to-video','image-to-video','first-last-frame','ingredients','extend','native-audio'],default_model:'veo-3.1-generate-001',max_seconds:8,references:{image:3,video:0,audio:0},native_audio:true,notes:'Integração Vertex AI com OAuth, projeto e região. Duração 4/6/8s; imagem de sujeito restringe a 8s.'},
 {id:'higgsfield',name:'Higgsfield · Genjutsu Motion Transfer',modes:['motion-transfer','character-animation'],default_model:'higgsfield/genjutsu/motion-transfer/v1.0',max_seconds:null,references:{image:49,video:1,audio:0},native_audio:null,notes:'Transfere atuação de um vídeo de movimento para imagens de personagens. Endpoint público documentado e schema validado.'},
 {id:'kling',name:'Kling Open Platform · Direct API',modes:['text-to-video','image-to-video','first-last-frame','multi-shot','native-audio'],default_model:'kling-4.5-preview',max_seconds:45,references:{image:2,video:0,audio:0},native_audio:true,notes:'API oficial com Bearer API Key; Kling 4.5 Preview para takes longos e Kling 3.0 para multi-shot de até 6 planos/15s.'},
 {id:'luma',name:'Luma Agents · Ray 3.2',modes:['text-to-video','image-to-video','multi-keyframe','video-edit','video-reframe','extend'],default_model:'ray-3.2',max_seconds:10,references:{image:64,video:0,audio:0},native_audio:null,notes:'Keyframes múltiplos (1–64) indexados em 24 fps; start/end frame ou keyframes; geração e polling pela Agents API.'},
];
export const providerById = (pid) => PROVIDERS.find(p=>p.id===pid);
const capabilityModelFor = (providerId, requestedModel) => MODEL_CAPABILITIES.find(m => m.provider===providerId && (m.model_id===requestedModel || m.id===requestedModel)) || MODEL_CAPABILITIES.find(m => m.provider===providerId);

// Compilador de brief: a mesma cena gera contratos específicos, sem falsificar conexão.
export function compileBrief(scene, providerId, opts={}){
  const p=providerById(providerId);
  if(!p) throw new Error(`provedor desconhecido: ${providerId}`);
  const v=validateScene(scene);
  if(!v.ok) throw new Error('cena inválida: '+v.errors.join('; '));
  const env=opts.env||process.env;
  const model=opts.model||p.default_model||env.ARK_VIDEO_MODEL||null;
  const modelProfile=capabilityModelFor(providerId,model);
  const effectiveProvider={...p,max_seconds:modelProfile?.max_seconds??(providerId==='higgsfield'?scene.runtime_seconds:p.max_seconds)};
  const beats=scene.beats.map(b=>({t:`${b.start_seconds}-${b.end_seconds}s`,shot:b.shot_size,camera:b.camera_note,action:b.action,sound:b.sound_cues||[],handoff:b.continuity_handoff}));
  const director=compileDirectorPlan(scene);
  const promptPack=compilePromptPack(scene);
  const base={provider:p.id,provider_status:'not_connected',model_id:model||modelProfile?.model_id||null,
    scene_id:scene.scene_id,title:scene.title,runtime_seconds:scene.runtime_seconds,
    aspect_ratio:scene.production?.aspect_ratio||'16:9',fps:scene.production?.fps||24,
    references:scene.characters.map(c=>({role:'character',id:c.asset_id,name:c.name,look:c.look_id,state:c.state}))
      .concat([{role:'location',id:scene.location.asset_id,name:scene.location.name,anchors:scene.location.anchors}]),
    camera:scene.camera_plan,sound:scene.sound_plan,final_frame:scene.final_frame,beats,
    director_plan:director,prompt_pack:promptPack,
    constraints:['cânone versionado e travado','não redesenhar identidade de personagem','antagonista permanece sem rosto','landmarks do cenário não mudam','continuidade de entrada/saída entre planos','sem texto/logo/subtítulo não solicitado']};
  if(providerId==='higgsfield') base.prompt=`${scene.premise} Transferir o movimento de referência para ${scene.characters.map(c=>`@${c.asset_id}`).join(', ')} mantendo os looks travados.`;
  else base.prompt=promptPack.shots.map(s=>s.prompt).join('\n\n');
  base.shots=director.shots;
  base.keyframes=promptPack.shots.map(s=>({shot_id:s.shot_id,entry:s.prompt.split('\n').find(x=>x.startsWith('CONTINUITY ENTRY:')),exit:s.prompt.split('\n').find(x=>x.startsWith('EXIT FRAME:'))}));
  base.segments=segmentPlan(scene,effectiveProvider);
  const center=providerCenter(PROVIDERS,env).find(x=>x.id===providerId);
  base.connection=center?.connection||'unknown';
  let providerRequest;
  try { providerRequest=buildProviderRequest(scene,effectiveProvider,base,{...opts,model,defer_media_inputs:providerId==='higgsfield',project:opts.project||env.GOOGLE_CLOUD_PROJECT,location:opts.location||env.GOOGLE_CLOUD_LOCATION,output_gcs_uri:opts.output_gcs_uri||env.GOOGLE_CLOUD_OUTPUT_URI}); }
  catch(error){ providerRequest={method:null,url:null,body:null,configuration_required:String(error.message||error)}; }
  base.provider_request=providerRequest;
  base.fingerprint=fingerprint({provider:providerId,model,brief:base});
  base.submittable=providerId==='local-dry-run' || (center?.connection==='ready_to_submit' && !!providerRequest.method);
  base.honest_note=providerId==='local-dry-run'
    ? 'Dry-run local: gera storyboard SVG e Prompt Pack. Não gera vídeo de IA.'
    : !providerRequest.method ? (providerRequest.configuration_required||'Adapter ainda não configurado para submissão.')
    : center?.connection!=='ready_to_submit' ? `${p.name} não pode submeter agora: ${center?.connection||'connection_unknown'}.`
    : 'Pronto para uma submissão externa depois da aprovação da cena e da validação das referências.';
  return base;
}

// Storyboard local determinístico (SVG) — candidato visual honesto, não vídeo.
export function renderStoryboardSvg(scene){
  const w=960, bh=120, h=bh*scene.beats.length+70;
  const esc=s=>String(s).replace(/[<>&"]/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;'}[c]));
  const rows=scene.beats.map((b,i)=>`
   <g transform="translate(0,${60+i*bh})">
    <rect x="16" y="8" width="300" height="${bh-16}" rx="10" fill="#241a20" stroke="#b87333"/>
    <text x="32" y="38" fill="#f3e9d2" font-size="17" font-family="sans-serif">${esc(b.title||('Beat '+(i+1)))}</text>
    <text x="32" y="62" fill="#d8b48a" font-size="13" font-family="sans-serif">${b.start_seconds}–${b.end_seconds}s · ${esc(b.shot_size||'')}</text>
    <text x="32" y="84" fill="#cbb" font-size="12" font-family="sans-serif">${esc(b.camera_note)}</text>
    <foreignObject x="332" y="8" width="612" height="${bh-16}"><div xmlns="http://www.w3.org/1999/xhtml" style="color:#eee;font:13px sans-serif;line-height:1.45">${esc(b.action)}<br/><span style="color:#d8b48a">Som: ${esc((b.sound_cues||[]).join(', '))} · Handoff: ${esc(b.continuity_handoff)}</span></div></foreignObject>
   </g>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="100%" height="100%" fill="#171114"/><text x="16" y="36" fill="#f3e9d2" font-size="22" font-family="sans-serif">LYSGLU · ${esc(scene.title)} · storyboard dry-run</text>${rows}</svg>`;
}

// --- Serviço de produção com gates ---
export function seedProject(db, scene){
  const pid='proj-antes-ultima-silaba';
  if(db.prepare('SELECT id FROM projects WHERE id=?').get(pid)) return pid;
  db.prepare('INSERT INTO projects VALUES(?,?,?,?,?)').run(pid,'Antes da Última Sílaba',scene.premise,now(),now());
  db.prepare('INSERT INTO scenes(id,project_id,title,runtime_seconds,approval_status,data_json,version,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?)')
    .run(scene.scene_id,pid,scene.title,scene.runtime_seconds,scene.approval?.status||'pending',JSON.stringify(scene),1,now(),now());
  for(const c of scene.characters) db.prepare('INSERT OR IGNORE INTO assets VALUES(?,?,?,?,?,?,?,?,?)').run(c.asset_id,pid,'character',c.name,c.look_id,c.state,c.notes,1,now());
  db.prepare('INSERT OR IGNORE INTO assets VALUES(?,?,?,?,?,?,?,?,?)').run(scene.location.asset_id,pid,'location',scene.location.name,'default',scene.location.anchors.join('; '),'',1,now());
  for(const pr of scene.props||[]) db.prepare('INSERT OR IGNORE INTO assets VALUES(?,?,?,?,?,?,?,?,?)').run(pr.asset_id,pid,'prop',pr.name,'default',pr.state,'',1,now());
  audit(db,'system','seed','project',pid);
  return pid;
}
export function getScene(db,sceneId){
  const row=db.prepare('SELECT * FROM scenes WHERE id=?').get(sceneId);
  if(!row) return null;
  return {...row,data:JSON.parse(row.data_json)};
}

export function updateScene(db,sceneId,patch={},expectedVersion=null){
  const current=getScene(db,sceneId); if(!current) throw new Error('cena não encontrada');
  if(expectedVersion!==null && Number(expectedVersion)!==Number(current.version)) throw new Error('conflito de versão: recarregue a cena antes de editar');
  const active=db.prepare("SELECT COUNT(*) c FROM jobs WHERE scene_id=? AND status IN ('submitting','submitted','running','submission_unknown')").get(sceneId).c;
  if(active>0) throw new Error('cena bloqueada: existe geração em andamento ou envio ainda não reconciliado');
  const allowed=['title','premise','runtime_seconds','production','characters','location','props','camera_plan','beats','sound_plan','final_frame','continuity'];
  const unknown=Object.keys(patch).filter(k=>!allowed.includes(k)); if(unknown.length) throw new Error('campos de cena não editáveis: '+unknown.join(', '));
  const next={...current.data,...patch};
  if(current.data.canon?.status==='locked'){
    const before=buildCanonManifest(current.data).manifest_fingerprint;
    const after=buildCanonManifest(next).manifest_fingerprint;
    if(before!==after) throw new Error('cânone travado: desbloqueie e abra uma nova revisão antes de alterar identidade, ativos ou invariantes');
  }
  const valid=validateScene(next); if(!valid.ok) throw new Error('cena inválida: '+valid.errors.join('; '));
  next.approval={...(next.approval||{}),status:'pending',approved_at:null,approved_by:null};
  next.generation={...(next.generation||{}),status:'not_submitted',job_id:'',output_uri:''};
  const version=Number(current.version)+1;
  const projectId=current.project_id;
  const nextAssets=sceneAssets(next);
  const referenced=db.prepare('SELECT DISTINCT asset_id FROM media_references WHERE scene_id=?').all(sceneId).map(x=>x.asset_id);
  const nextIds=new Set(nextAssets.map(a=>a.id));
  for(const rid of referenced) if(!nextIds.has(rid)) throw new Error(`ativo ${rid} não pode ser removido enquanto possui referências na biblioteca`);
  db.prepare("UPDATE scenes SET title=?,runtime_seconds=?,approval_status='pending',data_json=?,version=?,updated_at=? WHERE id=?")
    .run(next.title,next.runtime_seconds,JSON.stringify(next),version,now(),sceneId);
  for(const asset of nextAssets){
    const existing=db.prepare('SELECT id FROM assets WHERE id=? AND project_id=?').get(asset.id,projectId);
    if(existing) db.prepare('UPDATE assets SET kind=?,name=?,look_id=?,state=?,version=version+1 WHERE id=? AND project_id=?').run(asset.kind,asset.name,asset.look_id,asset.state,asset.id,projectId);
    else db.prepare('INSERT INTO assets VALUES(?,?,?,?,?,?,?,?,?)').run(asset.id,projectId,asset.kind,asset.name,asset.look_id,asset.state,'',1,now());
  }
  db.prepare(`DELETE FROM assets WHERE project_id=? AND id NOT IN (${nextAssets.map(()=>'?').join(',')})`).run(projectId,...nextAssets.map(a=>a.id));
  audit(db,'owner','scene:update',sceneId,`version=${version}`);
  return getScene(db,sceneId);
}
export function unlockCanon(db,sceneId,expectedVersion=null){
  const current=getScene(db,sceneId); if(!current) throw new Error('cena não encontrada');
  if(expectedVersion!==null && Number(expectedVersion)!==Number(current.version)) throw new Error('conflito de versão');
  if(current.data.canon?.status!=='locked') throw new Error('cânone já está desbloqueado');
  const next={...current.data,canon:{...current.data.canon,status:'unlocked'}};
  db.prepare("UPDATE scenes SET approval_status='pending',data_json=?,version=version+1,updated_at=? WHERE id=?").run(JSON.stringify(next),now(),sceneId);
  audit(db,'owner','canon:unlock',sceneId,`revision=${next.canon.revision}`);
  return getScene(db,sceneId);
}
export function lockCanon(db,sceneId,expectedVersion=null){
  const current=getScene(db,sceneId); if(!current) throw new Error('cena não encontrada');
  if(expectedVersion!==null && Number(expectedVersion)!==Number(current.version)) throw new Error('conflito de versão');
  const proposed={...current.data,canon:{...(current.data.canon||{}),status:'locked',revision:Number(current.data.canon?.revision||0)+1}};
  const validation=validateCanon(proposed);
  if(!validation.ok) throw new Error('cânone não pode ser travado: '+validation.errors.join('; '));
  db.prepare("UPDATE scenes SET approval_status='pending',data_json=?,version=version+1,updated_at=? WHERE id=?").run(JSON.stringify(proposed),now(),sceneId);
  audit(db,'owner','canon:lock',sceneId,`revision=${proposed.canon.revision};fingerprint=${validation.manifest.manifest_fingerprint}`);
  return {scene:getScene(db,sceneId),manifest:validation.manifest};
}
export function runQa(db,sceneId){
  const s=getScene(db,sceneId); if(!s) throw new Error('cena não encontrada');
  const v=validateScene(s.data);
  const canon=validateCanon(s.data), graph=validateShotGraph(s.data);
  const checks={timeline_continua:v.ok,canon_validado:canon.ok,shot_graph_valido:graph.ok,
    personagens:s.data.characters.length>0,cenario:!!s.data.location?.name,
    camera:!!s.data.camera_plan?.primary_move,som:!!s.data.sound_plan,quadro_final:!!s.data.final_frame?.description,
    identidade_travada:!!s.data.qa?.identity_locked,
    continuidade:s.data.beats.every(b=>!!b.continuity_handoff?.trim()),
    audio:s.data.beats.every(b=>(b.sound_cues||[]).length>0),
    referencias_com_direitos:db.prepare('SELECT COUNT(*) c FROM media_references WHERE scene_id=? AND rights_confirmed=1').get(sceneId).c>0 || !!s.data.qa?.rights_checked,
    direitos:!!s.data.qa?.rights_checked,sem_campos_financeiros:!containsForbidden(s.data)};
  const score=Math.round(Object.values(checks).filter(Boolean).length/Object.keys(checks).length*100);
  const rid=id('qa');
  db.prepare('INSERT INTO qa_reports VALUES(?,?,?,?,?)').run(rid,sceneId,JSON.stringify(checks),score,now());
  audit(db,'qa','run',sceneId,`score=${score}`);
  return {id:rid,checks,score,errors:v.errors};
}
export function decideApproval(db,sceneId,decision,byWhom,scope=''){
  if(!['approved','changes_requested','rejected'].includes(decision)) throw new Error('decisão inválida');
  const s=getScene(db,sceneId); if(!s) throw new Error('cena não encontrada');
  const aid=id('appr');
  db.prepare('INSERT INTO approvals VALUES(?,?,?,?,?,?)').run(aid,sceneId,decision,byWhom,scope,now());
  db.prepare('UPDATE scenes SET approval_status=?,updated_at=? WHERE id=?').run(decision,now(),sceneId);
  audit(db,byWhom,'approval:'+decision,sceneId,scope);
  return {id:aid,decision};
}
// Fila: enqueue só com aprovação; provedor externo não conectado => job bloqueado honesto.
export function enqueueJob(db,sceneId,providerId,opts={}){
  const s=getScene(db,sceneId); if(!s) throw new Error('cena não encontrada');
  if(s.approval_status!=='approved') throw new Error('gate: cena sem aprovação do Samuel — job recusado');
  const brief=compileBrief(s.data,providerId,{...opts,env:opts.env||process.env});
  const idem=opts.idempotency_key||fingerprint({sceneId,providerId,model:brief.model_id,segment:opts.segment_index||0,fp:brief.fingerprint});
  const existing=db.prepare('SELECT id,status FROM jobs WHERE idempotency_key=?').get(idem);
  if(existing){audit(db,'producer','enqueue:duplicate',existing.id,idem);return{id:existing.id,status:existing.status,brief,duplicate:true};}
  const jid=id('job');
  const local=providerId==='local-dry-run';
  const status=local?'queued':brief.submittable?'ready_to_submit':'blocked_not_connected';
  db.prepare('INSERT INTO jobs(id,scene_id,provider_id,mode,status,brief_json,result_json,error,created_at,updated_at,idempotency_key,segment_index) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)')
    .run(jid,sceneId,providerId,brief.model_id||'generate',status,JSON.stringify(brief),null,brief.submittable?null:brief.honest_note,now(),now(),idem,opts.segment_index||0);
  audit(db,'producer','enqueue',jid,`${providerId}:${status}:${brief.model_id||'no-model'}`);
  return{id:jid,status,brief};
}
export function processQueue(db){
  // O worker local só renderiza SVG. Jobs externos jamais são tratados como storyboard.
  const queued=db.prepare("SELECT * FROM jobs WHERE status='queued' AND provider_id='local-dry-run' ORDER BY created_at").all();
  const done=[];
  for(const job of queued){
    db.prepare("UPDATE jobs SET status='running',updated_at=? WHERE id=? AND status='queued'").run(now(),job.id);
    try{
      const s=getScene(db,job.scene_id); const svg=renderStoryboardSvg(s.data);
      const promptPack=compilePromptPack(s.data); const shotGraph=compileShotGraph(s.data);
      const result={kind:'storyboard_svg',bytes:Buffer.byteLength(svg),svg,prompt_pack:promptPack,shot_graph:shotGraph,
        note:'Candidato visual local. Não é vídeo de IA; a aprovação final é humana.'};
      db.prepare("UPDATE jobs SET status='candidate_ready',result_json=?,updated_at=? WHERE id=?").run(JSON.stringify(result),now(),job.id);
      audit(db,'worker','candidate_ready',job.id,`bytes=${result.bytes}`); done.push({id:job.id,status:'candidate_ready',bytes:result.bytes});
    }catch(e){db.prepare("UPDATE jobs SET status='failed',error=?,updated_at=? WHERE id=?").run(String(e.message||e),now(),job.id);done.push({id:job.id,status:'failed',error:String(e.message||e)});}
  }
  return done;
}

export function studioState(db){
  const projects=db.prepare('SELECT * FROM projects').all();
  const scenes=db.prepare('SELECT id,project_id,title,runtime_seconds,approval_status,version,updated_at FROM scenes').all();
  const assets=db.prepare('SELECT * FROM assets ORDER BY kind,name').all();
  const jobs=db.prepare('SELECT id,scene_id,provider_id,mode,status,error,created_at,updated_at FROM jobs ORDER BY created_at DESC LIMIT 30').all();
  const qa=db.prepare('SELECT * FROM qa_reports ORDER BY created_at DESC LIMIT 5').all().map(r=>({...r,checks:JSON.parse(r.checks_json)}));
  const auditLog=db.prepare('SELECT * FROM audit_log ORDER BY id DESC LIMIT 30').all();
  const references=db.prepare('SELECT * FROM media_references ORDER BY created_at DESC LIMIT 50').all();
  const sceneRow=scenes[0]?getScene(db,scenes[0].id):null;
  return {projects,scenes,assets,jobs,qa,audit:auditLog,references,providers:providerCenter(PROVIDERS),
    director:sceneRow?directorSystemReport(sceneRow.data):null,model_catalog:MODEL_CAPABILITIES};
}


// --- Referências com direitos (upload validado por metadados; binário fora do banco) ---
const MIME_OK=['image/png','image/jpeg','image/webp','video/mp4','audio/wav','audio/mpeg'];
export function registerReference(db,{scene_id='scene-001',asset_id,role='reference_image',mime,bytes,sha256,source_url=null,rights_confirmed=false,storage_path=null}={}){
  if(!asset_id) throw new Error('asset_id ausente');
  if(!MIME_OK.includes(mime)) throw new Error('mime não permitido: '+mime);
  const target=getScene(db,scene_id); if(!target) throw new Error('cena da referência não encontrada');
  const knownAsset=sceneAssets(target.data).some(a=>a.id===asset_id); if(!knownAsset) throw new Error('asset_id não pertence ao cânone/cena selecionada');
  if(!(bytes>0)||bytes>200_000_000) throw new Error('tamanho inválido');
  if(!/^[a-f0-9]{64}$/i.test(sha256||'')) throw new Error('sha256 inválido');
  if(source_url&&!/^https:\/\//.test(source_url)) throw new Error('source_url precisa ser HTTPS');
  if(storage_path&&!/^[a-f0-9]{64}\.(png|jpg|webp|mp4|wav|mp3)$/i.test(storage_path)) throw new Error('storage_path inválido');
  if(containsForbidden({asset_id,role})) throw new Error('campo financeiro proibido');
  const rid=id('ref');
  db.prepare('INSERT INTO media_references(id,scene_id,asset_id,role,mime,bytes,sha256,source_url,rights_confirmed,storage_path,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)')
    .run(rid,scene_id,asset_id,role,mime,bytes,sha256.toLowerCase(),source_url,rights_confirmed?1:0,storage_path,now());
  audit(db,'library','reference:register',rid,`${asset_id}:${role}:rights=${!!rights_confirmed}:stored=${!!storage_path}`);
  return {id:rid,scene_id,asset_id,role,mime,bytes,sha256:sha256.toLowerCase(),source_url,rights_confirmed:!!rights_confirmed,stored:!!storage_path};
}
export function confirmReferenceRights(db,referenceId,confirmed,actor='owner'){
  const ref=db.prepare('SELECT * FROM media_references WHERE id=?').get(referenceId);
  if(!ref) throw new Error('referência não encontrada');
  if(confirmed!==true) throw new Error('confirmação explícita de direitos é obrigatória');
  db.prepare('UPDATE media_references SET rights_confirmed=1 WHERE id=?').run(referenceId);
  audit(db,actor,'reference:rights_confirmed',referenceId,`sha256=${ref.sha256}`);
  return {id:referenceId,rights_confirmed:true,sha256:ref.sha256};
}
// --- Submit/poll reais, atrás de dois gates. fetchFn injetável para teste sem rede/gasto. ---
export async function submitJob(db,jobId,{fetchFn=fetch,env=process.env,reference_url=null,first_frame_url=null,last_frame_url=null,reference_urls=[],video_reference_urls=[],audio_reference_urls=[],subject_image_urls=[],motion_video_url=null,keyframes=null,keyframe_indexes=null,model=null,resolution=null,callback_url=null,base_url=null,authorized_reference_ids=[]}={}){
  const job=db.prepare('SELECT * FROM jobs WHERE id=?').get(jobId); if(!job) throw new Error('job não encontrado');
  if(job.external_id) return{id:job.id,status:job.status,external_id:job.external_id,duplicate:true};
  if(job.status==='submission_unknown') throw new Error('submit bloqueado: status submission_unknown. Reconcilie o ID no painel do provedor antes de qualquer retry para evitar cobrança duplicada.');
  if(job.status!=='ready_to_submit') throw new Error(`submit bloqueado: job está ${job.status}, deveria estar ready_to_submit`);
  const center=providerCenter(PROVIDERS,env).find(p=>p.id===job.provider_id);
  if(!center||center.connection!=='ready_to_submit') throw new Error(`submit bloqueado: ${job.provider_id} está ${center?.connection||'desconhecido'} — sem chave/gate, nada é submetido`);
  const scene=getScene(db,job.scene_id); if(scene.approval_status!=='approved') throw new Error('gate: cena sem aprovação do Samuel — submit recusado');
  const suppliedUrls=[reference_url,first_frame_url,last_frame_url,...reference_urls,...video_reference_urls,...audio_reference_urls,...subject_image_urls,motion_video_url,...(keyframes||[])].filter(Boolean);
  const refs=db.prepare('SELECT id,source_url,rights_confirmed FROM media_references WHERE scene_id=?').all(job.scene_id);
  const authorizedIds=new Set(authorized_reference_ids);
  for(const url of suppliedUrls){ if(!refs.some(r=>r.rights_confirmed===1 && (r.source_url===url || authorizedIds.has(r.id)))) throw new Error('referência bloqueada: registre o arquivo na biblioteca e confirme os direitos antes de gerar'); }
  if(scene.data.production?.requires_first_last_frame && (!first_frame_url || !last_frame_url))
    throw new Error('cena exige first frame e last frame aprovados no Canon Vault antes de gerar.');
  const unconfirmed=db.prepare('SELECT COUNT(*) c FROM media_references WHERE scene_id=? AND rights_confirmed=0').get(job.scene_id).c;
  if(unconfirmed>0) throw new Error('há referência da cena com direitos pendentes; confirme ou remova antes de submeter');
  const brief=JSON.parse(job.brief_json);
  if(Array.isArray(brief.segments) && brief.segments.length>1)
    throw new Error(`gate de sequência: ${job.provider_id} exige ${brief.segments.length} segmentos para esta cena. O executor de sequência com dependência de quadro de saída ainda não está habilitado; nenhum segmento parcial será cobrado.`);
  const req=buildProviderRequest(scene.data,providerById(job.provider_id),brief,{segment_index:job.segment_index||0,
    reference_url,first_frame_url,last_frame_url,reference_urls,video_reference_urls,audio_reference_urls,subject_image_urls,motion_video_url,keyframes,keyframe_indexes,model:model||brief.model_id,resolution,callback_url,base_url});
  if(!req.method) throw new Error(req.configuration_required||'provedor sem rota de submissão');
  db.prepare("UPDATE jobs SET status='submitting',attempts=attempts+1,updated_at=? WHERE id=? AND status='ready_to_submit'").run(now(),jobId);
  let res,payload;
  try {
    const headers={ 'content-type':'application/json', ...authHeadersFor(job.provider_id,env) };
    res=await fetchFn(req.url,{method:req.method,headers,body:JSON.stringify(req.body),signal:AbortSignal.timeout(120000)});
    payload=await res.json().catch(()=>({}));
  } catch(e) {
    // A rede pode falhar depois de o provedor aceitar o pedido. Nunca reenviar às cegas.
    const message=String(e.message||e).slice(0,500);
    db.prepare("UPDATE jobs SET status='submission_unknown',error=?,updated_at=? WHERE id=?").run(message,now(),jobId);
    audit(db,'worker','submit:unknown',jobId,message);
    throw new Error('resultado do envio é desconhecido; o job ficou bloqueado para evitar geração/cobrança duplicada. Verifique no painel do provedor e reconcilie antes de tentar novamente.');
  }
  if(!res.ok){
    const err=`provedor HTTP ${res.status}: ${JSON.stringify(payload).slice(0,300)}`;
    db.prepare("UPDATE jobs SET status='failed',error=?,result_json=?,updated_at=? WHERE id=?").run(err,JSON.stringify({provider_response:payload}),now(),jobId);
    audit(db,'worker','submit:failed',jobId,err); throw new Error(err);
  }
  const externalId=extractExternalId(payload);
  if(!externalId){
    db.prepare("UPDATE jobs SET status='submission_unknown',error=?,result_json=?,updated_at=? WHERE id=?")
      .run('provedor respondeu sem identificador reconhecido',JSON.stringify({provider_response:payload}),now(),jobId);
    throw new Error('provedor respondeu sem identificador reconhecido; job bloqueado em submission_unknown para reconciliação manual.');
  }
  db.prepare("UPDATE jobs SET status='submitted',external_id=?,error=NULL,result_json=?,updated_at=? WHERE id=?")
    .run(externalId,JSON.stringify({provider_response:payload,adapter_model:req.adapter_model,poll:req.poll}),now(),jobId);
  audit(db,'worker','submit',jobId,`${job.provider_id}:${externalId}`);
  return{id:jobId,status:'submitted',external_id:externalId,adapter_model:req.adapter_model};
}
export async function pollJob(db,jobId,{fetchFn=fetch,env=process.env}={}){
  const job=db.prepare('SELECT * FROM jobs WHERE id=?').get(jobId); if(!job) throw new Error('job não encontrado');
  if(['candidate_ready','failed'].includes(job.status)) return{id:job.id,status:job.status,terminal:true};
  if(job.status==='submission_unknown') return{id:job.id,status:job.status,note:'Envio não reconciliado; não consultar nem reenviar por ID ausente.'};
  if(!job.external_id) return{id:job.id,status:job.status,note:'sem id externo: nada para consultar'};
  const center=providerCenter(PROVIDERS,env).find(p=>p.id===job.provider_id);
  if(!center?.key_present) throw new Error('poll bloqueado: credencial do provedor ausente');
  const scene=getScene(db,job.scene_id);
  const brief=JSON.parse(job.brief_json);
  const storedResult=job.result_json?JSON.parse(job.result_json):{};
  const providerResponse=storedResult.provider_response||{};
  const req=storedResult.poll?null:buildProviderRequest(scene.data,providerById(job.provider_id),brief,{segment_index:job.segment_index||0,model:brief.model_id});
  const poll=storedResult.poll||req?.poll;
  if(!poll) throw new Error('poll não configurado para este adapter');
  let url=poll.url_template.replace('{external_id}',encodeURIComponent(job.external_id));
  if(job.provider_id==='higgsfield' && poll.prefer_response_url && providerResponse.status_url){
    const returned=new URL(providerResponse.status_url);
    if(returned.protocol!=='https:'||returned.hostname!=='api.higgsfield.ai'||returned.pathname!==`/requests/${job.external_id}/status`)
      throw new Error('Higgsfield status_url retornada não passou na validação de origem e identificador.');
    url=returned.toString();
  }
  const method=poll.method||'GET';
  const body=poll.body?JSON.parse(JSON.stringify(poll.body).replaceAll('{external_id}',job.external_id)):undefined;
  const res=await fetchFn(url,{method,headers:{...authHeadersFor(job.provider_id,env),...(body?{'content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});
  const payload=await res.json().catch(()=>({}));
  if(!res.ok) throw new Error(`poll HTTP ${res.status}`);
  return applyExternalResult(db,job,payload,'poll');
}
export function applyExternalResult(db,job,payload,via){
  const status=mapExternalStatus(job.provider_id,payload); const urls=extractOutputUrls(payload);
  const result=status==='candidate_ready'?{kind:'external_candidate',output_urls:urls,
      provider_payload:payload,note:'Candidato do provedor. Arquive o arquivo no storage do estúdio e passe por QA/aprovação; nunca é aprovado automaticamente.'}
    :status==='status_unknown'?{kind:'provider_status_unknown',raw_status:payload.status||payload.state||payload.task_status||null,provider_payload:payload}:null;
  db.prepare('UPDATE jobs SET status=?,result_json=COALESCE(?,result_json),updated_at=? WHERE id=?')
    .run(status,result?JSON.stringify(result):null,now(),job.id);
  audit(db,'worker',via+':'+status,job.id,`urls=${urls.length}`);
  return{id:job.id,status,output_urls:urls,raw_status:status==='status_unknown'?(payload.status||payload.state||null):undefined};
}
// Webhook idempotente: terminal não regride; id externo precisa casar com job conhecido.
export function applyWebhook(db,providerId,payload){
  const externalId=extractExternalId(payload);
  if(!externalId) throw new Error('webhook sem id externo');
  const job=db.prepare('SELECT * FROM jobs WHERE provider_id=? AND external_id=?').get(providerId,externalId);
  if(!job){ audit(db,'webhook','unknown_job',providerId,externalId); return {accepted:false,reason:'job desconhecido'}; }
  if(['candidate_ready','failed'].includes(job.status)) return {accepted:true,id:job.id,status:job.status,duplicate:true};
  return {accepted:true,...applyExternalResult(db,job,payload,'webhook')};
}
export function exportStudio(db,sceneId='scene-001'){
  const s=getScene(db,sceneId); if(!s) throw new Error('cena não encontrada');
  return {exported_at:now(),scene:s.data,approval_status:s.approval_status,
    providers:providerCenter(PROVIDERS).map(p=>({id:p.id,connection:p.connection,env_required:p.env_required})),
    director:directorSystemReport(s.data),shot_graph:compileShotGraph(s.data),prompt_pack:compilePromptPack(s.data),
    jobs:db.prepare('SELECT id,provider_id,status,external_id,segment_index,error,created_at FROM jobs WHERE scene_id=? ORDER BY created_at').all(sceneId),
    qa:db.prepare('SELECT score,checks_json,created_at FROM qa_reports WHERE scene_id=? ORDER BY created_at DESC LIMIT 5').all(sceneId)
      .map(r=>({score:r.score,checks:JSON.parse(r.checks_json),created_at:r.created_at})),
    references:db.prepare('SELECT * FROM media_references WHERE scene_id=?').all(sceneId),
    audit:db.prepare('SELECT actor,action,entity,detail,created_at FROM audit_log ORDER BY id DESC LIMIT 50').all()};
}


// --- Sistema original LYSGLU (engenharia reversa de comportamento público, sem cópia) ---
// Junta o melhor observável: elementos @ + bíblia (Higgsfield), referência/câmera (Runway),
// multimodal/lip sync (Seedance), áudio nativo/ingredients (Veo), multi-shot/motion (Kling),
// keyframes (Luma) — e melhora com cânone travado, gate Samuel e QA antes de aprovar.
export function compileDirectorPlan(scene){
  const v=validateScene(scene); if(!v.ok) throw new Error('cena inválida: '+v.errors.join('; '));
  const elements=[...scene.characters.map(c=>({mention:'@'+c.asset_id,kind:'character',name:c.name,look:c.look_id,lock:c.state})),
    {mention:'@'+scene.location.asset_id,kind:'location',name:scene.location.name,lock:scene.location.anchors.join('; ')},
    ...(scene.props||[]).map(pr=>({mention:'@'+pr.asset_id,kind:'prop',name:pr.name,lock:pr.state}))];
  const shots=scene.beats.map((b,i)=>({index:i,start_seconds:b.start_seconds,end_seconds:b.end_seconds,
    shot_size:b.shot_size,camera:b.camera_note,action:b.action,
    elements:elements.map(e=>e.mention),sound:b.sound_cues||[],
    continuity_in:i===0?'abertura da cena':scene.beats[i-1].continuity_handoff,
    continuity_out:b.continuity_handoff}));
  return {system:'LYSGLU Director System (original)',scene_id:scene.scene_id,elements,shots,
    keyframes:[{at_seconds:0,role:'first_frame',desc:scene.beats[0].action},
      {at_seconds:scene.runtime_seconds,role:'last_frame',desc:scene.final_frame.description}],
    camera:{primary_move:scene.camera_plan.primary_move,take_type:scene.camera_plan.take_type||null},
    audio:{plan:scene.sound_plan,lip_sync:'só quando houver diálogo aprovado; sem diálogo, ambiência e silêncio com função'},
    references:{roles:['character','location','prop','first_frame','last_frame','style','audio'],
      rule:'referência sem direitos confirmados não entra em geração'},
    qa_gates:['identidade travada por @elemento','continuidade entre shots','câmera legível','áudio sem excesso','direitos confirmados','aprovação Samuel'],
    improvement:'Cânone e gate humano são do estúdio; provedor é peça trocável. Candidato nunca vira aprovado automático.'};
}