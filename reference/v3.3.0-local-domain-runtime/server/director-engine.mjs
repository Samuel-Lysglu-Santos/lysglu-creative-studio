import { createHash } from 'node:crypto';
import modelCatalog from '../src/data/model-capabilities.json' with { type: 'json' };

const hash = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex').slice(0, 16);
const safe = (value) => String(value ?? '').trim();

export function sceneAssets(scene) {
  return [
    ...(scene.characters || []).map((item) => ({
      id: item.asset_id, mention: `@${item.asset_id}`, kind: 'character', name: item.name,
      look_id: item.look_id || 'default', state: item.state || '',
    })),
    ...(scene.location ? [{
      id: scene.location.asset_id, mention: `@${scene.location.asset_id}`, kind: 'location',
      name: scene.location.name, look_id: 'location-lock', state: (scene.location.anchors || []).join('; '),
    }] : []),
    ...(scene.props || []).map((item) => ({
      id: item.asset_id, mention: `@${item.asset_id}`, kind: 'prop', name: item.name,
      look_id: item.look_id || 'default', state: item.state || '',
    })),
  ];
}

export function buildCanonManifest(scene) {
  const assets = sceneAssets(scene).map((asset) => ({
    ...asset,
    fingerprint: hash({ id: asset.id, kind: asset.kind, name: asset.name, look_id: asset.look_id, state: asset.state }),
  }));
  const canon = scene.canon || {};
  return {
    system: 'LYSGLU CANON VAULT',
    scene_id: scene.scene_id,
    revision: canon.revision || 1,
    status: canon.status || 'unlocked',
    style_id: canon.style_id || 'unassigned',
    locked_asset_ids: [...(canon.locked_asset_ids || [])],
    invariants: [...(canon.invariants || [])],
    assets,
    manifest_fingerprint: hash({ scene_id: scene.scene_id, revision: canon.revision || 1, assets, invariants: canon.invariants || [] }),
  };
}

export function validateCanon(scene) {
  const errors = [];
  const manifest = buildCanonManifest(scene);
  if (manifest.status !== 'locked') errors.push('cânone ainda não está travado');
  const ids = manifest.assets.map((asset) => asset.id);
  if (ids.some((id) => !id)) errors.push('há ativo sem asset_id');
  if (new Set(ids).size !== ids.length) errors.push('asset_id duplicado no cânone');
  if (new Set(manifest.locked_asset_ids).size !== manifest.locked_asset_ids.length) errors.push('há asset_id duplicado no conjunto travado');
  const locked = new Set(manifest.locked_asset_ids);
  for (const id of ids) if (!locked.has(id)) errors.push(`ativo ${id} não está no conjunto travado`);
  for (const id of locked) if (!ids.includes(id)) errors.push(`ativo travado ${id} não existe mais na cena`);
  for (const asset of manifest.assets) {
    if (!safe(asset.name)) errors.push(`ativo ${asset.id || '(sem id)'} sem nome`);
    if (!safe(asset.state)) errors.push(`ativo ${asset.id} sem descrição de estado/identidade`);
  }
  if (!(manifest.invariants.length > 0)) errors.push('cânone sem invariantes visuais/narrativos');
  return { ok: errors.length === 0, errors, manifest };
}

function cameraFor(scene, beat) {
  const camera = beat.camera || {};
  return {
    framing: camera.framing || beat.shot_size || 'not_specified',
    movement: camera.movement || beat.camera_note || scene.camera_plan?.primary_move || 'locked-off',
    lens_mm: camera.lens_mm ?? null,
    focus_target: camera.focus_target || 'primary_subject',
    speed: camera.speed || 'intentional',
    axis_lock: camera.axis_lock || scene.camera_plan?.axis || 'preserve_screen_direction',
    transition: camera.transition || 'continuous',
    stabilization: camera.stabilization || 'controlled',
  };
}

