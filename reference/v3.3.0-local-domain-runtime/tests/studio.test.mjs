import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import scene from '../src/data/scene-001.json' with { type:'json' };
import { openDb, seedProject, validateScene, compileBrief, enqueueJob, processQueue, runQa, decideApproval, PROVIDERS, containsForbidden, providerCenter, buildProviderRequest, segmentPlan, registerReference, confirmReferenceRights, submitJob, pollJob, applyWebhook, exportStudio, compileDirectorPlan } from '../server/studio-core.mjs';
import { validateCanon, validateShotGraph, compileShotGraph, compilePromptPack, routeScene, compileSequencePlan, MODEL_CAPABILITIES } from '../server/director-engine.mjs';
import { mapExternalStatus, authHeadersFor } from '../server/providers.mjs';

function fresh(){ const db=openDb(':memory:'); seedProject(db,scene); return db; }

test('cena real válida, timeline contínua e sem campos financeiros',()=>{
  assert.deepEqual(validateScene(scene),{ok:true,errors:[]});
  assert.equal(containsForbidden(scene),false);
});

test('bíblia/cânone: todos os ativos @ travados com invariantes e fingerprint',()=>{
  const result=validateCanon(scene);
  assert.equal(result.ok,true); assert.equal(result.manifest.status,'locked');
  assert.ok(result.manifest.assets.some(a=>a.mention==='@char-samuel'));
  assert.equal(result.manifest.assets.length,5);
  assert.equal(result.manifest.invariants.length>=5,true);
});

test('Shot Graph: frames a 24fps, keyframes e handoffs tipados contínuos',()=>{
  const {ok,errors,graph}=validateShotGraph(scene);
  assert.equal(ok,true,errors.join('; ')); assert.equal(graph.total_frames,1080);
  assert.equal(graph.shots.length,5); assert.equal(graph.edges.length,4);
  assert.deepEqual(graph.shots[1].continuity.entry,graph.shots[0].continuity.exit);
});

test('Prompt Pack: prompts separados por plano e fingerprint comum de cânone',()=>{
  const pack=compilePromptPack(scene);
  assert.equal(pack.shots.length,5);
  assert.ok(pack.shots[0].prompt.includes('CANON LOCK'));
  assert.ok(pack.shots[4].prompt.includes('EXIT FRAME'));
});

test('Model Router escolhe Kling 4.5 para o take de 45s com áudio e first/last frame',()=>{
  const result=routeScene(scene);
  assert.equal(result.best_fit?.model_id,'runway-kling-4-5');
  assert.equal(result.best_fit?.compatible,true);
  assert.ok(result.candidates.find(m=>m.model_id==='runway-seedance-2-6').duration_supported===false);
  assert.ok(MODEL_CAPABILITIES.length>=7);
});

test('brief compila para todos adapters sem fingir conexão; Runway usa Kling 4.5 45s',()=>{
  for(const p of PROVIDERS){ const b=compileBrief(scene,p.id,{env:{}}); assert.equal(b.provider,p.id); assert.ok(b.fingerprint); }
  const runway=compileBrief(scene,'runway',{env:{}});
  assert.equal(runway.model_id,'kling_4_5'); assert.equal(runway.segments.length,1);
  assert.equal(runway.provider_request.body.model,'kling_4_5'); assert.equal(runway.provider_request.body.duration,45);
  assert.equal(runway.submittable,false);
  const ark=compileBrief(scene,'seedance',{env:{ARK_VIDEO_MODEL:'seedance-2.6-account-model'}});
  assert.equal(ark.provider_request.body.model,'seedance-2.6-account-model');
  assert.equal(ark.provider_request.body.duration,30);
  const veo=compileBrief(scene,'veo',{env:{GOOGLE_CLOUD_PROJECT:'project',GOOGLE_CLOUD_LOCATION:'us-central1',GOOGLE_ACCESS_TOKEN:'not-used-in-brief',GOOGLE_CLOUD_OUTPUT_URI:'gs://studio-test/output/'}});
  assert.match(veo.provider_request.url,/veo-3.1-generate-001:predictLongRunning/);
  const luma=compileBrief(scene,'luma',{env:{}});
  assert.match(luma.provider_request.url,/agents\.lumalabs\.ai\/v1\/generations/);
});

