// The recorded soundtrack and the player that fits it to the fight. A track is one or several stems of the same length that loop together;
// how loud each stem is follows the game. Changes of track and the short stingers wait for the next bar or beat, so nothing lands across the music.
// Plain Web Audio, no library. The same file is loaded by the game, by the listening page and by the tests in Node.
const MUSIC = (function () {
  const clamp01 = (x) => Math.min(1, Math.max(0, x)), smooth = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };
  /**
   * How loud each layer is. The night is always there; the beat comes in as soon as anything stirs; the shamisen and the drums of the fight
   * come in when it is a fight; the overload layer is only for the overload.
   */
  function layerGains(intensity, overload) {
    const i = clamp01(intensity);
    return { main: 1, base: 1, pulse: smooth((i - 0.08) / 0.27), combat: smooth((i - 0.5) / 0.3), overload: overload ? 1 : 0 };
  }
  /**
   * How hot the game is, 0..1. alive: how much is still standing against him (a count, heavy ones count for more);
   * sinceFight: seconds since a blow last landed either way; flame: the blade's own meter.
   */
  function intensity(g) {
    const alive = clamp01((g.alive || 0) / 6), recent = clamp01(1 - (g.sinceFight == null ? 99 : g.sinceFight) / 6);
    return clamp01((alive > 0 ? 0.2 : 0) + 0.5 * alive + 0.3 * recent + 0.2 * clamp01(g.flame || 0));
  }
  /** The first line of the grid (bars or beats counted from `start`) that is at least `lead` seconds away. With no grid: as soon as possible. */
  function nextBoundary(now, start, unit, lead) {
    lead = lead == null ? 0.06 : lead;
    if (start == null || !(unit > 0)) return now + lead;
    return start + Math.max(0, Math.ceil((now + lead - start) / unit - 1e-9)) * unit;
  }
  /** Which of the manifest's formats this browser will decode. AAC first: it is the one iOS is sure of. */
  function pickFormat(formats) {
    try {
      const a = document.createElement('audio');
      if (formats.indexOf('m4a') >= 0 && a.canPlayType('audio/mp4; codecs="mp4a.40.2"')) return 'm4a';
      if (formats.indexOf('ogg') >= 0 && a.canPlayType('audio/ogg; codecs="vorbis"')) return 'ogg';
    } catch (e) { /* no document: a test */ }
    return formats[0];
  }
  /**
   * A player. o: { ctx, out, manifest, url, load } — `out` is the node the music goes to (its gain is the music volume of the settings),
   * `load(file)` may replace the fetch-and-decode, for tests.
   */
  function create(o) {
    const ctx = o.ctx, man = o.manifest, bar = man.bar, beat = man.beat, ext = o.ext || pickFormat(man.formats || ['m4a']);
    const duckNode = ctx.createGain(), tracksBus = ctx.createGain(), stingBus = ctx.createGain();
    tracksBus.connect(duckNode); duckNode.connect(o.out); stingBus.connect(o.out);
    const decode = (buf) => new Promise((ok, bad) => { const p = ctx.decodeAudioData(buf, ok, bad); if (p && p.catch) p.catch(bad); });
    const fetchFile = o.load || ((file) => fetch((o.url || '') + file + '.' + ext).then((r) => { if (!r.ok) throw new Error(file + ': ' + r.status); return r.arrayBuffer(); }).then(decode));
    const bufs = new Map(), loading = new Map(), stings = new Map(); // decoded tracks: only the one playing and the one expected next are kept
    let cur = null, want = null, next = null, level = 0, over = false, paused = false, serial = 0;
    function loadTrack(name) {
      if (bufs.has(name)) return Promise.resolve(bufs.get(name));
      if (loading.has(name)) return loading.get(name);
      const def = man.tracks[name], names = Object.keys(def.stems);
      const p = Promise.all(names.map((s) => fetchFile(def.stems[s]))).then((list) => {
        const set = {}; names.forEach((s, i) => { set[s] = list[i]; });
        loading.delete(name); if (name === want || name === next || (cur && cur.name === name)) bufs.set(name, set);
        return set;
      }, (e) => { loading.delete(name); throw e; });
      loading.set(name, p); return p;
    }
    function prune() { for (const k of Array.from(bufs.keys())) if (k !== want && k !== next && !(cur && cur.name === k)) bufs.delete(k); }
    function setGains(tr, when, quick) {
      const g = layerGains(level, over);
      for (const s of Object.keys(tr.gains)) {
        const v = g[s] == null ? 1 : g[s], node = tr.gains[s];
        if (quick) { node.gain.value = v; node.target = v; continue; }
        if (Math.abs((node.target == null ? -1 : node.target) - v) < 0.004) continue;
        // a layer comes in quicker than it leaves; the overload is quickest of all
        const tau = s === 'overload' ? (v > node.target ? 0.05 : 0.3) : v > node.target ? 0.25 : 0.9;
        node.gain.setTargetAtTime(v, when, tau); node.target = v;
      }
    }
    function startTrack(name, set, when) {
      const def = man.tracks[name], tr = { name, def, start: when, bus: ctx.createGain(), gains: {}, sources: [] };
      tr.bus.connect(tracksBus);
      for (const s of Object.keys(def.stems)) {
        const src = ctx.createBufferSource(), g = ctx.createGain();
        src.buffer = set[s]; src.loop = true; src.loopStart = def.loopStart; src.loopEnd = def.loopEnd;
        src.connect(g); g.connect(tr.bus); tr.gains[s] = g; tr.sources.push(src);
      }
      setGains(tr, when, true);
      for (const src of tr.sources) src.start(when, def.loopStart); // every stem from the same instant and the same place: they stay together to the sample
      return tr;
    }
    function endTrack(tr, when, fade) {
      tr.bus.gain.setValueAtTime(1, when); tr.bus.gain.linearRampToValueAtTime(0, when + fade);
      for (const src of tr.sources) { try { src.stop(when + fade + 0.05); } catch (e) { /* already stopped */ } }
      tr.ended = when;
    }
    /** Change to a track on the next bar line. null fades the music out. The same track again does nothing. */
    function play(name, opt) {
      if (name === want) return Promise.resolve(cur);
      want = name; const my = ++serial;
      if (name == null) { if (cur) { endTrack(cur, ctx.currentTime, (opt && opt.fade) || 1.2); cur = null; } prune(); return Promise.resolve(null); }
      if (!man.tracks[name]) return Promise.reject(new Error('no track ' + name));
      return loadTrack(name).then((set) => {
        if (my !== serial) return cur; // something else was asked for while this was loading
        bufs.set(name, set);
        const when = cur ? nextBoundary(ctx.currentTime, cur.start, bar) : ctx.currentTime + 0.08;
        if (cur) endTrack(cur, when - 0.03, (opt && opt.fade) || 0.4);
        cur = startTrack(name, set, when); prune();
        return cur;
      });
    }
    /** Get a track ready without playing it. Only one is kept waiting. */
    function preload(name) { if (!man.tracks[name] || name === next) return Promise.resolve(); next = name; prune(); return loadTrack(name).then(() => {}, () => {}); }
    function loadSting(name) {
      if (!stings.has(name)) stings.set(name, fetchFile(man.stingers[name].file));
      return stings.get(name);
    }
    /** A one-shot in the same key. quant: 'beat' (default), 'bar' or 'now'. Resolves with the time it was set for. */
    function stinger(name, quant) {
      if (!man.stingers[name]) return Promise.reject(new Error('no stinger ' + name));
      return loadSting(name).then((buf) => {
        const now = ctx.currentTime, when = quant === 'now' || !cur ? now + 0.03 : nextBoundary(now, cur.start, quant === 'bar' ? bar : beat, 0.03);
        const src = ctx.createBufferSource(); src.buffer = buf; src.connect(stingBus); src.start(when);
        return when;
      });
    }
    const api = {
      play, preload, stinger,
      preloadStingers() { return Promise.all(Object.keys(man.stingers).map((n) => loadSting(n).catch(() => null))); },
      /** 0..1 from the game; the layers follow with a fade. */
      setIntensity(x) { level = clamp01(x); if (cur) setGains(cur, ctx.currentTime); },
      setOverload(on) { on = !!on; if (on === over) return; over = on; if (cur) setGains(cur, ctx.currentTime); },
      /** Step back under a loud effect: down by `depth` at once, back over about half a second after `hold`. */
      duck(depth, hold) {
        const t = ctx.currentTime, g = duckNode.gain;
        if (g.cancelScheduledValues) g.cancelScheduledValues(t);
        g.setTargetAtTime(1 - clamp01(depth == null ? 0.5 : depth), t, 0.015); g.setTargetAtTime(1, t + (hold == null ? 0.35 : hold), 0.2);
      },
      /** The page went to the background: the clock of the audio stops, and with it every loop and everything already scheduled. */
      pause() { if (paused) return; paused = true; if (ctx.suspend) ctx.suspend(); },
      resume() { if (!paused) return; paused = false; if (ctx.resume) ctx.resume(); },
      /** Where the music is: for the game's tests and the listening page. */
      state() {
        const t = ctx.currentTime, on = cur && t >= cur.start;
        return { track: cur ? cur.name : null, want, next, paused, intensity: level, overload: over, start: cur ? cur.start : null, bar: on ? Math.floor((t - cur.start) / bar) % cur.def.bars : 0, beat: on ? Math.floor((t - cur.start) / beat) % 4 : 0, loaded: Array.from(bufs.keys()), gains: cur ? Object.fromEntries(Object.keys(cur.gains).map((s) => [s, cur.gains[s].target])) : {}, ext };
      },
      manifest: man,
    };
    return api;
  }
  /** Find the music next to the page and make a player for it. Resolves with null if there is none (the page opened as a file, say). */
  function open(o) {
    const bases = o.bases || ['music/', 'dist/music/'];
    const tryBase = (i) => (i >= bases.length ? Promise.resolve(null) : fetch(bases[i] + 'music.json').then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); }).then((manifest) => create(Object.assign({}, o, { manifest, url: bases[i] })), () => tryBase(i + 1)));
    try { return tryBase(0); } catch (e) { return Promise.resolve(null); }
  }
  return { layerGains, intensity, nextBoundary, pickFormat, create, open };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = MUSIC;
