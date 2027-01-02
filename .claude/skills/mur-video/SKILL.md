---
name: mur-video
description: Playbook for making MUR Nutrition hype videos, Reels and graded images. Use whenever asked to make, edit or color grade a video or image for MUR Nutrition. Holds the editing styles, color grades (LUTs) and code learned from the owner's reference videos.
---

# MUR Nutrition video playbook

Learned by studying, frame by frame, the Reels the owner sent as examples of what they like.
The owner rejected the first hype video (fast cuts, heavy all-caps type, many effects, AI gym clips).
Do NOT go back to that style. Use the styles below.

## Style 1: Spotlight lyric video (kanebtlr, "new year new me")
- One word of the song per shot, cut exactly when that word is sung (about 0.2-0.3 s each). The last word of a line holds 1-2 s.
- One small person in the lower third, huge empty space above for the word.
- The word is giant, lowercase, tight-tracked bold sans (Inter Tight Bold, tracking -0.055), and sits BEHIND the person.
- Words arrive with a quick blur-to-sharp fade over about 5 frames. No bouncing, shaking or flashing.
- Key words switch to an elegant script font (Pinyon Script), mixed with small sans words.
- Each shot has ONE light color: red, amber, cool white or royal blue, from one overhead spotlight with haze and a pool of light on the floor. Color changes on the cut.
- The word is tinted to match the light, brighter in the middle and dimmer at the edges, with a soft glow.
- Spotlight shots are broken up by wide "epic" shots: rooftop at dawn, city window at night, sunrise ridge.
- The camera barely moves: a slow push-in only. 24 fps.

## Style 2: Real-life lyric montage (kanebtlr, "bags been secured")
- Starts with spotlight-style shots, then real clips of a real person, one per word.
- Small white tight sans word in the center, sometimes a script word beside it ("I feel no *Pressure*").
- Every clip shares one grade: lifted soft contrast, teal-leaning shadows, warm skin. Hold the final shot.

## Style 3: Gym color grading (varuns.mov, two tutorials)
Settings shown on screen:

| Setting | Teal look | Black gold look |
|---|---|---|
| Saturation | +10 | +10 |
| Shadows | +11 | -10 |
| Highlights | +10 | +10 |
| Clarity | +20 | +25 |
| Sharpness | +50 | +50 |
| Vignette | +15 | +10 |
| Filter | Hasselblad 2 at 50 | Black gold |

- `luts/gym_teal.cube` and `luts/black_gold.cube` were fitted from the before/after frames. They load in CapCut, Premiere and DaVinci Resolve.
- Black gold is the best match for MUR: shadows go teal-black, yellow turns orange (the brand color), whites stay clean.

## Style 4: Five viral effects (simon__saad, "5 viral effects")
All are ready-made functions in `code/fx.py`. Timings are at 24 fps.
1. **Grid reveal** (`grid_reveal`): a full-frame shot is split 3x3 by thin black lines. Cells flip one by one, in random order, to new clips. Each cell flashes white for 1 frame first, a new one every 1-2 frames. The title sits in the middle cell.
2. **Glowing object** (`glow`): cut out one product or food item, blur the background and add a hot halo (white core, orange edge, blue toward the top). Frame 1 is a white shape, then the object is black-and-white on a brand-color background, then it snaps to full color around frame 6. One word on each side.
3. **Retro VHS look** (`vhs`): faded purple-black shadows, cream highlights, soft detail, color bleeding sideways, faint scan lines. Brighten dark clips first.
4. **Background swap** (`bgswap`): one object stays in the same place and grows slowly while the background changes every 2 frames, about 10 backgrounds.
5. **Transitions**: grid (`t_grid`, 6 frames, 3 white squares per frame), flash (`t_flash`, 4 frames), whip (`t_whip`, sideways smear), glitch (`t_glitch`, 3-4 frames of pixel smear and color split).
- Bonus: the title sits behind the person, and the person flashes as a white silhouette (`silhouette`) just before the cut.
- Small camera-style labels in the corners tie the shots together.
- Use effects on the musical hits only. Keep full-screen flashes to 3 per second or fewer, for photosensitive viewers.

## Color grading order (always)
1. Fix exposure first. The owner's night clips are very dark: brighten BEFORE the LUT or they turn black.
2. Balance the color.
3. Apply the LUT.
4. Clarity, then sharpness.
5. Soft highlight glow, vignette, fine grain last.
6. Shadows near black but tinted with the light color. Highlights roll off softly, never pure flat white.
7. Food gets a gentler grade: full-strength teal LUTs turn salad greens blue. Blend the LUT at about 35% and keep greens green.

Grade still images the same way.

## Showing the app
- Use the real app recording on a phone under the spotlight (`code/phone.py`), never invented screens.
- Skip any part of a recording that shows emails or member names.

## Checks before sending
- Extra limbs or odd hands in generated scenes. Words covering faces. Words too hidden to read.
- Word timing against the vocal (`code/words.py`).
- Nothing copied from the reference videos: original song, scenes and words.

## Code
`eng.py` grading, text and finishing; `scene.py` spotlight shots; `phone.py` app shots; `fx.py` the five effects and transitions; `fitlut.py` learns a grade from a before/after video;
`mask.py` cutouts so words sit behind people; `gen.py` scene prompts (FLUX.2 klein 4B, Apache 2.0); `words.py` lyric timing.
Songs: ACE-Step 1.5 XL Turbo (MIT). Paths in the code are relative to a working folder holding `v2/`, `fonts/` and `media/`.

## Finished example: "I Eat, I Lift" (25 s)
`mur-hype-video/v2-i-eat-i-lift/`. Chorus 1 is Style 1, chorus 2 is the five effects with the Style 3 grades. `code/plan.py` is its full shot list; copy it as the starting point. Reusable spotlight scenes are in `scenes/`.

Lessons from making it:
- The brand is spelled **MUR Nutrition**. Some older AI clips misspell it on phone screens (g02 around 3 s, the opening of g03, g20, g21), so check every clip that shows text.
- Never use footage or people from reference videos, only their techniques.
- Preview one still per shot before the full render. Look for script words running off the edge, words hidden behind heads, and clips that cut to another scene.
- Words shorter than about 8 frames need a 2-frame reveal or they never get sharp.
- Generate several song takes, transcribe each without giving the lyrics, and keep the clearest.