test('fila local produz storyboard; job externo nunca entra no worker de storyboard',()=>{
  const db=fresh(); decideApproval(db,'scene-001','approved','Samuel','teste');
  const ext=enqueueJob(db,'scene-001','runway');
  assert.equal(ext.status,'blocked_not_connected'); assert.deepEqual(processQueue(db),[]);
  const local=enqueueJob(db,'scene-001','local-dry-run');
  const done=processQueue(db); assert.equal(done.length,1); assert.equal(done[0].id,local.id);
  const row=db.prepare('SELECT status,result_json FROM jobs WHERE id=?').get(local.id);
  assert.equal(row.status,'candidate_ready'); assert.ok(JSON.parse(row.result_json).prompt_pack);
  assert.match(JSON.parse(row.result_json).note,/Não é vídeo/);
});

test('gate: sem aprovação job é recusado; conectado só cria ready_to_submit',()=>{
  const db=fresh();
  db.prepare("UPDATE scenes SET approval_status='pending' WHERE id='scene-001'").run();
  assert.throws(()=>enqueueJob(db,'scene-001','local-dry-run'),/sem aprovação/);
  decideApproval(db,'scene-001','approved','Samuel','teste');
  const env={RUNWAYML_API_SECRET:'mock-secret',STUDIO_ALLOW_EXTERNAL:'1'};
  const ext=enqueueJob(db,'scene-001','runway',{env});
  assert.equal(ext.status,'ready_to_submit');
  assert.deepEqual(processQueue(db),[]);
});

test('ponta a ponta HTTP: health, catálogo, shot graph e job local',async()=>{
  process.env.STUDIO_DB=':memory:';
  const {handle}=await import('../server/index.mjs');
  const {createServer}=await import('node:http');
  const srv=createServer(handle); await new Promise(r=>srv.listen(0,'127.0.0.1',r));
  const base=`http://127.0.0.1:${srv.address().port}`;
  try{
    assert.equal((await (await fetch(base+'/api/health')).json()).ok,true);
    const st=await (await fetch(base+'/api/state')).json(); assert.equal(st.scenes[0].id,'scene-001'); assert.equal(st.providers.length,7);
    const report=await (await fetch(base+'/api/director/report/scene-001')).json(); assert.equal(report.canon.ok,true); assert.equal(report.shot_graph.ok,true);
    const plan=await (await fetch(base+'/api/director/sequence-plan',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({scene_id:'scene-001',model_id:'runway-kling-4-5'})})).json(); assert.equal(plan.compatible,true); assert.equal(plan.segments.length,1);
    const cap=await (await fetch(base+'/api/capabilities')).json(); assert.ok(cap.models.length>=7);
    const job=await (await fetch(base+'/api/jobs',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({provider_id:'local-dry-run'})})).json();
    assert.equal(job.processed[0].status,'candidate_ready');
  }finally{srv.close();}
});

test('MCP stdio: initialize, tools/list, route_scene e compile_prompt_pack',async()=>{
  const proc=spawn('node',['mcp/server.mjs'],{cwd:new URL('..',import.meta.url).pathname,env:{...process.env,STUDIO_DB:':memory:'}});
  const out=[]; proc.stdout.on('data',d=>out.push(d.toString()));
  const send=o=>proc.stdin.write(JSON.stringify(o)+'\n');
  send({jsonrpc:'2.0',id:1,method:'initialize',params:{}});
  send({jsonrpc:'2.0',id:2,method:'tools/list'});
  send({jsonrpc:'2.0',id:3,method:'tools/call',params:{name:'route_scene',arguments:{}}});
  send({jsonrpc:'2.0',id:4,method:'tools/call',params:{name:'compile_prompt_pack',arguments:{}}});
  send({jsonrpc:'2.0',id:5,method:'tools/call',params:{name:'compile_sequence_plan',arguments:{model_id:'runway-kling-4-5'}}});
  await new Promise(r=>setTimeout(r,700)); proc.kill();
  const lines=out.join('').trim().split('\n').map(l=>JSON.parse(l));
  assert.equal(lines[0].result.serverInfo.name,'lysglu-anime-studio');
  assert.equal(lines[1].result.tools.length,14);
  assert.ok(lines[1].result.tools.some(tool=>tool.name==='compile_sequence_plan'));
  assert.match(lines[2].result.content[0].text,/LYSGLU MODEL ROUTER/);
  assert.match(lines[3].result.content[0].text,/LYSGLU PROMPT COMPILER/);
  assert.match(lines[4].result.content[0].text,/LYSGLU SEQUENCE PLANNER/);
});

