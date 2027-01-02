import torch,gc,sys,time,os
from diffusers import Flux2KleinPipeline
M="the same athletic man in his late twenties with short dark hair, plain black t-shirt, black shorts, no logos"
ST="Wide vertical cinematic photograph. Subject is small, centered in the lower third, full body visible. Huge empty plain dark wall fills the upper two thirds. Single overhead spotlight cone with soft haze and a round pool of light on the floor. Minimal, black surroundings, deep shadows, photoreal, sharp, 35mm, no text, no logos. "
C=dict(r="Everything lit only by deep red-orange light, monochromatic red-orange.",w="Lit only by cool white light with navy blue shadows.",o="Everything lit only by warm amber orange light, monochromatic amber.",b="Everything lit only by deep royal blue light, monochromatic blue.")
P={
'roof':f"Wide vertical cinematic photograph, {M}, seen from behind, small, standing on a concrete rooftop edge with a gym bag at his feet, looking over a generic city skyline rising from thick morning fog, huge empty soft dawn sky filling the upper two thirds, peach horizon and slate blue sky, muted filmic color, photoreal, no text",
'eat':ST+f"{M} sits side-on at a small simple table eating from a bowl. "+C['r'],
'dead':ST+f"{M} front view, standing at the top of a barbell deadlift holding one loaded barbell with both hands at his thighs. "+C['w'],
'curl':ST+f"{M} sits on a flat gym bench doing a single dumbbell curl, side view. "+C['o'],
'squat':ST+f"{M} in a deep barbell back squat, barbell across his upper back, side view. "+C['b'],
'plate':ST+f"A small square table with one white plate of grilled chicken, rice and broccoli on it, {M} stands behind the table looking down at the plate. "+C['w'],
'phone':ST+f"{M} sits on a flat gym bench looking down at a smartphone in his hands, a dumbbell on the floor beside him. "+C['o'],
'push':ST+f"{M} at the top of a push-up on the floor, side view. "+C['r'],
'rope':ST+f"{M} standing, front view, wrapping his wrists, a kettlebell on the floor. "+C['b'],
'night':f"Wide vertical cinematic photograph, dark gym at night, black silhouette of {M} from behind sitting on a bench in the lower third, in front of huge floor to ceiling windows, glittering generic city lights at night outside, dark blue night sky filling the upper half, photoreal, no text",
'rain':f"Wide vertical cinematic photograph, {M} running toward camera, small in the lower third, on an empty wet street at night in heavy rain, one street lamp behind him making a cold blue backlight and glowing rain, huge dark empty sky above, wet reflections, photoreal, no text",
'hill':f"Wide vertical cinematic photograph, tiny silhouette of {M} running along the ridge of a bare hill, blazing low sun directly behind him, long shadow toward camera, huge smooth teal to gold gradient sky filling the upper two thirds, photoreal, no text",
}
if __name__=='__main__':
    names=sys.argv[1:] or list(P); os.makedirs('v2/im',exist_ok=True)
    pipe=Flux2KleinPipeline.from_pretrained('klein',transformer=None,vae=None,torch_dtype=torch.bfloat16)
    with torch.inference_mode(): E={n:pipe.encode_prompt(prompt=P[n])[0] for n in names}
    del pipe;gc.collect()
    pipe=Flux2KleinPipeline.from_pretrained('klein',text_encoder=None,tokenizer=None,torch_dtype=torch.bfloat16)
    for n in names:
        t=time.time();s=int(os.environ.get('SEED',7))
        im=pipe(prompt_embeds=E[n],height=1344,width=768,num_inference_steps=4,guidance_scale=1.0,generator=torch.Generator().manual_seed(s)).images[0]
        im.save(f'v2/im/{n}_{s}.png');print('IMG',n,round(time.time()-t),flush=True)
