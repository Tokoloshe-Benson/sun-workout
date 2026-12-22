// 聲音、螢幕常亮、安裝狀態。全部允許失敗，失敗不影響訓練。
export const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
export const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const inAppBrowser = () => /Line\/|FBAN|FBAV|Instagram|Threads|Barcelona/i.test(navigator.userAgent);
let ctx;
export async function unlockAudio() { try { ctx ??= new (globalThis.AudioContext || webkitAudioContext)(); if (ctx.state !== 'running') await ctx.resume(); } catch {} }
export async function beep(times = 2) {
  try { await unlockAudio(); if (ctx?.state !== 'running') return;
    for (let i = 0; i < times; i++) { const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + i * .28; o.frequency.value = 880; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.4, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + .2); o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + .22); }
  } catch {}
}
let lock, want = false;
export async function keepAwake(on) { want = on; try { if (!on) { await lock?.release(); lock = null; } else if (document.visibilityState === 'visible' && (!lock || lock.released)) lock = await navigator.wakeLock?.request('screen'); } catch {} }
document.addEventListener('visibilitychange', () => { if (want && document.visibilityState === 'visible') keepAwake(true); });