test('Provider Center não vaza segredo e distingue not_connected/policy_blocked/ready',()=>{
  const none=providerCenter(PROVIDERS,{}); assert.equal(none.find(p=>p.id==='runway').connection,'not_connected');
  assert.equal(none.find(p=>p.id==='local-dry-run').connection,'connected_local');
  const keyOnly=providerCenter(PROVIDERS,{RUNWAYML_API_SECRET:'mock-secret'});
  assert.equal(keyOnly.find(p=>p.id==='runway').connection,'key_present_policy_blocked');
  assert.equal(JSON.stringify(keyOnly).includes('mock-secret'),false);
  const ready=providerCenter(PROVIDERS,{RUNWAYML_API_SECRET:'mock-secret',STUDIO_ALLOW_EXTERNAL:'1'});
  assert.equal(ready.find(p=>p.id==='runway').connection,'ready_to_submit');
});

test('adapters: ratio Kling 4.5 em pixels, first/last frame e nenhum segredo no corpo',()=>{
  const p=PROVIDERS.find(p=>p.id==='runway');
  const brief=compileBrief(scene,'runway',{env:{}});
  const req=buildProviderRequest(scene,p,brief,{model:'kling_4_5',first_frame_url:'https://assets.example/start.png',last_frame_url:'https://assets.example/end.png'});
  assert.equal(req.body.model,'kling_4_5'); assert.deepEqual(req.body.promptImage,[{uri:'https://assets.example/start.png',position:'first'},{uri:'https://assets.example/end.png',position:'last'}]);
  assert.equal(req.body.ratio,'auto_480p'); assert.equal(JSON.stringify(req).includes('mock-secret'),false);
  const luma=buildProviderRequest(scene,PROVIDERS.find(p=>p.id==='luma'),compileBrief(scene,'luma',{env:{}}),{keyframes:['https://a.example/1.png','https://a.example/2.png'],keyframe_indexes:[0,120]});
  assert.deepEqual(luma.body.video.keyframe_indexes,[0,120]);
});

test('referência valida metadados/direitos; export inclui canon, grafo e histórico',()=>{
  const db=fresh();
  const ref=registerReference(db,{asset_id:'char-samuel',mime:'image/png',bytes:1234,sha256:'a'.repeat(64),rights_confirmed:true});
  assert.ok(ref.id); assert.throws(()=>registerReference(db,{asset_id:'x',mime:'text/html',bytes:1,sha256:'a'.repeat(64)}),/mime/);
  const exp=exportStudio(db,'scene-001'); assert.equal(exp.references.length,1); assert.equal(exp.providers.length,7);
  assert.equal(exp.director.canon.ok,true); assert.equal(exp.shot_graph.shots.length,5);
});

test('submit/poll/webhook mock: external idempotente e candidato nunca aprovado sozinho',async()=>{
  const db=fresh(); const relaxed=structuredClone(scene); relaxed.production.requires_first_last_frame=false; db.prepare('UPDATE scenes SET data_json=? WHERE id=?').run(JSON.stringify(relaxed),'scene-001'); decideApproval(db,'scene-001','approved','Samuel','mock');
  const env={RUNWAYML_API_SECRET:'test-only',STUDIO_ALLOW_EXTERNAL:'1'};
  const job=enqueueJob(db,'scene-001','runway',{env}); assert.equal(job.status,'ready_to_submit');
  const dup=enqueueJob(db,'scene-001','runway',{env}); assert.equal(dup.duplicate,true); assert.equal(dup.id,job.id);
  const fakeFetch=async(url,init={})=>init.method==='POST'
    ? {ok:true,json:async()=>({id:'task-123',status:'PENDING'})}
    : {ok:true,json:async()=>({id:'task-123',status:'SUCCEEDED',output:['https://example.com/out.mp4']})};
  const sub=await submitJob(db,job.id,{fetchFn:fakeFetch,env}); assert.equal(sub.external_id,'task-123');
  const polled=await pollJob(db,job.id,{fetchFn:fakeFetch,env}); assert.equal(polled.status,'candidate_ready');
  const hook=applyWebhook(db,'runway',{id:'task-123',status:'FAILED'}); assert.equal(hook.duplicate,true); assert.equal(hook.status,'candidate_ready');
  assert.equal(db.prepare('SELECT approval_status FROM scenes WHERE id=?').get('scene-001').approval_status,'approved');
});

