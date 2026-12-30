// Short synthesized sounds, so there are no audio files to ship.
let ctx;
function blip(frequency, seconds, volume, type) {
  ctx ||= new AudioContext();
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.value = frequency;
  gain.gain.setValueAtTime(volume, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + seconds);
  osc.connect(gain).connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + seconds);
}
export function play(kind, { sound, volume }) {
  if (sound === 'off' || !volume) return;
  if (kind === 'right' && sound === 'all') blip(1500, 0.03, volume * 0.15, 'triangle');
  if (kind === 'wrong') blip(170, 0.12, volume * 0.35, 'square');
  if (kind === 'done') [523, 659, 784].forEach((f, i) => setTimeout(() => blip(f, 0.25, volume * 0.25, 'triangle'), i * 90));
}
