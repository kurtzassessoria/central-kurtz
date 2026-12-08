// Alarme sonoro do timer (Web Audio, sem arquivo de som). O navegador só libera áudio depois de um clique,
// então desbloquearAudio() é chamado ao iniciar o timer e no primeiro clique em qualquer lugar da Central.
let ac = null, id = null, t0 = 0;
export function desbloquearAudio() {
  try { const C = window.AudioContext || window.webkitAudioContext; if (!C) return; if (!ac) ac = new C(); if (ac.state === 'suspended') ac.resume(); } catch {}
}
function bipes() {
  if (!ac) return; const agora = ac.currentTime;
  [0, .22, .44, .66].forEach((d, i) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'square'; o.frequency.value = i % 2 ? 988 : 784; o.connect(g); g.connect(ac.destination);
    g.gain.setValueAtTime(0, agora + d); g.gain.linearRampToValueAtTime(.22, agora + d + .02); g.gain.linearRampToValueAtTime(0, agora + d + .17); o.start(agora + d); o.stop(agora + d + .18); });
}
export const tocando = () => id != null;
export function tocarAlarme(maxSeg = 120) {
  if (id != null) return; desbloquearAudio(); t0 = Date.now(); bipes(); try { navigator.vibrate?.([300, 150, 300, 150, 300]); } catch {}
  id = setInterval(() => { if (Date.now() - t0 > maxSeg * 1000) return pararAlarme(); desbloquearAudio(); bipes(); }, 1400);
}
export function pararAlarme() { if (id != null) clearInterval(id); id = null; try { navigator.vibrate?.(0); } catch {} }
export function pedirNotificacao() { try { if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission(); } catch {} }
export function notificar(titulo, corpo) { try { if ('Notification' in window && Notification.permission === 'granted') new Notification(titulo, { body: corpo, tag: 'tempo-kurtz', requireInteraction: true }); } catch {} }