function textualKeyframes(beat, fps) {
  const startFrame = Math.round(beat.start_seconds * fps);
  const endFrame = Math.round(beat.end_seconds * fps);
  if (Array.isArray(beat.keyframes) && beat.keyframes.length) {
    return beat.keyframes.map((frame, index) => ({
      id: frame.id || `kf-${index + 1}`,
      at_seconds: frame.at_seconds,
      frame_index: Math.round(frame.at_seconds * fps),
      purpose: frame.purpose || 'director_anchor',
      description: frame.description || '',
      reference_asset_id: frame.reference_asset_id || null,
      approval_status: frame.approval_status || 'candidate',
    }));
  }
  return [
    { id: 'entry', at_seconds: beat.start_seconds, frame_index: startFrame, purpose: 'shot_entry', description: beat.action, reference_asset_id: null, approval_status: 'candidate' },
    { id: 'exit', at_seconds: beat.end_seconds, frame_index: endFrame, purpose: 'shot_exit', description: beat.continuity_handoff, reference_asset_id: null, approval_status: 'candidate' },
  ];
}

export function compileShotGraph(scene) {
  const fps = Number(scene.production?.fps || 24);
  const manifest = buildCanonManifest(scene);
  const shots = (scene.beats || []).map((beat, index, beats) => {
    const shotId = beat.shot_id || `${scene.scene_id}-shot-${String(index + 1).padStart(2, '0')}`;
    const continuityIn = beat.continuity_in || (index === 0 ? scene.continuity?.entry_state : beats[index - 1].continuity_out) || { note: index === 0 ? 'scene opening' : beats[index - 1].continuity_handoff };
    const continuityOut = beat.continuity_out || { note: beat.continuity_handoff };
    return {
      id: shotId,
      index,
      start_seconds: beat.start_seconds,
      end_seconds: beat.end_seconds,
      duration_seconds: beat.end_seconds - beat.start_seconds,
      start_frame: Math.round(beat.start_seconds * fps),
      end_frame: Math.round(beat.end_seconds * fps),
      duration_frames: Math.round((beat.end_seconds - beat.start_seconds) * fps),
      title: beat.title || `Shot ${index + 1}`,
      action: beat.action,
      camera: cameraFor(scene, beat),
      cast: (scene.characters || []).map((character) => ({
        asset_id: character.asset_id, mention: `@${character.asset_id}`, look_id: character.look_id || 'default',
      })),
      environment: scene.location ? { asset_id: scene.location.asset_id, mention: `@${scene.location.asset_id}` } : null,
      props: (scene.props || []).map((prop) => ({ asset_id: prop.asset_id, mention: `@${prop.asset_id}` })),
      keyframes: textualKeyframes(beat, fps),
      continuity: {
        typed_contract: Boolean(beat.continuity_in && beat.continuity_out),
        entry: continuityIn,
        exit: continuityOut,
        handoff_note: beat.continuity_handoff || '',
      },
      audio: (beat.sound_cues || []).map((cue, cueIndex) => ({
        id: `${shotId}-audio-${cueIndex + 1}`,
        layer: 'foley_or_ambience',
        cue,
        at_seconds: beat.start_seconds,
      })),
      next_shot_id: beats[index + 1] ? (beats[index + 1].shot_id || `${scene.scene_id}-shot-${String(index + 2).padStart(2, '0')}`) : null,
      canon_fingerprint: manifest.manifest_fingerprint,
    };
  });
  return {
    system: 'LYSGLU SHOT GRAPH',
    schema_version: '1.0.0',
    scene_id: scene.scene_id,
    runtime_seconds: scene.runtime_seconds,
    fps,
    total_frames: Math.round(scene.runtime_seconds * fps),
    shots,
    edges: shots.slice(0, -1).map((shot, index) => ({
      from: shot.id, to: shots[index + 1].id, type: 'continuity_handoff',
      contract: shot.continuity.exit,
    })),
    final_frame: scene.final_frame,
    canon_fingerprint: manifest.manifest_fingerprint,
  };
}

