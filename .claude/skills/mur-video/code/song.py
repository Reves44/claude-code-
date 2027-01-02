import torch,time,soundfile as sf
from diffusers import AceStepPipeline
pipe=AceStepPipeline.from_pretrained('xl',torch_dtype=torch.bfloat16);pipe.vae.to(torch.float32)
d=pipe.vae.decode;pipe.vae.decode=lambda z,*a,**k:d(z.float(),*a,**k)
A="""I eat, I train
Every rep, every plate, I'm tracking my gains
I eat, I train
You can sleep on me, I'm up in the rain"""
B="""I eat, I lift
Every rep, every plate, I'm tracking it
I eat, I lift
You can sleep on me, I don't ever quit"""
P="Modern melodic rap hook, confident young male vocal, very clear crisp diction, every word pronounced cleanly, vocal loud and dry and up front, light autotune, catchy and motivational, warm moody synth pads, deep 808, crisp trap hats, cinematic, vocals start immediately"
for n,L,seed in(('b',B,21),('a',A,21),('b',B,22),('a',A,13),('b',B,13),('a',A,24),('b',B,24)):
    t=time.time()
    with torch.inference_mode(): o=pipe(prompt=P,lyrics=f"[Chorus]\n{L}\n\n[Chorus]\n{L}",audio_duration=24.0,bpm=90,keyscale='A minor',timesignature='4',generator=torch.Generator().manual_seed(seed))
    sf.write(f'v2/n{n}{seed}.wav',o.audios[0].T.float().cpu().numpy(),pipe.sample_rate);print(n,seed,round(time.time()-t),flush=True)
