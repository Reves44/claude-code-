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

## Color grading order (always)
1. Fix exposure first. The owner's night clips are very dark: brighten BEFORE the LUT or they turn black.
2. Balance the color.
3. Apply the LUT.
4. Clarity, then sharpness.
5. Soft highlight glow, vignette, fine grain last.
6. Shadows near black but tinted with the light color. Highlights roll off softly, never pure flat white.
Grade still images the same way.

## Showing the app
- Use the real app recording on a phone under the spotlight (`code/phone.py`), never invented screens.
- Skip any part of a recording that shows emails or member names.

## Checks before sending
- Extra limbs or odd hands in generated scenes. Words covering faces. Words too hidden to read.
- Word timing against the vocal (`code/words.py`).
- Nothing copied from the reference videos: original song, scenes and words.

## Code
`eng.py` grading, text and finishing; `scene.py` spotlight shots; `phone.py` app shots; `fitlut.py` learns a grade from a before/after video;
`mask.py` cutouts so words sit behind people; `gen.py` scene prompts (FLUX.2 klein 4B, Apache 2.0); `words.py` lyric timing.
Songs: ACE-Step 1.5 XL Turbo (MIT). Paths in the code are relative to a working folder holding `v2/`, `fonts/` and `media/`.