test('network timeout vira submission_unknown e impede retry cego',async()=>{
  const db=fresh(); const relaxed=structuredClone(scene); relaxed.production.requires_first_last_frame=false; db.prepare('UPDATE scenes SET data_json=? WHERE id=?').run(JSON.stringify(relaxed),'scene-001'); decideApproval(db,'scene-001','approved','Samuel','timeout mock');
  const env={RUNWAYML_API_SECRET:'test-only',STUDIO_ALLOW_EXTERNAL:'1'};
  const job=enqueueJob(db,'scene-001','runway',{env});
  await assert.rejects(()=>submitJob(db,job.id,{env,fetchFn:async()=>{throw new Error('socket closed after POST');}}),/resultado do envio é desconhecido/);
  assert.equal(db.prepare('SELECT status FROM jobs WHERE id=?').get(job.id).status,'submission_unknown');
  await assert.rejects(()=>submitJob(db,job.id,{env,fetchFn:async()=>{throw new Error('must not call');}}),/submission_unknown/);
});

test('status de provedor desconhecido não é mascarado como running',()=>{
  assert.equal(mapExternalStatus('runway',{status:'new_state_2027'}),'status_unknown');
});


test('Kling Open Platform direto: auth Bearer e Kling 4.5 Preview geram contrato oficial',()=>{
  const profile=PROVIDERS.find(p=>p.id==='kling');
  const brief=compileBrief(scene,'kling',{env:{KLING_API_KEY:'mock-kling'}});
  assert.equal(brief.model_id,'kling-4.5-preview');
  assert.equal(brief.segments.length,1);
  const req=buildProviderRequest(scene,profile,brief,{model:'kling-4.5-preview',first_frame_url:'https://media.example/first.jpg',last_frame_url:'https://media.example/last.jpg',resolution:'480p'});
  assert.match(req.url,/api-singapore\.klingai\.com\/image-to-video\/kling-4\.5-preview/);
  assert.equal(req.body.settings.duration,45);
  assert.equal(req.body.settings.resolution,'480p');
  assert.deepEqual(req.body.contents.map(c=>c.type),['prompt','first_frame','last_frame']);
  assert.equal(req.poll.method,'GET');
  assert.equal(req.body.prompt,undefined);
  assert.equal(mapExternalStatus('kling',{data:{status:'succeeded'}}),'candidate_ready');
  assert.equal(authHeadersFor('kling',{KLING_API_KEY:'secret'}).Authorization,'Bearer secret');
});

test('Kling 3.0 Omni divide uma cena longa em segmentos sem submeter trecho fora do limite',()=>{
  const p=PROVIDERS.find(p=>p.id==='kling');
  const brief=compileBrief(scene,'kling',{model:'kling-v3-omni',env:{}});
  assert.equal(brief.segments.length,3);
  assert.deepEqual(brief.segments.map(s=>s.duration_seconds),[15,15,15]);
  const req=buildProviderRequest(scene,p,brief,{model:'kling-v3-omni',segment_index:0});
  assert.match(req.url,/omni-video\/kling-3\.0-omni/);
  assert.equal(req.body.settings.multi_shot,true);
  assert.equal(req.body.settings.duration,15);
  assert.match(req.body.contents[0].text,/shot 1, /);
  assert.match(req.body.contents[0].text,/shot 2, /);
  assert.equal(req.body.contents[0].type,'prompt');
});

