// Babylon's WebGL compile notification identifies the engine, not the Effect.
const RECENT_EFFECTS = 12;

function short(value, limit) {
  if (typeof value !== 'string') return null;
  return value.length > limit ? value.slice(0, limit) + '…' : value;
}

function effectName(effect) {
  const name = effect.name;
  if (typeof name === 'string') return short(name, 80);
  const vertex = short(name?.vertex ?? name?.vertexElement, 80);
  const fragment = short(name?.fragment ?? name?.fragmentElement, 80);
  if (vertex || fragment) return short(vertex && fragment ? vertex + ' / ' + fragment : vertex || fragment, 80);
  // A material written from source text has no name to give (plains stream water, painted sky).
  return name && (name.vertexSource || name.fragmentSource) ? 'source' : null;
}

// 2026-12-05: the first 160 characters of a program's defines were the same boilerplate for every pbr
// program (MATERIALPLUGIN_n ...), and nothing said whose it was. The telling words come first now, and
// the first meshes drawn with the new program are named (mesh | material | class). The scene is walked
// only on a frame in which a program was born.
const TELLING = /PLUGIN|MOONFOREST|INSTANCES|THIN|BONE_INFLUENCERS [1-9]|MORPHTARGETS\b|ALPHATEST\b|ALPHABLEND|VERTEXCOLOR|CLIPPLANE|BILLBOARD|UNLIT|SHADOW|LIGHT[0-9]\b|FOG\b|EMISSIVE\b|BUMP\b|REFLECTION\b/;
function telling(defines) {
  if (typeof defines !== 'string') return null;
  const words = [];
  for (const line of defines.split('\n')) {
    const word = line.startsWith('#define ') ? line.slice(8) : line;
    if (word && TELLING.test(word)) words.push(word);
  }
  return words.length ? words.join(' ') : defines;
}
function ownersOf(scene, effect) {
  const meshes = scene?.meshes;
  if (!meshes) return null;
  const found = [];
  for (let i = 0; i < meshes.length && found.length < 3; i++) {
    const mesh = meshes[i], material = mesh.material;
    let uses = false;
    try {
      uses = material?.getEffect?.() === effect;
      const subMeshes = mesh.subMeshes;
      if (!uses && subMeshes) for (let j = 0; j < subMeshes.length; j++) if (subMeshes[j].effect === effect) { uses = true; break; }
    } catch { uses = false; }
    if (uses) found.push(short(String(mesh.name), 48) + ' | ' + short(String(material?.name ?? ''), 40) + ' | ' + (material?.getClassName?.() ?? ''));
  }
  return found.length ? found : null;
}

export function createShaderBirthWatch(getEngine, now = () => performance.now(), getScene = () => null) {
  let engine = null, observer = null, disposeObserver = null, seen = null;
  let inFrame = false, frameAttempts = 0, betweenAttempts = 0, pendingBetween = 0;
  const recent = [];

  function pause() {
    engine?.onBeforeShaderCompilationObservable?.remove(observer);
    engine?.onDisposeObservable?.remove(disposeObserver);
    engine = observer = disposeObserver = seen = null;
    inFrame = false;
    frameAttempts = betweenAttempts = pendingBetween = 0;
    recent.length = 0;
  }

  function onAttempt() {
    if (inFrame) frameAttempts++;
    else pendingBetween++;
  }

  function observeEffects(baseline) {
    const effects = engine?._compiledEffects;
    if (!effects) return;
    let observedAtMs;
    for (const key in effects) {
      const effect = effects[key];
      if (!effect || typeof effect !== 'object' || seen.has(effect)) continue;
      seen.add(effect);
      if (baseline) continue;
      observedAtMs ??= Math.round(now());
      if (recent.length === RECENT_EFFECTS) recent.shift();
      recent.push({observedAtMs, shader: effectName(effect), defines: short(telling(effect.defines), 160), owners: ownersOf(getScene(), effect)});
    }
  }

  return {
    beginFrame(firstCollectedFrame = false) {
      const next = getEngine();
      if (next !== engine || firstCollectedFrame) {
        pause();
        if (!next?.onBeforeShaderCompilationObservable) return;
        engine = next;
        seen = new WeakSet();
        observeEffects(true);
        observer = engine.onBeforeShaderCompilationObservable.add(onAttempt);
        disposeObserver = engine.onDisposeObservable?.add(pause);
      }
      frameAttempts = 0;
      betweenAttempts = pendingBetween;
      pendingBetween = 0;
      inFrame = true;
    },
    endFrame() {
      inFrame = false;
      if (frameAttempts || betweenAttempts) observeEffects(false);
    },
    get frameAttempts() { return frameAttempts; },
    get betweenAttempts() { return betweenAttempts; },
    recentEffects() { return recent.map(entry => ({...entry})); },
    pause,
  };
}
