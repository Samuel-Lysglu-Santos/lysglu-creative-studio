// LYSGLU Provider Adapters — contratos próprios, montados a partir de documentação pública.
// Nunca contém segredos. Cada adapter declara o que realmente suporta e recusa campos não mapeados.
export const PROVIDER_CONTRACTS = {
  'local-dry-run': { transport:'local', auth:'none', env:[], submit:'local', poll:'local', webhook:false, docs:null,
    note:'Gera storyboard SVG e pacote de direção local. Não gera vídeo de IA.' },
  runway: { transport:'rest', auth:'Bearer RUNWAYML_API_SECRET', env:['RUNWAYML_API_SECRET'], submit:'api', poll:'api', webhook:false,
    docs:'https://docs.dev.runwayml.com/guides/models/',
    note:'Hub principal multimodelo. Kling 4.5 (kling_4_5) é o padrão para takes longos; Seedance 2.6 e Veo também aparecem no catálogo, sujeitos ao plano e às rotas disponíveis.' },
  seedance: { transport:'rest', auth:'Bearer ARK_API_KEY', env:['ARK_API_KEY','ARK_VIDEO_MODEL'], submit:'api', poll:'api', webhook:false,
    docs:'https://docs.byteplus.com/en/docs/modelark/create-video-generation-task-api',
    note:'ModelArk direto. Exige ARK_VIDEO_MODEL explicitamente configurado na conta/região. Suporta referências tipadas e tarefas assíncronas.' },
  veo: { transport:'google-cloud-rest', auth:'Bearer GOOGLE_ACCESS_TOKEN', env:['GOOGLE_ACCESS_TOKEN','GOOGLE_CLOUD_PROJECT','GOOGLE_CLOUD_LOCATION'], submit:'api', poll:'api', webhook:false,
    docs:'https://docs.cloud.google.com/gemini/platform/models/veo/3-1-generate',
    note:'Veo 3.1 via Google Cloud Vertex AI, não via Gemini API key antiga. O access token OAuth é temporário e depende de projeto/região/cota habilitados.' },
  higgsfield: { transport:'rest', auth:'Authorization: Key KEY_ID:KEY_SECRET', env:['HIGGSFIELD_KEY_ID','HIGGSFIELD_KEY_SECRET'], submit:'api', poll:'api', webhook:true,
    docs:'https://docs.higgsfield.ai/docs',
    note:'Adapter direto Genjutsu motion transfer: 1 vídeo de movimento + 1–49 imagens de sujeitos. Outras rotas Higgsfield exigem model_path e schema específico confirmado na conta.' },
  kling: { transport:'rest', auth:'Bearer KLING_API_KEY', env:['KLING_API_KEY'], submit:'api', poll:'api', webhook:true,
    docs:'https://kling.ai/document-api/api/video/4-5-preview/text-to-video',
    note:'API oficial Kling Open Platform. Kling 4.5 Preview e Kling 3.0 multi-shot usam contratos diferentes; endpoint regional padrão Singapore.' },
  luma: { transport:'rest', auth:'Bearer LUMA_AGENTS_API_KEY', env:['LUMA_AGENTS_API_KEY'], submit:'api', poll:'api', webhook:false,
    docs:'https://docs.agents.lumalabs.ai/guides/videos/generation/',
    note:'Luma Agents API Ray 3.2. Suporta start/end frame ou keyframes múltiplos (1–64), com polling e URLs assinadas.' },
};

export function providerCenter(providers, env = process.env) {
  return providers.map((p) => {
    const c = PROVIDER_CONTRACTS[p.id] || {};
    const keyPresent = (c.env || []).length > 0 && c.env.every((k) => Boolean(env[k]));
    const allowExternal = env.STUDIO_ALLOW_EXTERNAL === '1';
    let connection;
    if (p.id === 'local-dry-run') connection = 'connected_local';
    else if (c.submit === 'manual_mcp') connection = 'manual_activation_required';
    else if (!keyPresent) connection = 'not_connected';
    else if (!allowExternal) connection = 'key_present_policy_blocked';
    else connection = 'ready_to_submit';
    return { ...p, contract:c, connection, env_required:c.env||[], key_present:keyPresent,
      external_allowed:allowExternal,
      next_step: connection==='connected_local' ? 'Storyboard local, sem cobrança.'
        : connection==='manual_activation_required' ? 'Use Runway Hub escolhendo Kling como modelo; integração direta desabilitada até validação da conta.'
        : connection==='not_connected' ? `Configure ${ (c.env||[]).join(', ') } no ambiente privado do servidor.`
        : connection==='key_present_policy_blocked' ? 'Credencial encontrada; envio externo continua bloqueado até STUDIO_ALLOW_EXTERNAL=1 e aprovação explícita.'
        : 'Credencial e política presentes. Ainda exige cena aprovada e cotação/brief confirmados no estúdio.' };
  });
}

