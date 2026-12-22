// API local do LYSGLU Anime Studio. Bind 127.0.0.1 por padrão.
// Segurança: token opcional via STUDIO_TOKEN (header x-studio-token), CSP,
// validação de entrada, limite de corpo, auditoria de toda mutação.
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, mkdirSync, writeFileSync } from 'node:fs';
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDb, seedProject, studioState, getScene, runQa, decideApproval, enqueueJob, processQueue, compileBrief, audit, providerCenter, PROVIDERS, registerReference, confirmReferenceRights, updateScene, unlockCanon, lockCanon, submitJob, pollJob, applyWebhook, exportStudio, compileDirectorPlan } from './studio-core.mjs';
import { MODEL_CAPABILITIES, buildCanonManifest, validateCanon, compileShotGraph, validateShotGraph, compilePromptPack, routeScene, directorSystemReport, compileSequencePlan } from './director-engine.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const dbPath = process.env.STUDIO_DB || join(root, 'studio.db');
export const db = openDb(dbPath);
seedProject(db, JSON.parse(readFileSync(join(root,'src/data/scene-001.json'),'utf8')));

const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png'};
function send(res,code,body,type='application/json'){
  res.writeHead(code,{'content-type':type,'content-security-policy':"default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'",'x-content-type-options':'nosniff','referrer-policy':'no-referrer'});
  res.end(type==='application/json'?JSON.stringify(body):body);
}
async function readJson(req){
  const chunks=[]; let size=0;
  for await(const c of req){ size+=c.length; if(size>1_000_000) throw new Error('corpo grande demais'); chunks.push(c); }
  return chunks.length?JSON.parse(Buffer.concat(chunks).toString()):{};
}
async function readRaw(req,limit=200_000_000){
  const chunks=[]; let size=0;
  for await(const c of req){ size+=c.length; if(size>limit) throw new Error('arquivo excede o limite de 200 MB'); chunks.push(c); }
  return Buffer.concat(chunks);
}
function hasValidMagic(mime,buf){
  if(mime==='image/png') return buf.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
  if(mime==='image/jpeg') return buf[0]===0xff&&buf[1]===0xd8&&buf.at(-2)===0xff&&buf.at(-1)===0xd9;
  if(mime==='image/webp') return buf.toString('ascii',0,4)==='RIFF'&&buf.toString('ascii',8,12)==='WEBP';
  if(mime==='video/mp4') return buf.toString('ascii',4,8)==='ftyp';
  if(mime==='audio/wav') return buf.toString('ascii',0,4)==='RIFF'&&buf.toString('ascii',8,12)==='WAVE';
  if(mime==='audio/mpeg') return buf.toString('ascii',0,3)==='ID3'||(buf[0]===0xff&&(buf[1]&0xe0)===0xe0);
  return false;
}
function signedMediaUrl(refId){
  const base=process.env.STUDIO_PUBLIC_URL, secret=process.env.STUDIO_MEDIA_SIGNING_SECRET;
  if(!base||!secret) throw new Error('Para enviar uploads locais a provedores externos, configure STUDIO_PUBLIC_URL HTTPS e STUDIO_MEDIA_SIGNING_SECRET.');
  const expires=Math.floor(Date.now()/1000)+3600;
  const signature=createHmac('sha256',secret).update(`${refId}:${expires}`).digest('hex');
  return `${base.replace(/\/$/,'')}/api/media/${encodeURIComponent(refId)}?expires=${expires}&sig=${signature}`;
}
function verifyMediaSignature(refId,expires,signature){
  const secret=process.env.STUDIO_MEDIA_SIGNING_SECRET;
  if(!secret||!/^\d+$/.test(expires||'')||Number(expires)<Math.floor(Date.now()/1000)||Number(expires)>Math.floor(Date.now()/1000)+3600) return false;
  const expected=createHmac('sha256',secret).update(`${refId}:${expires}`).digest('hex');
  const a=Buffer.from(expected,'hex'), b=Buffer.from(signature||'','hex');
  return a.length===b.length&&timingSafeEqual(a,b);
}
function resolveReference(db,refId,sceneId,expectedType){
  if(!refId) return null;
  const ref=db.prepare('SELECT * FROM media_references WHERE id=? AND scene_id=?').get(refId,sceneId);
  if(!ref) throw new Error(`referência ${refId} não pertence à cena ${sceneId}`);
  if(ref.rights_confirmed!==1) throw new Error(`referência ${refId}: direitos ainda não foram confirmados`);
  if(expectedType==='image'&&!ref.mime.startsWith('image/')) throw new Error(`referência ${refId} precisa ser imagem`);
  if(expectedType==='video'&&!ref.mime.startsWith('video/')) throw new Error(`referência ${refId} precisa ser vídeo`);
  if(expectedType==='audio'&&!ref.mime.startsWith('audio/')) throw new Error(`referência ${refId} precisa ser áudio`);
  const url=ref.source_url||signedMediaUrl(ref.id);
  return {id:ref.id,url,ref};
}
export function handle(req,res){
  return (async()=>{
    const url=new URL(req.url,'http://local');
    const token=process.env.STUDIO_TOKEN;
    const forwarded=process.env.STUDIO_TRUST_PROXY==='1'?String(req.headers['x-forwarded-for']||'').split(',')[0].trim():'';
    const remoteAddr=forwarded||req.socket.remoteAddress;
    const remote=!(remoteAddr==='127.0.0.1'||remoteAddr==='::1'||remoteAddr==='::ffff:127.0.0.1');
    const publicMediaRequest=req.method==='GET'&&/^\/api\/media\/[\w-]+$/.test(url.pathname);
    if(token && url.pathname.startsWith('/api/') && !publicMediaRequest && req.headers['x-studio-token']!==token)
      return send(res,401,{error:'token inválido'});
    if(remote && url.pathname.startsWith('/api/') && !token && !publicMediaRequest)
      return send(res,403,{error:'API remota bloqueada: configure STUDIO_TOKEN antes de expor o servidor.'});
    try{
      if(url.pathname==='/api/health') return send(res,200,{ok:true,service:'lysglu-anime-studio',db:dbPath===':memory:'?'memory':'sqlite'});
      if(url.pathname==='/api/state') return send(res,200,studioState(db));
      if(url.pathname==='/api/capabilities') return send(res,200,{catalog_version:'2026-12-21',models:MODEL_CAPABILITIES});
      if(url.pathname==='/api/director-plan'&&req.method==='POST'){ const b=await readJson(req); const sc=getScene(db,b.scene_id||'scene-001'); if(!sc) return send(res,404,{error:'cena não encontrada'}); return send(res,200,compileDirectorPlan(sc.data)); }
      const directorMatch=url.pathname.match(/^\/api\/director\/(report|canon|shot-graph|prompt-pack)\/([\w-]+)$/);
      if(directorMatch&&req.method==='GET'){ const sc=getScene(db,directorMatch[2]); if(!sc) return send(res,404,{error:'cena não encontrada'});
        const which=directorMatch[1]; const out=which==='report'?directorSystemReport(sc.data):which==='canon'?validateCanon(sc.data):which==='shot-graph'?validateShotGraph(sc.data):compilePromptPack(sc.data); return send(res,200,out); }
      if(url.pathname==='/api/director/sequence-plan'&&req.method==='POST'){ const b=await readJson(req); const sc=getScene(db,b.scene_id||'scene-001'); if(!sc) return send(res,404,{error:'cena não encontrada'}); if(!b.model_id) return send(res,400,{error:'model_id obrigatório'}); return send(res,200,compileSequencePlan(sc.data,b.model_id)); }
      if(url.pathname==='/api/director/route'&&req.method==='POST'){ const b=await readJson(req); const sc=getScene(db,b.scene_id||'scene-001'); if(!sc) return send(res,404,{error:'cena não encontrada'});
        const connections=Object.fromEntries(providerCenter(PROVIDERS).map(p=>[p.id,p.connection])); return send(res,200,routeScene(sc.data,{connections,required_capabilities:b.required_capabilities})); }
      if(url.pathname==='/api/providers') return send(res,200,{providers:providerCenter(PROVIDERS)});
      if(url.pathname==='/api/references/upload'&&req.method==='POST'){
        const mime=String(req.headers['content-type']||'').split(';')[0].trim().toLowerCase();
        const extByMime={'image/png':'.png','image/jpeg':'.jpg','image/webp':'.webp','video/mp4':'.mp4','audio/wav':'.wav','audio/mpeg':'.mp3'};
        if(!extByMime[mime]) return send(res,415,{error:'MIME não permitido'});
        const data=await readRaw(req); if(!data.length) return send(res,400,{error:'arquivo vazio'});
        if(!hasValidMagic(mime,data)) return send(res,415,{error:'conteúdo binário não corresponde ao MIME declarado'});
        const sha256=createHash('sha256').update(data).digest('hex');
        const mediaRoot=join(root,'storage','media'); mkdirSync(mediaRoot,{recursive:true});
        const relative=sha256+extByMime[mime], target=join(mediaRoot,relative);
        if(!existsSync(target)) writeFileSync(target,data,{flag:'wx'});
        const reference=registerReference(db,{scene_id:url.searchParams.get('scene_id')||'scene-001',asset_id:url.searchParams.get('asset_id')||'unassigned',role:url.searchParams.get('role')||'reference',mime,bytes:data.length,sha256,rights_confirmed:false,storage_path:relative});
        return send(res,201,{reference,download_url:`/api/media/${reference.id}`,rights_required:true});
      }
      const mediaMatch=url.pathname.match(/^\/api\/media\/([\w-]+)$/);
      if(mediaMatch&&req.method==='GET'){
        const ref=db.prepare('SELECT * FROM media_references WHERE id=?').get(mediaMatch[1]);
        if(!ref?.storage_path) return send(res,404,{error:'arquivo não encontrado'});
        if(remote && !verifyMediaSignature(ref.id,url.searchParams.get('expires'),url.searchParams.get('sig'))) return send(res,403,{error:'URL assinada inválida ou expirada'});
        const mediaRoot=join(root,'storage','media'); const path=normalize(join(mediaRoot,ref.storage_path));
        const relative=path.slice(mediaRoot.length).replace(/^[/\\]+/,'');
        if(!/^[a-f0-9]{64}\.(png|jpg|webp|mp4|wav|mp3)$/i.test(relative)||relative.startsWith('..')||!existsSync(path)) return send(res,404,{error:'arquivo ausente no storage local'});
        res.writeHead(200,{'content-type':ref.mime,'content-length':statSync(path).size,'cache-control':'private, max-age=300','x-content-type-options':'nosniff'});
        return res.end(readFileSync(path));
      }
      const rightsMatch=url.pathname.match(/^\/api\/references\/([\w-]+)\/rights$/);
      if(rightsMatch&&req.method==='POST'){
        const b=await readJson(req); const ownerToken=process.env.STUDIO_OWNER_TOKEN;
        if(remote && (!ownerToken || req.headers['x-studio-owner-token']!==ownerToken)) return send(res,403,{error:'Confirmação de direitos exige STUDIO_OWNER_TOKEN.'});
        return send(res,200,confirmReferenceRights(db,rightsMatch[1],b.confirmed===true,remote?'owner-session':'local-owner'));
      }
      if(url.pathname==='/api/references'&&req.method==='POST'){ const b=await readJson(req); return send(res,201,registerReference(db,{...b,rights_confirmed:false})); }
      const sceneUpdate=url.pathname.match(/^\/api\/scenes\/([\w-]+)\/update$/);
      if(sceneUpdate&&req.method==='POST'){
        const b=await readJson(req); if(remote && (!process.env.STUDIO_OWNER_TOKEN || req.headers['x-studio-owner-token']!==process.env.STUDIO_OWNER_TOKEN)) return send(res,403,{error:'Edição de cena exige STUDIO_OWNER_TOKEN.'});
        return send(res,200,updateScene(db,sceneUpdate[1],b.patch||{},b.expected_version));
      }
      const canonAction=url.pathname.match(/^\/api\/scenes\/([\w-]+)\/canon\/(unlock|lock)$/);
      if(canonAction&&req.method==='POST'){
        const b=await readJson(req); if(remote && (!process.env.STUDIO_OWNER_TOKEN || req.headers['x-studio-owner-token']!==process.env.STUDIO_OWNER_TOKEN)) return send(res,403,{error:'Alteração de cânone exige STUDIO_OWNER_TOKEN.'});
        const fn=canonAction[2]==='unlock'?unlockCanon:lockCanon; return send(res,200,fn(db,canonAction[1],b.expected_version));
      }
      const exportMatch=url.pathname.match(/^\/api\/export\/([\w-]+)$/);
      if(exportMatch&&req.method==='GET') return send(res,200,exportStudio(db,exportMatch[1]));
      const submitMatch=url.pathname.match(/^\/api\/jobs\/([\w-]+)\/submit$/);
      if(submitMatch&&req.method==='POST'){
        const b=await readJson(req);
        const job=db.prepare('SELECT scene_id FROM jobs WHERE id=?').get(submitMatch[1]);
        if(!job) return send(res,404,{error:'job não encontrado'});
        const ids=b.reference_ids||{}, authorized_reference_ids=[];
        const resolve=(value,type)=>{ const item=resolveReference(db,value,job.scene_id,type); if(item) authorized_reference_ids.push(item.id); return item?.url||null; };
        const first_frame_url=resolve(ids.first_frame,'image');
        const last_frame_url=resolve(ids.last_frame,'image');
        const reference_urls=(ids.images||[]).map(id=>resolve(id,'image'));
        const video_reference_urls=(ids.videos||[]).map(id=>resolve(id,'video'));
        const audio_reference_urls=(ids.audios||[]).map(id=>resolve(id,'audio'));
        const subject_image_urls=(ids.subject_images||[]).map(id=>resolve(id,'image'));
        const motion_video_url=resolve(ids.motion_video,'video');
        const keyframes=(ids.keyframes||[]).map(item=>resolve(typeof item==='string'?item:item.id,'image'));
        const keyframe_indexes=(ids.keyframes||[]).map(item=>typeof item==='string'?undefined:item.index);
        return send(res,200,await submitJob(db,submitMatch[1],{
          ...b,first_frame_url,last_frame_url,reference_urls,video_reference_urls,audio_reference_urls,subject_image_urls,motion_video_url,keyframes,
          keyframe_indexes:keyframe_indexes.every(Number.isInteger)?keyframe_indexes:undefined,authorized_reference_ids
        }));
      }
      const pollMatch=url.pathname.match(/^\/api\/jobs\/([\w-]+)\/poll$/);
      if(pollMatch&&req.method==='POST') return send(res,200,await pollJob(db,pollMatch[1]));
      const hookMatch=url.pathname.match(/^\/api\/webhooks\/([\w-]+)$/);
      if(hookMatch&&req.method==='POST'){
        const secret=process.env.STUDIO_WEBHOOK_TOKEN;
        if(!secret||req.headers['x-studio-webhook-token']!==secret) return send(res,401,{error:'webhook não autorizado'});
        const b=await readJson(req); return send(res,200,applyWebhook(db,hookMatch[1],b)); }
      const sceneMatch=url.pathname.match(/^\/api\/scenes\/([\w-]+)$/);
      if(sceneMatch&&req.method==='GET'){ const s=getScene(db,sceneMatch[1]); return s?send(res,200,s):send(res,404,{error:'cena não encontrada'}); }
      if(url.pathname==='/api/qa'&&req.method==='POST'){ const b=await readJson(req); return send(res,200,runQa(db,b.scene_id||'scene-001')); }
      if(url.pathname==='/api/approval'&&req.method==='POST'){ const b=await readJson(req);
        const ownerToken=process.env.STUDIO_OWNER_TOKEN;
        if(remote && (!ownerToken || req.headers['x-studio-owner-token']!==ownerToken)) return send(res,403,{error:'Aprovação humana remota exige STUDIO_OWNER_TOKEN.'});
        return send(res,200,decideApproval(db,b.scene_id||'scene-001',b.decision,remote?'owner-session':'Samuel-local-owner',b.scope||'')); }
      if(url.pathname==='/api/brief'&&req.method==='POST'){ const b=await readJson(req);
        const s=getScene(db,b.scene_id||'scene-001'); if(!s) return send(res,404,{error:'cena não encontrada'});
        return send(res,200,compileBrief(s.data,b.provider_id||'local-dry-run',{model:b.model})); }
      if(url.pathname==='/api/jobs'&&req.method==='POST'){ const b=await readJson(req);
        const job=enqueueJob(db,b.scene_id||'scene-001',b.provider_id||'local-dry-run',{segment_index:b.segment_index||0,idempotency_key:b.idempotency_key,model:b.model});
        const processed=processQueue(db);
        return send(res,201,{job:{id:job.id,status:job.status},processed}); }
      const jobMatch=url.pathname.match(/^\/api\/jobs\/([\w-]+)$/);
      if(jobMatch&&req.method==='GET'){ const j=db.prepare('SELECT * FROM jobs WHERE id=?').get(jobMatch[1]);
        return j?send(res,200,{...j,brief:JSON.parse(j.brief_json),result:j.result_json?JSON.parse(j.result_json):null}):send(res,404,{error:'job não encontrado'}); }
      if(url.pathname.startsWith('/api/')) return send(res,404,{error:'rota não encontrada'});
      // estático (dist) com fallback SPA
      const dist=join(root,'dist');
      let file=normalize(join(dist,url.pathname==='/'?'index.html':url.pathname));
      if(!file.startsWith(dist)||!existsSync(file)||statSync(file).isDirectory()) file=join(dist,'index.html');
      if(!existsSync(file)) return send(res,503,{error:'front não buildado: rode npm run build'});
      return send(res,200,readFileSync(file),MIME[extname(file)]||'application/octet-stream');
    }catch(e){ audit(db,'api','error',url.pathname,e.message); return send(res,400,{error:String(e.message||e)}); }
  })();
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
  const port=Number(process.env.PORT||4173);
  const host=process.env.STUDIO_HOST||'127.0.0.1';
  if(!['127.0.0.1','::1','localhost'].includes(host) && !process.env.STUDIO_TOKEN) throw new Error('Exposição em rede exige STUDIO_TOKEN.');
  if(process.env.STUDIO_ALLOW_EXTERNAL==='1' && !process.env.STUDIO_TOKEN) throw new Error('Submissão paga exige STUDIO_TOKEN mesmo em rede local.');
  createServer(handle).listen(port,host,()=>console.log(`LYSGLU Anime Studio em http://${host}:${port}/ (db: ${dbPath})`));
}