test('Seedance valida modos mutuamente exclusivos e as regras de edit',()=>{
  const p=PROVIDERS.find(p=>p.id==='seedance');
  const brief=compileBrief(scene,'seedance',{env:{ARK_VIDEO_MODEL:'dreamina-seedance-2-6'}});
  assert.throws(()=>buildProviderRequest(scene,p,brief,{first_frame_url:'https://a.example/f.jpg',reference_urls:['https://a.example/r.jpg'],model:'dreamina-seedance-2-6'}),/mutuamente exclusivos/);
  const edited=buildProviderRequest(scene,p,brief,{mode:'video_edit',video_reference_urls:['https://a.example/source.mp4'],model:'dreamina-seedance-2-6'});
  assert.equal(edited.body.duration,-1);
  assert.equal(edited.body.ratio,'adaptive');
  assert.equal(edited.body.omni_reference_task_type,'edit');
});

test('Luma keyframes em grid correto, exclusividade com start/end e limite de índice',()=>{
  const p=PROVIDERS.find(p=>p.id==='luma');
  const brief=compileBrief(scene,'luma',{env:{}});
  assert.throws(()=>buildProviderRequest(scene,p,brief,{keyframes:['https://a.example/1.png'],keyframe_indexes:[0],first_frame_url:'https://a.example/start.png'}),/mutuamente exclusivo/);
  assert.throws(()=>buildProviderRequest(scene,p,brief,{keyframes:['https://a.example/1.png'],keyframe_indexes:[241]}),/índices precisam ser únicos/);
});


test('Veo 3.1 monta request Vertex AI com image, lastFrame, referenceImages e storageUri nos campos oficiais',()=>{
  const p=PROVIDERS.find(p=>p.id==='veo');
  const brief=compileBrief(scene,'veo',{env:{GOOGLE_CLOUD_PROJECT:'project',GOOGLE_CLOUD_LOCATION:'us-central1',GOOGLE_ACCESS_TOKEN:'mock',GOOGLE_CLOUD_OUTPUT_URI:'gs://studio-test/output/'}});
  const req=buildProviderRequest(scene,p,brief,{
    segment_index:0,model:'veo-3.1-generate-001',
    reference_urls:['gs://studio-test/char-samuel.png'],
    project:'project',location:'us-central1',output_gcs_uri:'gs://studio-test/output/'
  });
  assert.equal(req.body.instances[0].referenceImages.length,1);
  assert.equal(req.body.instances[0].referenceImages[0].image.mimeType,'image/png');
  assert.equal(req.body.parameters.storageUri,'gs://studio-test/output/');
  assert.equal('referenceImages' in req.body.parameters,false);
  assert.equal('outputGcsUri' in req.body.parameters,false);
  const frameReq=buildProviderRequest(scene,p,brief,{
    first_frame_url:'gs://studio-test/first.png',last_frame_url:'gs://studio-test/last.jpg',
    project:'project',location:'us-central1',output_gcs_uri:'gs://studio-test/output/'
  });
  assert.equal(frameReq.body.instances[0].image.mimeType,'image/png');
  assert.equal(frameReq.body.instances[0].lastFrame.mimeType,'image/jpeg');
  assert.equal(frameReq.body.parameters.durationSeconds,8);
  assert.throws(()=>buildProviderRequest({...scene,production:{...scene.production,aspect_ratio:'1:1'}},p,brief,{
    project:'project',location:'us-central1',output_gcs_uri:'gs://studio-test/output/'
  }),/somente 16:9 ou 9:16/);
});

test('Luma aceita end_frame isolado em 5s, mas não altera duração 10s silenciosamente',()=>{
  const p=PROVIDERS.find(p=>p.id==='luma');
  const brief=compileBrief(scene,'luma',{env:{}});
  const lastOnly=buildProviderRequest(scene,p,brief,{segment_index:4,last_frame_url:'https://media.example/end.jpg'});
  assert.equal(lastOnly.body.video.duration,'5s');
  assert.equal(lastOnly.body.video.end_frame.url,'https://media.example/end.jpg');
  assert.throws(()=>buildProviderRequest(scene,p,brief,{segment_index:0,first_frame_url:'https://media.example/start.jpg'}),/não são compatíveis com duration 10s/);
  assert.throws(()=>buildProviderRequest({...scene,runtime_seconds:7},p,brief),/só aceita takes de 5s ou 10s/);
});