export function validateShotGraph(scene) {
  const graph = compileShotGraph(scene);
  const errors = [];
  if (!graph.shots.length) errors.push('shot graph vazio');
  if (graph.shots[0]?.start_seconds !== 0) errors.push('shot graph não começa em 0s');
  graph.shots.forEach((shot, index) => {
    if (shot.end_seconds <= shot.start_seconds) errors.push(`${shot.id}: duração inválida`);
    if (index > 0 && shot.start_seconds !== graph.shots[index - 1].end_seconds) errors.push(`${shot.id}: lacuna ou sobreposição no timeline`);
    if (!safe(shot.action)) errors.push(`${shot.id}: ação ausente`);
    if (!safe(shot.camera.movement) || shot.camera.movement === 'not_specified') errors.push(`${shot.id}: movimento de câmera ausente`);
    if (shot.keyframes.length < 2) errors.push(`${shot.id}: precisa de keyframe de entrada e saída`);
    if (shot.keyframes.some((kf) => kf.frame_index < shot.start_frame || kf.frame_index > shot.end_frame)) errors.push(`${shot.id}: keyframe fora do intervalo do shot`);
    if (!shot.continuity.handoff_note) errors.push(`${shot.id}: contrato de continuidade vazio`);
    if (index > 0) {
      const prev = graph.shots[index - 1];
      if (shot.continuity.typed_contract && prev.continuity.typed_contract) {
        if (JSON.stringify(shot.continuity.entry) !== JSON.stringify(prev.continuity.exit)) {
          errors.push(`${shot.id}: estado de entrada não corresponde à saída de ${prev.id}`);
        }
      }
    }
  });
  if (graph.shots.length && graph.shots.at(-1).end_seconds !== scene.runtime_seconds) errors.push('shot graph não fecha no runtime');
  return { ok: errors.length === 0, errors, graph };
}

export function compilePromptPack(scene) {
  const graph = compileShotGraph(scene);
  const canon = buildCanonManifest(scene);
  const invariants = canon.invariants.map((item) => `CANON LOCK: ${item}`).join('\n');
  const globalHeader = [
    `PROJECT: ${scene.title}`,
    `STYLE: ${scene.canon?.style_id || 'unassigned'}; ${scene.production?.genre || 'anime'}; ${scene.production?.palette || 'scene palette'}`,
    `CHARACTERS: ${canon.assets.filter((a) => a.kind === 'character').map((a) => `${a.mention} ${a.name} [${a.look_id}]`).join('; ')}`,
    `LOCATION: ${scene.location?.name || 'unspecified'} (${scene.location?.anchors?.join(', ') || ''})`,
    invariants,
    'Do not redesign locked characters, change costume/face/hair proportions, relocate fixed landmarks, or reveal protected identities.',
  ].filter(Boolean).join('\n');
  const prompts = graph.shots.map((shot) => ({
    shot_id: shot.id,
    prompt: [
      globalHeader,
      `SHOT ${shot.index + 1} (${shot.start_seconds}-${shot.end_seconds}s): ${shot.title}`,
      `ACTION: ${shot.action}`,
      `FRAMING: ${shot.camera.framing}`,
      `CAMERA: ${shot.camera.movement}; speed=${shot.camera.speed}; focus=${shot.camera.focus_target}; axis=${shot.camera.axis_lock}.`,
      `CONTINUITY ENTRY: ${JSON.stringify(shot.continuity.entry)}`,
      `CONTINUITY EXIT: ${JSON.stringify(shot.continuity.exit)}`,
      `AUDIO INTENT: ${shot.audio.map((cue) => cue.cue).join('; ') || 'no added audio cue'}`,
      `EXIT FRAME: ${shot.keyframes.at(-1)?.description || scene.final_frame?.description || ''}`,
    ].join('\n'),
    reference_mentions: [...shot.cast.map((a) => a.mention), ...(shot.environment ? [shot.environment.mention] : []), ...shot.props.map((p) => p.mention)],
  }));
  return {
    system: 'LYSGLU PROMPT COMPILER',
    version: '1.0.0',
    scene_id: scene.scene_id,
    canon_fingerprint: canon.manifest_fingerprint,
    global_header: globalHeader,
    shots: prompts,
    provider_adaptation_rule: 'Mapear intenção de direção para o schema do modelo; nunca mudar cânone, duração ou ordem narrativa silenciosamente.',
  };
}