export function segmentPlan(scene, provider) {
  const max = Number(provider.max_seconds) > 0 ? Number(provider.max_seconds) : Number(scene.runtime_seconds || 10);
  const segments=[]; let t=0, i=0;
  while(t < scene.runtime_seconds){
    const end=Math.min(scene.runtime_seconds,t+max);
    segments.push({index:i,start_seconds:t,end_seconds:end,duration_seconds:end-t,
      beats:(scene.beats||[]).filter(b=>b.end_seconds>t && b.start_seconds<end).map(b=>`${b.start_seconds}-${b.end_seconds}s`)});
    t=end; i++;
  }
  return segments;
}

const RUNWAY_RATIOS = {
  '480p': {'21:9':'992:432','16:9':'854:480','4:3':'752:560','1:1':'640:640','3:4':'560:752','9:16':'480:854'},
  '1080p': {'21:9':'2206:946','16:9':'1920:1080','4:3':'1664:1248','1:1':'1440:1440','3:4':'1248:1664','9:16':'1080:1920'},
};
const clamp = (n,min,max) => Math.max(min,Math.min(max,Math.round(n)));
const https = (url) => { if(!/^https:\/\//.test(url||'')) throw new Error('referências remotas devem usar HTTPS'); return url; };

// Contratos puros. Cada saída descreve precisamente o request; os segredos só entram no submit.
export function buildProviderRequest(scene, provider, brief, opts = {}) {
  const selectedModel=opts.model||brief.model_id||null;
  const modelAwareProvider=(provider.id==='kling'&&['kling-v3-omni','kling-3.0'].includes(selectedModel))
    ? {...provider,max_seconds:15}
    : provider;
  const seg=segmentPlan(scene,modelAwareProvider)[opts.segment_index||0];
  if(!seg) throw new Error('segmento fora do plano');
  const prompt=opts.prompt || brief.prompt || brief.beats?.map(b=>b.action).join(' ') || scene.premise;
  const mediaRef = provider.id==='veo'
    ? (url)=>{ if(!/^gs:\/\//.test(url||'')) throw new Error('Veo Vertex AI exige referências em gs:// neste adapter; URLs HTTPS locais não são convertidas automaticamente.'); return url; }
    : https;
  const first=opts.first_frame_url ? mediaRef(opts.first_frame_url) : (opts.reference_url ? mediaRef(opts.reference_url) : null);
  const last=opts.last_frame_url ? mediaRef(opts.last_frame_url) : null;
  const refs=(opts.reference_urls||[]).map(mediaRef);
  const videoRefs=(opts.video_reference_urls||[]).map(https);
  const audioRefs=(opts.audio_reference_urls||[]).map(https);
  const aspect=scene.production?.aspect_ratio||'16:9';
  switch(provider.id){
    case 'runway': {
      const model=opts.model||'kling_4_5';
      const isKling45=model==='kling_4_5';
      const minDuration=isKling45?3:2, maxDuration=isKling45?45:30;
      if(!Number.isInteger(seg.duration_seconds)||seg.duration_seconds<minDuration||seg.duration_seconds>maxDuration)
        throw new Error(`Runway ${model}: segmento de ${seg.duration_seconds}s fora do intervalo suportado (${minDuration}-${maxDuration}s).`);
      const duration=seg.duration_seconds;
      if(refs.length || videoRefs.length || audioRefs.length) throw new Error('Runway Hub adapter atual aceita first/last image only. Use ModelArk para referências multimodais Seedance.');
      const body={model,promptText:prompt,duration};
      if(isKling45){
        const resolution=opts.resolution||scene.production?.resolution||'1080p';
        if(!['480p','1080p'].includes(resolution)) throw new Error('Kling 4.5 aceita 480p ou 1080p nesta rota');
        body.ratio=first ? (resolution==='480p'?'auto_480p':'auto_1080p') : (RUNWAY_RATIOS[resolution][aspect]||RUNWAY_RATIOS[resolution]['16:9']);
        if(first && last) body.promptImage=[{uri:first,position:'first'},{uri:last,position:'last'}];
        else if(first) body.promptImage=first;
        else if(last) body.promptImage=[{uri:last,position:'last'}];
        if(resolution==='480p' || opts.draft===true) body.draft=true;
      } else {
        body.ratio=aspect;
        if(first && last) body.promptImage=[{uri:first,position:'first'},{uri:last,position:'last'}];
        else if(first) body.promptImage=first;
        if(opts.draft===true) body.draft=true;
      }
      return {method:'POST',url:`https://api.dev.runwayml.com/v1/${first||last?'image_to_video':'text_to_video'}`,
        auth_headers:['Authorization','X-Runway-Version'],body,segment:seg,
        poll:{method:'GET',url_template:'https://api.dev.runwayml.com/v1/tasks/{external_id}'},
        adapter_model:model,adapter_notes:isKling45?'Kling 4.5: áudio nativo sempre ligado; preview draft 480p; final 1080p.':'Modelo do catálogo Runway; validar parâmetros adicionais pelo schema da conta.'};
    }
    case 'seedance': {
      const model=opts.model||process.env.ARK_VIDEO_MODEL;
      if(!model) throw new Error('Configure ARK_VIDEO_MODEL com o ID exato liberado no ModelArk; o estúdio não adivinha IDs por região.');
      if(refs.length>30||videoRefs.length>10||audioRefs.length>10) throw new Error('Seedance 2.6: limite de 30 imagens, 10 vídeos e 10 áudios por pedido.');
      const content=[{type:'text',text:prompt}];
      if(first) content.push({type:'image_url',image_url:{url:first},role:'first_frame'});
      if(last) content.push({type:'image_url',image_url:{url:last},role:'last_frame'});
      refs.forEach(url=>content.push({type:'image_url',image_url:{url},role:'reference_image'}));
      videoRefs.forEach(url=>content.push({type:'video_url',video_url:{url},role:'reference_video'}));
      audioRefs.forEach(url=>content.push({type:'audio_url',audio_url:{url},role:'reference_audio'}));
      const hasFrame=Boolean(first||last);
      const hasOmniRefs=Boolean(refs.length||videoRefs.length||audioRefs.length);
      if(hasFrame&&hasOmniRefs) throw new Error('Seedance: first/last frame e omni-reference são modos mutuamente exclusivos; use apenas um grupo de entradas.');
      if(last&&!first) throw new Error('Seedance: last_frame exige first_frame.');
      const mode=opts.mode|| (hasFrame?'first_last_frame':hasOmniRefs?'reference':'t2v');
      const ratio=(mode==='first_last_frame'||mode==='video_edit'||mode==='video_extension')?'adaptive':aspect;
      if(mode!=='video_edit' && mode!=='video_extension' &&
        (!Number.isInteger(seg.duration_seconds)||seg.duration_seconds<4||seg.duration_seconds>30))
        throw new Error(`Seedance 2.6 exige segmentos entre 4 e 30 segundos; recebido ${seg.duration_seconds}s.`);
      let duration=seg.duration_seconds;
      if(mode==='video_edit'){ if(!videoRefs.length) throw new Error('Seedance edit exige pelo menos uma referência de vídeo.'); duration=-1; }
      if(mode==='video_extension'&&!videoRefs.length) throw new Error('Seedance extension exige pelo menos um vídeo de referência.');
      if(mode==='video_extension' && (!Number.isInteger(duration)||duration<4||duration>30)) throw new Error('Seedance extension exige duração entre 4 e 30 segundos ou -1.');
      if(mode==='first_last_frame'&&!first) throw new Error('Seedance first/last frame exige first_frame.');
      const body={model,content,duration,ratio,resolution:opts.resolution||'1080p',generate_audio:scene.production?.native_audio!==false};
      if(mode==='reference') body.omni_reference_task_type='reference';
      if(mode==='video_edit') body.omni_reference_task_type='edit';
      if(mode==='video_extension') body.omni_reference_task_type='extend';
      return {method:'POST',url:`${(opts.base_url||process.env.ARK_BASE_URL||'https://ark.ap-southeast.bytepluses.com/api/v3').replace(/\/$/,'')}/contents/generations/tasks`,
        auth_headers:['Authorization'],body,segment:seg,
        poll:{method:'GET',url_template:`${(opts.base_url||process.env.ARK_BASE_URL||'https://ark.ap-southeast.bytepluses.com/api/v3').replace(/\/$/,'')}/contents/generations/tasks/{external_id}`},
        adapter_model:model};
    }
    case 'veo': {
      const validDurations=[4,6,8];
      if(!validDurations.includes(seg.duration_seconds))
        throw new Error(`Veo 3.1 exige duração exata de 4, 6 ou 8 segundos; recebido ${seg.duration_seconds}s.`);
      const duration=seg.duration_seconds;
      const project=opts.project||process.env.GOOGLE_CLOUD_PROJECT;
      const location=opts.location||process.env.GOOGLE_CLOUD_LOCATION||'us-central1';
      if(!project) throw new Error('Veo requer GOOGLE_CLOUD_PROJECT.');
      if(!['us-central1'].includes(location)) throw new Error('Veo 3.1 está documentado nesta integração apenas em us-central1.');
      if(refs.length>3) throw new Error('Veo 3.1 suporta até 3 imagens de referência nesta superfície.');
      const storageUri=opts.output_gcs_uri||process.env.GOOGLE_CLOUD_OUTPUT_URI;
      if(!storageUri?.startsWith('gs://')) throw new Error('Veo 3.1 exige GOOGLE_CLOUD_OUTPUT_URI em gs:// para armazenar o resultado.');
      if(refs.length && (first||last)) throw new Error('Veo: referenceImages e first/last frame não podem ser combinados neste adapter.');
      if(last && !first) throw new Error('Veo lastFrame exige a imagem inicial no campo image.');
      if(refs.length && duration!==8) throw new Error('Veo 3.1 reference-to-video exige exatamente 8 segundos.');
      if(!['16:9','9:16'].includes(aspect)) throw new Error('Veo 3.1 aceita somente 16:9 ou 9:16.');
      const allGcs=[...refs,...[first,last].filter(Boolean)];
      if(allGcs.some(uri=>!uri.startsWith('gs://'))) throw new Error('Veo Vertex AI exige referências em gs:// neste adapter; URLs HTTPS locais não são convertidas automaticamente.');
      const mimeFor=(uri)=>/\.png(?:$|[?#])/i.test(uri)?'image/png':/\.webp(?:$|[?#])/i.test(uri)?'image/webp':'image/jpeg';
      const instance={prompt};
      if(refs.length) instance.referenceImages=refs.map(uri=>({image:{gcsUri:uri,mimeType:mimeFor(uri)},referenceType:'asset'}));
      if(first) instance.image={gcsUri:first,mimeType:mimeFor(first)};
      if(last) instance.lastFrame={gcsUri:last,mimeType:mimeFor(last)};
      const parameters={aspectRatio:aspect,durationSeconds:duration,generateAudio:scene.production?.native_audio!==false,storageUri,resolution:opts.resolution||scene.production?.resolution||'1080p',sampleCount:1};
      return {method:'POST',url:`https://${location}-aiplatform.googleapis.com/v1/projects/${encodeURIComponent(project)}/locations/${encodeURIComponent(location)}/publishers/google/models/veo-3.1-generate-001:predictLongRunning`,
        auth_headers:['Authorization'],body:{instances:[instance],parameters},segment:seg,
        poll:{method:'POST',url_template:`https://${location}-aiplatform.googleapis.com/v1/projects/${encodeURIComponent(project)}/locations/${encodeURIComponent(location)}/publishers/google/models/veo-3.1-generate-001:fetchPredictOperation`,body:{operationName:'{external_id}'}},adapter_model:'veo-3.1-generate-001'};
    }
    case 'higgsfield': {
      const motionVideo=opts.motion_video_url ? https(opts.motion_video_url) : (videoRefs[0]||null);
      const subjects=opts.subject_image_urls?.length ? opts.subject_image_urls.map(https) : (first?[first,...refs]:refs);
      if(!motionVideo||!subjects.length){
        if(!opts.defer_media_inputs) throw new Error('Genjutsu exige 1 URL de vídeo de movimento e pelo menos 1 imagem de sujeito.');
        return {method:'POST',url:'https://api.higgsfield.ai/higgsfield/genjutsu/motion-transfer/v1.0',
          auth_headers:['Authorization'],body:null,segment:seg,requires_media_inputs:true,
          poll:{method:'GET',url_template:'https://api.higgsfield.ai/requests/{external_id}/status',prefer_response_url:true},adapter_model:'genjutsu-motion-transfer'};
      }
      if(subjects.length>49) throw new Error('Genjutsu aceita no máximo 49 imagens de sujeitos.');
      return {method:'POST',url:'https://api.higgsfield.ai/higgsfield/genjutsu/motion-transfer/v1.0',
        auth_headers:['Authorization'],body:{video_url:motionVideo,image_urls:subjects},segment:seg,
        poll:{method:'GET',url_template:'https://api.higgsfield.ai/requests/{external_id}/status',prefer_response_url:true},adapter_model:'genjutsu-motion-transfer'};
    }
    case 'luma': {
      const hasKeyframes=Boolean(opts.keyframes?.length);
      if(hasKeyframes&&(first||last)) throw new Error('Luma: multi-keyframe é mutuamente exclusivo com start_frame/end_frame.');
      if(hasKeyframes && opts.keyframes.length>64) throw new Error('Luma Ray 3.2 aceita até 64 keyframes.');
      const duration=seg.duration_seconds===5?'5s':seg.duration_seconds===10?'10s':null;
      if(!duration) throw new Error(`Luma Ray 3.2 só aceita takes de 5s ou 10s nesta rota; recebido ${seg.duration_seconds}s.`);
      if((first||last) && duration==='10s') throw new Error('Luma start_frame/end_frame não são compatíveis com duration 10s; use 5s ou multi-keyframe.');
      const maxIndex=Number(duration.replace('s',''))*24;
      const video={resolution:opts.resolution||'1080p',duration};
      if(hasKeyframes){
        const frames=opts.keyframes.map(https);
        const indexes=opts.keyframe_indexes||frames.map((_,i)=>Math.round(i*maxIndex/(frames.length-1||1)));
        if(indexes.length!==frames.length) throw new Error('keyframes e keyframe_indexes devem ter o mesmo tamanho.');
        if(new Set(indexes).size!==indexes.length || indexes.some(i=>!Number.isInteger(i)||i<0||i>maxIndex)) throw new Error(`Luma: índices precisam ser únicos e estar entre 0 e ${maxIndex} no grid de 24fps.`);
        video.keyframes=frames.map(url=>({url})); video.keyframe_indexes=indexes;
      }else{
        if(first) video.start_frame={url:first};
        if(last) video.end_frame={url:last};
      }
      return {method:'POST',url:'https://agents.lumalabs.ai/v1/generations',auth_headers:['Authorization'],
        body:{model:'ray-3.2',type:'video',prompt,aspect_ratio:aspect,video},segment:seg,
        poll:{method:'GET',url_template:'https://agents.lumalabs.ai/v1/generations/{external_id}'},adapter_model:'ray-3.2'};
    }
    case 'kling': {
      const base=(opts.base_url||process.env.KLING_API_BASE_URL||'https://api-singapore.klingai.com').replace(/\/$/,'');
      const model=opts.model||'kling-4.5-preview';
      if(model==='kling-4.5-preview'){
        const resolution=opts.resolution||scene.production?.resolution||'1080p';
        if(!['480p','1080p'].includes(resolution)) throw new Error('Kling 4.5 Preview aceita 480p ou 1080p.');
        if(!Number.isInteger(seg.duration_seconds)||seg.duration_seconds<3||seg.duration_seconds>45)
          throw new Error(`Kling 4.5 exige duração entre 3 e 45 segundos; recebido ${seg.duration_seconds}s.`);
        const duration=seg.duration_seconds;
        if(last&&!first) throw new Error('Kling 4.5 não aceita somente last frame; informe first_frame também.');
        const contents=[{type:'prompt',text:prompt}];
        if(first) contents.push({type:'first_frame',url:first});
        if(last) contents.push({type:'last_frame',url:last});
        const body={prompt,settings:{duration,resolution,aspect_ratio:aspect},options:{watermark_info:{enabled:false}}};
        if(first){ body.contents=contents; delete body.prompt; }
        if(opts.draft_id){
          return {method:'POST',url:`${base}/draft-to-video/kling-4.5-preview`,auth_headers:['Authorization'],body:{draft_id:opts.draft_id,settings:{resolution:'1080p'}},segment:seg,poll:{method:'GET',url_template:`${base}/tasks?task_ids={external_id}`},adapter_model:model,adapter_notes:'Finaliza um draft existente; não aceita prompt nem muda duração/proporção.'};
        }
        return {method:'POST',url:`${base}/${first?'image-to-video':'text-to-video'}/kling-4.5-preview`,auth_headers:['Authorization'],body,segment:seg,
          poll:{method:'GET',url_template:`${base}/tasks?task_ids={external_id}`},adapter_model:model,adapter_notes:'Kling 4.5 Preview oficial: take único de 3–45s, first/last frame, 480p draft ou 1080p final; áudio nativo.'};
      }
      if(model==='kling-v3-omni'||model==='kling-3.0'){
        const beats=scene.beats.filter(b=>b.end_seconds>seg.start_seconds&&b.start_seconds<seg.end_seconds);
        if(!Number.isInteger(seg.duration_seconds)||seg.duration_seconds<3||seg.duration_seconds>15)
          throw new Error(`Kling 3.0 Omni exige takes de 3–15s; recebido ${seg.duration_seconds}s.`);
        if(beats.length<1||beats.length>6) throw new Error('Kling 3.0 Omni aceita entre 1 e 6 shots por geração.');
        if(!['16:9','9:16','1:1'].includes(aspect)) throw new Error('Kling 3.0 Omni aceita 16:9, 9:16 ou 1:1.');
        if(refs.length>7 || refs.length+Number(Boolean(first))+Number(Boolean(last))>7)
          throw new Error('Kling 3.0 Omni aceita até 7 entradas de imagem no total nesta configuração.');
        if(audioRefs.length) throw new Error('Kling 3.0 Omni não aceita áudio de referência nesta rota; use Seedance 2.6 para áudio de referência.');
        if(videoRefs.length>1) throw new Error('Kling 3.0 Omni aceita no máximo um vídeo de referência nesta rota.');
        const shots=beats.map((b,i)=>{
          const overlapStart=Math.max(b.start_seconds,seg.start_seconds);
          const overlapEnd=Math.min(b.end_seconds,seg.end_seconds);
          const rawSeconds=overlapEnd-overlapStart;
          if(!Number.isInteger(rawSeconds)||rawSeconds<1) throw new Error('Cada shot Kling 3.0 Omni precisa ter duração inteira de pelo menos 1 segundo.');
          const shotText=`${b.shot_size||'cinematic framing'}; ${b.camera_note||''}; ${b.action||''}`.replace(/\s+/g,' ').trim();
          if(shotText.length>512) throw new Error(`O prompt do shot ${i+1} excede 512 caracteres.`);
          return `shot ${i+1}, ${rawSeconds}, ${shotText}`;
        });
        const shotTotal=beats.reduce((total,b)=>total+Math.min(b.end_seconds,seg.end_seconds)-Math.max(b.start_seconds,seg.start_seconds),0);
        if(shotTotal!==seg.duration_seconds) throw new Error(`A soma dos shots (${shotTotal}s) precisa ser exatamente a duração do take (${seg.duration_seconds}s).`);
        const imageBindings=refs.map((_,i)=>`@image_${i+1}`).join(', ');
        const shotPrompt=shots.join('; ')+(imageBindings?` Use as referências visuais ${imageBindings} para os ativos correspondentes, mantendo o cânone.`:'');
        if(shotPrompt.length>3072) throw new Error('Prompt Kling 3.0 Omni excede o limite de 3072 caracteres.');
        const contents=[{type:'prompt',text:shotPrompt}];
        if(first) contents.push({type:'first_frame',url:first,id:'first_frame'});
        refs.forEach((url,i)=>contents.push({type:'refer_image',url,id:`image_${i+1}`}));
        if(last) contents.push({type:'last_frame',url:last,id:'last_frame'});
        if(videoRefs.length){
          contents.push({type:'feature_video',url:videoRefs[0],id:'motion_reference'});
        }
        const nativeAudio=scene.production?.native_audio!==false;
        if(videoRefs.length&&nativeAudio) throw new Error('Kling 3.0 Omni feature_video com multi-shot exige áudio off; use Seedance se precisar de referência de vídeo com áudio nativo.');
        const body={contents,settings:{
          resolution:opts.resolution||'1080p',
          aspect_ratio:aspect,
          duration:seg.duration_seconds,
          audio:videoRefs.length?'off':(nativeAudio?'native':'off'),
          multi_shot:true
        },options:{watermark_info:{enabled:false}}};
        return {method:'POST',url:`${base}/omni-video/kling-3.0-omni`,auth_headers:['Authorization'],body,segment:seg,
          poll:{method:'GET',url_template:`${base}/tasks?task_ids={external_id}`},adapter_model:model,
          adapter_notes:'Kling 3.0 Omni: contents tipado, até seis shots, cada prompt até 512 caracteres e soma dos shots exatamente igual ao take; refs de imagem e vídeo feature tipadas.'};
      }
      throw new Error(`Modelo Kling não suportado pelo adapter: ${model}`);
    }
    default: throw new Error('adapter não implementado para '+provider.id);
  }
}

export function authHeadersFor(providerId, env=process.env) {
  switch(providerId){
    case 'runway': return {Authorization:`Bearer ${env.RUNWAYML_API_SECRET}`,'X-Runway-Version':'2024-11-06'};
    case 'seedance': return {Authorization:`Bearer ${env.ARK_API_KEY}`};
    case 'veo': return {Authorization:`Bearer ${env.GOOGLE_ACCESS_TOKEN}`};
    case 'higgsfield': return {Authorization:`Key ${env.HIGGSFIELD_KEY_ID}:${env.HIGGSFIELD_KEY_SECRET}`};
    case 'luma': return {Authorization:`Bearer ${env.LUMA_AGENTS_API_KEY}`};
    case 'kling': return {Authorization:`Bearer ${env.KLING_API_KEY}`};
    default:return {};
  }
}

export function mapExternalStatus(providerId,payload={}){
  const raw=String(payload.status||payload.task_status||payload.state||payload.data?.status||payload.data?.[0]?.status||payload.task?.status||(payload.done===true?'done':payload.done===false?'running':'')).toLowerCase();
  if(['succeeded','succeed','success','completed','complete','done'].includes(raw)) return 'candidate_ready';
  if(['failed','failure','error','cancelled','canceled'].includes(raw)) return 'failed';
  if(['pending','queued','submitted','throttled','processing','running','in_progress','created'].includes(raw)) return 'running';
  return 'status_unknown';
}
export function extractExternalId(payload={}){
  return payload.id||payload.request_id||payload.task_id||payload.name||payload.operationName||payload.data?.task_id||payload.data?.id||payload.data?.[0]?.id||payload.generation?.id||null;
}
export function extractOutputUrls(payload={}){
  const urls=[]; const push=v=>{if(typeof v==='string'&&/^https:\/\//.test(v)) urls.push(v);};
  const visit=v=>{if(!v)return;if(typeof v==='string'){push(v);return;}if(Array.isArray(v)){v.forEach(visit);return;}if(typeof v==='object'){for(const [k,x] of Object.entries(v)){if(['url','uri','video_url','file_url'].includes(k)) push(x);else if(['output','outputs','content','assets','result','results','videos','video','data','response','generatedSamples','task_result'].includes(k)) visit(x);}}};
  visit(payload); return [...new Set(urls)];
}