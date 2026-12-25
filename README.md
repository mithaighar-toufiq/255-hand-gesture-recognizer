# 255 Hand Gesture Recognizer Lab - AI

Built by MITHAIGHAR TOUFIQ

An interactive lab for learning how hand gesture recognition works after the
detection step. You set each finger extended or folded on a simulated hand
skeleton, and a plain rule table classifies the finger pattern and runs the
mapped action on a mock media-player stage.

## How to run

Open `index.html` in any modern browser. It works offline from `file://`.
No build step, no server, no network calls, no external assets.

Files: `index.html`, `style.css`, `script.js`, `README.md`.

## Features

- Simulated hand skeleton drawn as inline SVG: 21 landmarks (1 wrist point
  plus 4 points per finger), the same layout real hand-tracking models output.
  Extended fingers are highlighted; folded fingers curl toward the palm.
- Finger toggles for thumb, index, middle, ring and pinky, with the live
  0/1 finger pattern shown.
- Rule-based classification of 13 named gestures: Fist, Open Palm, Thumbs Up,
  Peace, Pointing, Rock On, Three Fingers, Four Fingers, L Shape, Shaka,
  I Love You, Pinky Only and Middle Only (deliberately mapped to no action).
- Unknown combinations are reported honestly as unknown, with the nearest
  known gesture and how many fingers differ (Hamming distance).
- Preset buttons for every gesture in the rule table.
- Action stage: a mock media player with slides, playback state, volume,
  mute and a cursor dot. Each gesture drives a real state change, for example
  Thumbs Up raises the volume and Peace moves to the next slide.
- Gesture challenge: a target gesture is named, you set the fingers yourself
  and check. Score, streak and best streak persist on the device.
- Recognition history with timestamps, persisted on the device, clearable.
- Optional camera preview button using `getUserMedia`, fully guarded with a
  plain-language fallback message when unavailable or denied.

## How it works

1. Each finger is a boolean: extended (1) or folded (0). Five booleans make
   a pattern such as `01100`.
2. `classify()` looks the pattern up in the rule table. Exact matches return
   the gesture name, description and mapped action.
3. Non-matches compute the Hamming distance to every known pattern and report
   the nearest one instead of pretending to recognize something.
4. `applyAction()` is a pure state transition for the stage: it takes the
   current stage state and an action id and returns the next state, with
   volume clamped to 0-100 and slide index clamped to the slide range.
5. Finger state, history and challenge score are saved in `localStorage`
   inside try/catch, so the page still works where storage is blocked.

## Honest limits

- This is NOT real computer vision and NOT deep learning. No model runs in
  this page, and there is no accuracy percentage - claiming one would be fake.
- Real systems (for example MediaPipe Hands) use a trained neural network to
  detect the 21 landmarks from camera frames. That detection step is the hard
  part, and it is simulated here by your finger toggles.
- The optional camera button shows a preview only. No detection runs on the
  camera feed, nothing is recorded, and nothing leaves the device. Most
  browsers only allow camera access on https or localhost, so opening the
  file directly may block the preview - the lab itself works regardless.
- The rule table only knows 13 patterns out of 32 possible combinations, and
  real gestures also depend on hand orientation and movement, which a static
  finger pattern cannot capture.