export function inferRequiredCapabilities(scene) {
  const explicit = new Set(scene.production?.required_capabilities || []);
  if (scene.production?.requires_native_audio) explicit.add('native_audio');
  if (scene.production?.requires_motion_transfer) explicit.add('motion_transfer');
  if (scene.production?.requires_multi_keyframe) explicit.add('multi_keyframe');
  if (scene.production?.requires_video_edit) explicit.add('video_edit');
  if (scene.production?.requires_video_extend) explicit.add('video_extend');
  if (scene.production?.requires_multi_shot) explicit.add('multi_shot');
  if (scene.production?.requires_first_last_frame) explicit.add('first_last_frame');
  if (scene.camera_plan?.take_type === 'multi_shot') explicit.add('multi_shot');
  if ((scene.camera_plan?.keyframes || []).length > 2) explicit.add('multi_keyframe');
  return [...explicit];
}

export function routeScene(scene, options = {}) {
  const required = new Set(options.required_capabilities || inferRequiredCapabilities(scene));
  const runtime = Number(scene.runtime_seconds || 0);
  const models = (options.models || modelCatalog.models).map((model) => {
    const supported = new Set([
      ...(model.native_audio === true ? ['native_audio'] : []),
      ...(model.multi_shot ? ['multi_shot'] : []),
      ...(model.multi_keyframe ? ['multi_keyframe'] : []),
      ...(model.first_last_frame ? ['first_last_frame'] : []),
      ...(model.motion_transfer ? ['motion_transfer'] : []),
      ...(model.video_edit ? ['video_edit'] : []),
      ...(model.video_extend ? ['video_extend'] : []),
      ...(model.video_references ? ['video_references'] : []),
      ...(model.audio_references ? ['audio_references'] : []),
      ...(model.max_image_references > 0 ? ['image_references'] : []),
    ]);
    const unsupported = [...required].filter((capability) => !supported.has(capability));
    const durationSupported = model.max_seconds == null || model.max_seconds >= runtime;
    const modeSupported = Array.isArray(model.modes) && model.modes.length > 0;
    const fit = required.size ? (required.size - unsupported.length) / required.size : 1;
    const score = Math.round(fit * 70 + (durationSupported ? 20 : 0) + (modeSupported ? 10 : 0));
    const connection = options.connections?.[model.provider] || 'not_checked';
    return {
      model_id: model.id,
      name: model.name,
      provider: model.provider,
      provider_name: model.provider_name,
      model_api_id: model.model_id,
      score,
      compatible: unsupported.length === 0 && durationSupported && modeSupported,
      duration_supported: durationSupported,
      unsupported_capabilities: unsupported,
      required_capabilities: [...required],
      max_seconds: model.max_seconds,
      connection,
      resolutions: model.resolutions,
      strengths: model.strengths,
      notes: model.notes,
      source_urls: model.source_urls,
    };
  }).sort((a, b) => Number(b.compatible) - Number(a.compatible) || b.score - a.score);
  const compatible = models.filter((model) => model.compatible);
  return {
    system: 'LYSGLU MODEL ROUTER',
    scene_id: scene.scene_id,
    runtime_seconds: runtime,
    required_capabilities: [...required],
    best_fit: compatible[0] || null,
    candidates: models,
    warning: compatible.length ? 'Compatibilidade técnica não significa que a conta esteja conectada ou autorizada. O submit exige credencial, política ativa e aprovação humana.' : 'Nenhum modelo do catálogo cobre todos os requisitos sem adaptação. Divida a cena ou revise os requisitos explicitamente.',
  };
}