test('Veo recusa durações fora do conjunto permitido em vez de estender take',()=>{
  const p=PROVIDERS.find(p=>p.id==='veo');
  const brief=compileBrief(scene,'veo',{env:{GOOGLE_CLOUD_PROJECT:'project',GOOGLE_CLOUD_LOCATION:'us-central1',GOOGLE_ACCESS_TOKEN:'mock',GOOGLE_CLOUD_OUTPUT_URI:'gs://studio-test/output/'}});
  const shorter={...scene,runtime_seconds:5};
  assert.throws(()=>buildProviderRequest(shorter,p,brief,{project:'project',location:'us-central1',output_gcs_uri:'gs://studio-test/output/'}),/duração exata de 4, 6 ou 8/);
});

test('Higgsfield reutiliza status_url retornada pela geração para polling',async()=>{
  const db=fresh();
  const relaxed=structuredClone(scene); relaxed.production.requires_first_last_frame=false;
  db.prepare('UPDATE scenes SET data_json=? WHERE id=?').run(JSON.stringify(relaxed),'scene-001');
  decideApproval(db,'scene-001','approved','Samuel','Higgsfield polling test');
  const env={HIGGSFIELD_KEY_ID:'key-id',HIGGSFIELD_KEY_SECRET:'key-secret',STUDIO_ALLOW_EXTERNAL:'1'};
  const image=registerReference(db,{scene_id:'scene-001',asset_id:'char-samuel',role:'subject',mime:'image/jpeg',bytes:1024,sha256:'a'.repeat(64),source_url:'https://media.example/subject.jpg'});
  const video=registerReference(db,{scene_id:'scene-001',asset_id:'prop-crimson-rose',role:'motion',mime:'video/mp4',bytes:2048,sha256:'b'.repeat(64),source_url:'https://media.example/motion.mp4'});
  confirmReferenceRights(db,image.id,true,'owner'); confirmReferenceRights(db,video.id,true,'owner');
  const job=enqueueJob(db,'scene-001','higgsfield',{env});
  const expected='https://api.higgsfield.ai/requests/request-abc/status';
  const called=[];
  const sub=await submitJob(db,job.id,{env,subject_image_urls:[image.source_url],motion_video_url:video.source_url,
    authorized_reference_ids:[image.id,video.id],
    fetchFn:async(url,init)=>{called.push({url:String(url),method:init.method});return{ok:true,json:async()=>({request_id:'request-abc',status:'queued',status_url:expected})};}
  });
  assert.equal(sub.external_id,'request-abc');
  const polled=await pollJob(db,job.id,{env,fetchFn:async(url,init)=>{called.push({url:String(url),method:init.method});return{ok:true,json:async()=>({status:'completed',video:{url:'https://media.example/out.mp4'}})};}});
  assert.equal(polled.status,'candidate_ready');
  assert.equal(called[1].url,expected);
});

test('submit bloqueia cena multi-segmento para impedir cobrar apenas o primeiro pedaço',async()=>{
  const db=fresh();
  const relaxed=structuredClone(scene); relaxed.production.requires_first_last_frame=false;
  db.prepare('UPDATE scenes SET data_json=? WHERE id=?').run(JSON.stringify(relaxed),'scene-001');
  decideApproval(db,'scene-001','approved','Samuel','sequence safety');
  const env={ARK_API_KEY:'mock',ARK_VIDEO_MODEL:'account-seedance-2-6',STUDIO_ALLOW_EXTERNAL:'1'};
  const job=enqueueJob(db,'scene-001','seedance',{env});
  assert.ok(job.brief.segments.length>1);
  let called=false;
  await assert.rejects(()=>submitJob(db,job.id,{env,fetchFn:async()=>{called=true;return{ok:true,json:async()=>({id:'should-not-exist'})};}}),/executor de sequência/);
  assert.equal(called,false);
});

