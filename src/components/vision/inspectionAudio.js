export function startInspectionAudio(){
  if(typeof AudioContext!=='function')throw Error('Звук в этом браузере недоступен.');
  const context=new AudioContext();
  const gain=context.createGain();
  gain.gain.value=0;
  gain.connect(context.destination);
  const buffer=context.createBuffer(1,context.sampleRate,context.sampleRate);
  const samples=buffer.getChannelData(0);
  let energy=0;
  for(let index=0;index<samples.length;index++){
    const phase=2*Math.PI*index/context.sampleRate;
    const sample=.58*Math.sin(78*phase)+.28*Math.sin(117*phase)+.14*Math.sin(195*phase);
    samples[index]=sample;
    energy+=sample*sample;
  }
  const source=context.createBufferSource();
  source.buffer=buffer;
  source.loop=true;
  source.connect(gain);
  source.start();
  const rms=Math.sqrt(energy/samples.length);
  return {
    ready:context.resume(),
    update(distance){
      const amplitude=.075/(1+distance*distance*.72);
      gain.gain.setTargetAtTime(amplitude,context.currentTime,.045);
      return Math.min(100,Math.round(100*rms*amplitude/.036));
    },
    stop(){
      source.stop();
      void context.close();
    },
  };
}
