#!/usr/bin/env node
// MCP (JSON-RPC 2.0 sobre stdio) do LYSGLU Anime Studio.
// Ferramentas reais sobre o mesmo núcleo/banco da API. Nenhuma gera gasto:
// enqueue exige aprovação e provedor externo não conectado fica bloqueado.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDb, seedProject, studioState, getScene, runQa, compileBrief, enqueueJob, processQueue, providerCenter, PROVIDERS, exportStudio, compileDirectorPlan } from '../server/studio-core.mjs';
import { buildCanonManifest, validateCanon, compileShotGraph, validateShotGraph, compilePromptPack, routeScene, directorSystemReport, compileSequencePlan, MODEL_CAPABILITIES } from '../server/director-engine.mjs';

const root=fileURLToPath(new URL('..',import.meta.url));
const db=openDb(process.env.STUDIO_DB||join(root,'studio.db'));
seedProject(db,JSON.parse(readFileSync(join(root,'src/data/scene-001.json'),'utf8')));

const TOOLS=[
 {name:'studio_state',description:'Estado do estúdio: projetos, cenas, ativos, jobs, QA, provedores',inputSchema:{type:'object',properties:{}}},
 {name:'get_scene',description:'Cena completa com beats, câmera, som e continuidade',inputSchema:{type:'object',properties:{scene_id:{type:'string'}}}},
 {name:'compile_brief',description:'Compila brief da cena para um provedor (higgsfield/runway/seedance/veo/kling/luma/local-dry-run) sem submeter',inputSchema:{type:'object',properties:{scene_id:{type:'string'},provider_id:{type:'string'}},required:['provider_id']}},
 {name:'run_qa',description:'Roda QA estrutural da cena e grava relatório',inputSchema:{type:'object',properties:{scene_id:{type:'string'}}}},
 {name:'enqueue_job',description:'Enfileira job. Exige aprovação do Samuel; provedor externo não conectado retorna bloqueado honesto; local-dry-run gera storyboard candidato',inputSchema:{type:'object',properties:{scene_id:{type:'string'},provider_id:{type:'string'}},required:['provider_id']}},
 {name:'provider_center',description:'Estado real de conexão de cada provedor (sem segredos): not_connected/manual_oauth/key_present_policy_blocked/ready_to_submit',inputSchema:{type:'object',properties:{}}},
 {name:'export_scene',description:'Exporta cena, jobs, QA, referências e auditoria em JSON',inputSchema:{type:'object',properties:{scene_id:{type:'string'}}}},
 {name:'director_plan',description:'Plano de direção original LYSGLU: elementos @, shots, keyframes, câmera, áudio e gates QA',inputSchema:{type:'object',properties:{scene_id:{type:'string'}}}},
 {name:'validate_canon',description:'Valida a bíblia/cânone travado, IDs dos ativos, invariantes e fingerprint.',inputSchema:{type:'object',properties:{scene_id:{type:'string'}}}},
 {name:'compile_shot_graph',description:'Compila planos em grafo temporal com frames, câmeras, keyframes e contratos de continuidade.',inputSchema:{type:'object',properties:{scene_id:{type:'string'}}}},
 {name:'compile_prompt_pack',description:'Compila prompts por plano com cânone, câmera, áudio, referências e frame de saída.',inputSchema:{type:'object',properties:{scene_id:{type:'string'}}}},
 {name:'route_scene',description:'Seleciona modelos compatíveis com duração e requisitos criativos. Não submete geração.',inputSchema:{type:'object',properties:{scene_id:{type:'string'},required_capabilities:{type:'array',items:{type:'string'}}}}},
 {name:'director_report',description:'Relatório combinado de cânone, continuidade, Prompt Pack e roteamento de modelos.',inputSchema:{type:'object',properties:{scene_id:{type:'string'}}}},
 {name:'compile_sequence_plan',description:'Planeja segmentos por limites narrativos, restrições do modelo, frames de handoff e dependência. Não submete jobs.',inputSchema:{type:'object',properties:{scene_id:{type:'string'},model_id:{type:'string'}},required:['model_id']}},
];
function call(name,args={}){
  const sceneId=args.scene_id||'scene-001';
  if(name==='studio_state') return studioState(db);
  if(name==='get_scene'){ const s=getScene(db,sceneId); if(!s) throw new Error('cena não encontrada'); return s; }
  if(name==='compile_brief'){ const s=getScene(db,sceneId); if(!s) throw new Error('cena não encontrada'); return compileBrief(s.data,args.provider_id); }
  if(name==='run_qa') return runQa(db,sceneId);
  if(name==='provider_center') return {providers:providerCenter(PROVIDERS)};
  if(name==='export_scene') return exportStudio(db,sceneId);
  if(name==='director_plan'){ const sc=getScene(db,sceneId); if(!sc) throw new Error('cena não encontrada'); return compileDirectorPlan(sc.data); }
  if(name==='validate_canon'){ const sc=getScene(db,sceneId); if(!sc) throw new Error('cena não encontrada'); return validateCanon(sc.data); }
  if(name==='compile_shot_graph'){ const sc=getScene(db,sceneId); if(!sc) throw new Error('cena não encontrada'); return validateShotGraph(sc.data); }
  if(name==='compile_prompt_pack'){ const sc=getScene(db,sceneId); if(!sc) throw new Error('cena não encontrada'); return compilePromptPack(sc.data); }
  if(name==='route_scene'){ const sc=getScene(db,sceneId); if(!sc) throw new Error('cena não encontrada'); const connections=Object.fromEntries(providerCenter(PROVIDERS).map(p=>[p.id,p.connection])); return routeScene(sc.data,{connections,required_capabilities:args.required_capabilities}); }
  if(name==='director_report'){ const sc=getScene(db,sceneId); if(!sc) throw new Error('cena não encontrada'); return directorSystemReport(sc.data); }
  if(name==='compile_sequence_plan'){ const sc=getScene(db,sceneId); if(!sc) throw new Error('cena não encontrada'); return compileSequencePlan(sc.data,args.model_id); }
  if(name==='enqueue_job'){ const job=enqueueJob(db,sceneId,args.provider_id); return {job:{id:job.id,status:job.status},processed:processQueue(db)}; }
  throw new Error('ferramenta desconhecida: '+name);
}
let buf='';
process.stdin.on('data',d=>{ buf+=d; let i;
  while((i=buf.indexOf('\n'))>=0){ const line=buf.slice(0,i).trim(); buf=buf.slice(i+1); if(!line) continue;
    let msg; try{ msg=JSON.parse(line); }catch{ continue; }
    const reply=(result)=>process.stdout.write(JSON.stringify({jsonrpc:'2.0',id:msg.id??null,result})+'\n');
    const fail=(message)=>process.stdout.write(JSON.stringify({jsonrpc:'2.0',id:msg.id??null,error:{code:-32000,message}})+'\n');
    try{
      if(msg.method==='initialize') reply({protocolVersion:'2024-11-05',capabilities:{tools:{}},serverInfo:{name:'lysglu-anime-studio',version:'3.3.0'}});
      else if(msg.method==='tools/list') reply({tools:TOOLS});
      else if(msg.method==='tools/call'){ const r=call(msg.params.name,msg.params.arguments||{});
        reply({content:[{type:'text',text:JSON.stringify(r,null,2)}]}); }
      else if(msg.id!==undefined) fail('método não suportado: '+msg.method);
    }catch(e){ fail(String(e.message||e)); }
  }
});