test('API: upload valida assinatura binária, direitos e URL assinada para o provedor',async()=>{
  const {handle}=await import('../server/index.mjs');
  const {createServer}=await import('node:http');
  const keys=['STUDIO_PUBLIC_URL','STUDIO_MEDIA_SIGNING_SECRET','STUDIO_TRUST_PROXY','STUDIO_ALLOW_EXTERNAL','RUNWAYML_API_SECRET','STUDIO_TOKEN'];
  const previous=Object.fromEntries(keys.map(k=>[k,process.env[k]]));
  const originalFetch=globalThis.fetch;
  process.env.STUDIO_PUBLIC_URL='https://studio.example.test';
  process.env.STUDIO_MEDIA_SIGNING_SECRET='test-signing-secret-at-least-32-bytes';
  process.env.STUDIO_TRUST_PROXY='1';
  process.env.STUDIO_ALLOW_EXTERNAL='1';
  process.env.RUNWAYML_API_SECRET='mock-provider-secret';
  delete process.env.STUDIO_TOKEN;
  const sent=[];
  globalThis.fetch=async(url,init={})=>{
    sent.push({url:String(url),body:JSON.parse(init.body||'{}'),headers:init.headers});
    return {ok:true,status:200,json:async()=>({id:'task-signed-refs',status:'PENDING'})};
  };
  const srv=createServer(handle); await new Promise(r=>srv.listen(0,'127.0.0.1',r));
  const base=`http://127.0.0.1:${srv.address().port}`;
  const png=Buffer.from([137,80,78,71,13,10,26,10,0,0,0,0]);
  try{
    const bad=await originalFetch(base+'/api/references/upload?scene_id=scene-001&asset_id=char-samuel',{method:'POST',headers:{'content-type':'image/png'},body:Buffer.from('not png')});
    assert.equal(bad.status,415);
    const upload=async()=>{
      const r=await originalFetch(base+'/api/references/upload?scene_id=scene-001&asset_id=char-samuel&role=keyframe',{method:'POST',headers:{'content-type':'image/png'},body:png});
      assert.equal(r.status,201); return (await r.json()).reference;
    };
    const first=await upload(),last=await upload();
    for(const ref of [first,last]){
      const r=await originalFetch(`${base}/api/references/${ref.id}/rights`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({confirmed:true})});
      assert.equal(r.status,200);
    }
    const unauthorized=await originalFetch(`${base}/api/media/${first.id}`,{headers:{'x-forwarded-for':'203.0.113.10'}});
    assert.equal(unauthorized.status,403);
    const approval=await originalFetch(base+'/api/approval',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({decision:'approved',scope:'signed media integration test'})});
    assert.equal(approval.status,200);
    const jobRes=await originalFetch(base+'/api/jobs',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({provider_id:'runway'})});
    const job=await jobRes.json(); assert.equal(job.job.status,'ready_to_submit');
    const submit=await originalFetch(`${base}/api/jobs/${job.job.id}/submit`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({reference_ids:{first_frame:first.id,last_frame:last.id}})});
    assert.equal(submit.status,200); const out=await submit.json(); assert.equal(out.external_id,'task-signed-refs');
    assert.equal(sent.length,1);
    const promptImage=sent[0].body.promptImage;
    assert.equal(promptImage.length,2);
    for(const image of promptImage){
      assert.match(image.uri,/^https:\/\/studio\.example\.test\/api\/media\/ref-/);
      assert.match(image.uri,/sig=/);
    }
    const mediaUrl=new URL(promptImage[0].uri);
    const publicFetch=await originalFetch(base+mediaUrl.pathname+mediaUrl.search,{headers:{'x-forwarded-for':'203.0.113.10'}});
    assert.equal(publicFetch.status,200);
    assert.equal((await publicFetch.arrayBuffer()).byteLength,png.length);
  }finally{
    srv.close(); globalThis.fetch=originalFetch;
    for(const k of keys){ if(previous[k]===undefined) delete process.env[k]; else process.env[k]=previous[k]; }
  }
});


test('Kling 3.0 Omni usa endpoint oficial, contents tipado e soma exata dos shots',()=>{
  const request=buildProviderRequest(scene,{id:'kling',max_seconds:15},{prompt:'brief de diretor'},{model:'kling-v3-omni',segment_index:0});
  assert.match(request.url,/\/omni-video\/kling-3\.0-omni$/);
  assert.equal(request.body.contents[0].type,'prompt');
  assert.match(request.body.contents[0].text,/shot 1, 10,/);
  assert.match(request.body.contents[0].text,/shot 2, 5,/);
  assert.equal(request.body.settings.duration,15);
  assert.equal(request.body.settings.multi_shot,true);
  assert.equal(request.body.settings.audio,'native');
});