/**
 * Compiles a sequence plan without cutting through narrative beats.
 * This is a planning contract only: it does not enqueue or submit provider jobs.
 */
export function compileSequencePlan(scene, modelId) {
  const model = modelCatalog.models.find((item) => item.id === modelId || item.model_id === modelId);
  if (!model) throw new Error(`modelo não encontrado no catálogo: ${modelId}`);

  const fps = Number(scene.production?.fps || 24);
  const beats = [...(scene.beats || [])].sort((a, b) => a.start_seconds - b.start_seconds);
  const maxSeconds = Number(model.max_seconds || 0);
  const minSeconds = Number(model.min_seconds || 1);
  const maxShots = Number(model.max_shots || (model.multi_shot ? 6 : (scene.camera_plan?.take_type === 'one_take' ? Math.max(1, beats.length) : 1)));
  const exactDurations = Array.isArray(model.durations) ? model.durations.map(Number) : null;
  const blocked = [];
  const segments = [];
  let bucket = [];
  let bucketStart = 0;

  const durationIsSupported = (duration) => {
    if (exactDurations?.length) return exactDurations.includes(duration);
    return duration >= minSeconds && (!maxSeconds || duration <= maxSeconds);
  };
  const flush = () => {
    if (!bucket.length) return;
    const first = bucket[0];
    const last = bucket.at(-1);
    const index = segments.length;
    const id = `${scene.scene_id}-${model.id}-segment-${String(index + 1).padStart(2, '0')}`;
    const duration = Number((last.end_seconds - first.start_seconds).toFixed(3));
    const prior = segments.at(-1) || null;
    const entryState = first.continuity_in || (index === 0 ? scene.continuity?.entry_state : prior?.exit_state) || null;
    const exitState = last.continuity_out || { note: last.continuity_handoff || '' };
    segments.push({
      id,
      index,
      start_seconds: first.start_seconds,
      end_seconds: last.end_seconds,
      duration_seconds: duration,
      start_frame: Math.round(first.start_seconds * fps),
      end_frame: Math.round(last.end_seconds * fps),
      shot_ids: bucket.map((beat, beatIndex) => beat.shot_id || `${scene.scene_id}-shot-${String(beats.indexOf(beat) + 1).padStart(2, '0')}`),
      shot_count: bucket.length,
      entry_state: entryState,
      exit_state: exitState,
      depends_on: prior?.id || null,
      handoff_input: prior ? {
        type: 'approved_previous_segment_last_frame',
        source_segment_id: prior.id,
        required_frame: prior.end_frame,
        required_state: prior.exit_state,
        approval_required: true,
      } : null,
      output_contract: {
        required_last_frame: true,
        frame_index: Math.round(last.end_seconds * fps),
        expected_continuity_state: exitState,
        must_be_approved_before_next_segment: true,
      },
      requires_owner_approval: true,
    });
    bucket = [];
  };

  for (const [index, beat] of beats.entries()) {
    const shotId = beat.shot_id || `${scene.scene_id}-shot-${String(index + 1).padStart(2, '0')}`;
    const duration = Number((beat.end_seconds - beat.start_seconds).toFixed(3));
    const durationValid = Number.isFinite(duration) && duration > 0;
    if (!durationValid) {
      blocked.push({ shot_id: shotId, duration_seconds: duration, reason: 'duração inválida' });
      continue;
    }
    if (maxSeconds && duration > maxSeconds) {
      blocked.push({ shot_id: shotId, duration_seconds: duration, reason: `plano excede o limite de ${maxSeconds}s do modelo; não será cortado automaticamente` });
      flush();
      continue;
    }
    if (duration < minSeconds) {
      blocked.push({ shot_id: shotId, duration_seconds: duration, reason: `plano abaixo do mínimo de ${minSeconds}s do modelo` });
      flush();
      continue;
    }
    const prospective = [...bucket, beat];
    const prospectiveDuration = Number((beat.end_seconds - (bucket[0]?.start_seconds ?? beat.start_seconds)).toFixed(3));
    const exceedsRuntime = maxSeconds > 0 && prospectiveDuration > maxSeconds;
    const exceedsShots = prospective.length > maxShots;
    const canPack = model.multi_shot === true || scene.camera_plan?.take_type === 'one_take' || prospective.length === 1;
    if (bucket.length && (exceedsRuntime || exceedsShots || !canPack)) flush();
    bucket.push(beat);
    const currentDuration = Number((beat.end_seconds - bucket[0].start_seconds).toFixed(3));
    if (exceedsRuntime || exceedsShots || !canPack) {
      // The previous bucket was flushed, so the current beat starts a fresh segment.
    }
    if (exactDurations?.length && !durationIsSupported(currentDuration)) {
      const canGrow = model.multi_keyframe === true && currentDuration < Math.max(...exactDurations);
      if (!canGrow) {
        flush();
        blocked.push({ shot_id: shotId, duration_seconds: duration, reason: `o modelo exige duração exata (${exactDurations.join(', ')}s); o plano narrativo não será esticado ou cortado` });
      }
    }
  }
  flush();

  for (const segment of segments) {
    if (!durationIsSupported(segment.duration_seconds)) {
      blocked.push({
        segment_id: segment.id,
        shot_ids: segment.shot_ids,
        duration_seconds: segment.duration_seconds,
        reason: exactDurations?.length
          ? `duração do segmento não pertence ao conjunto permitido: ${exactDurations.join(', ')}s`
          : `duração fora do intervalo ${minSeconds}-${maxSeconds || 'dependente da referência'}s`,
      });
    }
  }
  if (!maxSeconds) blocked.push({ reason: 'modelo depende da duração do vídeo de referência; duração de saída não pode ser determinada nesta etapa' });

  const contiguous = beats.every((beat, index) => index === 0 || beat.start_seconds === beats[index - 1].end_seconds);
  if (!contiguous) blocked.push({ reason: 'há lacunas ou sobreposições entre os planos; a sequência não pode ser compilada com segurança' });
  const runtime = Number(scene.runtime_seconds || 0);
  const plannedRuntime = segments.reduce((sum, segment) => sum + segment.duration_seconds, 0);
  if (Math.abs(plannedRuntime - runtime) > 0.001) blocked.push({ reason: `a sequência planejada cobre ${plannedRuntime}s, mas a cena exige ${runtime}s` });

  return {
    system: 'LYSGLU SEQUENCE PLANNER',
    schema_version: '1.0.0',
    scene_id: scene.scene_id,
    model_id: model.id,
    model_name: model.name,
    fps,
    runtime_seconds: runtime,
    compatible: blocked.length === 0 && segments.length > 0,
    status: blocked.length === 0 ? 'plan_ready_for_review' : 'blocked_needs_director_review',
    segmentation_policy: 'narrative_beat_boundaries_only',
    auto_cut_inside_shot: false,
    segments,
    blocked,
    execution_policy: {
      automatic_submit: false,
      sequence_runner_available: false,
      next_segment_requires_approved_previous_output: true,
      owner_approval_required: true,
    },
  };
}

export function directorSystemReport(scene) {
  const canon = validateCanon(scene);
  const graph = validateShotGraph(scene);
  const prompts = compilePromptPack(scene);
  const routing = routeScene(scene);
  return {
    canon: { ok: canon.ok, errors: canon.errors, manifest: canon.manifest },
    shot_graph: { ok: graph.ok, errors: graph.errors, shot_count: graph.graph.shots.length, edge_count: graph.graph.edges.length, total_frames: graph.graph.total_frames },
    prompt_pack: { version: prompts.version, shot_count: prompts.shots.length, canon_fingerprint: prompts.canon_fingerprint },
    routing: { best_fit: routing.best_fit, required_capabilities: routing.required_capabilities, candidate_count: routing.candidates.length },
  };
}

export const MODEL_CAPABILITIES = modelCatalog.models;