test('Kling 3.0 Omni liga referências de quadro e imagens com IDs tipados',()=>{
  const request=buildProviderRequest(scene,{id:'kling',max_seconds:15},{prompt:'brief de diretor'},{
    model:'kling-v3-omni',segment_index:0,
    first_frame_url:'https://media.example.test/first.png',
    last_frame_url:'https://media.example.test/last.png',
    reference_urls:['https://media.example.test/samuel.png','https://media.example.test/garden.png']
  });
  const types=request.body.contents.map(x=>x.type);
  assert.deepEqual(types,['prompt','first_frame','refer_image','refer_image','last_frame']);
  assert.equal(request.body.contents[2].id,'image_1');
  assert.equal(request.body.contents[3].id,'image_2');
});

test('Kling 3.0 Omni recusa feature video com áudio nativo e protege soma de duração',()=>{
  assert.throws(()=>buildProviderRequest(scene,{id:'kling',max_seconds:15},{prompt:'brief'},{
    model:'kling-v3-omni',segment_index:0,video_reference_urls:['https://media.example.test/motion.mp4']
  }),/feature_video com multi-shot exige áudio off/);
  const silentScene=structuredClone(scene);
  silentScene.production.native_audio=false;
  const request=buildProviderRequest(silentScene,{id:'kling',max_seconds:15},{prompt:'brief'},{
    model:'kling-v3-omni',segment_index:0,video_reference_urls:['https://media.example.test/motion.mp4']
  });
  assert.equal(request.body.settings.audio,'off');
  assert.ok(request.body.contents.some(x=>x.type==='feature_video'));
});


test('Sequence Planner: preserva os cinco beats em segmentos Kling Omni com handoffs aprováveis',()=>{
  const plan=compileSequencePlan(scene,'kling-3-0-omni');
  assert.equal(plan.compatible,true,JSON.stringify(plan.blocked));
  assert.equal(plan.segmentation_policy,'narrative_beat_boundaries_only');
  assert.equal(plan.segments.length,5);
  assert.deepEqual(plan.segments.map(s=>s.duration_seconds),[10,8,10,10,7]);
  assert.equal(plan.segments[0].depends_on,null);
  assert.equal(plan.segments[1].depends_on,plan.segments[0].id);
  assert.equal(plan.segments[1].handoff_input.type,'approved_previous_segment_last_frame');
  assert.equal(plan.segments[4].output_contract.required_last_frame,true);
  assert.equal(plan.execution_policy.sequence_runner_available,false);
});

test('Sequence Planner: Kling 4.5 preserva o one-take de 45 segundos sem cortes',()=>{
  const plan=compileSequencePlan(scene,'runway-kling-4-5');
  assert.equal(plan.compatible,true,JSON.stringify(plan.blocked));
  assert.equal(plan.segments.length,1);
  assert.equal(plan.segments[0].duration_seconds,45);
  assert.equal(plan.auto_cut_inside_shot,false);
});

test('Sequence Planner: bloqueia Veo quando o beat não cabe em 4/6/8 segundos',()=>{
  const plan=compileSequencePlan(scene,'google-veo-3-1');
  assert.equal(plan.compatible,false);
  assert.ok(plan.blocked.some(item=>item.reason.includes('não será cortado automaticamente')));
});

test('Sequence Planner: bloqueia Luma quando os beats não respeitam duração exata de 5/10 segundos',()=>{
  const plan=compileSequencePlan(scene,'luma-ray-3-2');
  assert.equal(plan.compatible,false);
  assert.ok(plan.blocked.some(item=>item.reason.includes('conjunto permitido')));
});

test('Sequence Planner: agrupa beats contíguos respeitando limite de 30 segundos do Seedance',()=>{
  const plan=compileSequencePlan(scene,'runway-seedance-2-6');
  assert.equal(plan.compatible,true,JSON.stringify(plan.blocked));
  assert.deepEqual(plan.segments.map(s=>s.duration_seconds),[28,17]);
  assert.equal(plan.segments[1].depends_on,plan.segments[0].id);
});