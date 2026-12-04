---
title: sEMG Soft-Exosuit for Hand Rehab and Learning
year: "2026–27"
status: active
kind: build
tracks: [EMG, ML, Hardware]
summary: A low-cost soft glove that helps the hand open and close, triggered in real time by muscle signals from a forearm armband.
team: [Tristan Lee (Software lead), Hriday Somaiya (Hardware lead)]
image: ./images/exosuit-model.png
gallery:
  - src: ./images/exosuit-bellow-cad.png
    caption: One of the TPU bellow designs for the fingers.
    fit: contain
  - src: ./images/exosuit-bellow-strip.png
    caption: A full-finger bellow strip in CAD.
    fit: contain
  - src: ../../designs/blueprint/img/drive/project-2026-emg-data-review.jpg
    caption: Reviewing recorded EMG data at a workday.
  - src: ./images/exosuit-band-live.jpg
    caption: Testing live gesture detection with the armband.
---

## Why it matters

Rigid, motor-driven exoskeletons are expensive and heavy. A soft glove built from low-cost parts could help with stroke rehabilitation, and the same system could help people learn new movements (see [Human Operator](https://humanoperator.org/) for that idea).

## How it works

An armband on the forearm records sEMG. A microcontroller on the arm classifies the signal, so the glove works without a laptop. When it detects that the wearer is trying to move, it drives the glove to help.

The glove uses TPU bellows along the fingers. They add gentle resistance as the hand closes and assist as it opens.

1. **Sense.** The armband records sEMG from the forearm.
2. **Classify.** Signal processing detects the intended movement.
3. **Control.** The onboard microcontroller turns that intent into actuator commands.
4. **Assist.** The glove helps the fingers move.

## Progress this fall

### Hardware

- Designing and comparing TPU bellow designs, and testing which TPU types survive repeated finger movement
- Prototyping two actuation options, pneumatics and servos, to pick one
- Choosing components from datasheets, and testing an Arduino Uno Q with the Meta Neural Band

### Software: four workdays, from Arduino to real muscle data

1. **Oct 31 · Arduino basics.** Came to build a traffic light, left with Pong and Snake running on sensors and a joystick.
2. **Nov 7 · EMG 101.** A live EMG band demo, then filtering and the ML models we could use.
3. **Nov 14 · Fist detector.** Filtered fist recordings and trained classifiers. 94% accuracy, but the model learned the recording, not the gesture.
4. **Nov 21 · A fair dataset.** Recorded five teammates on a Meta Neural Band in one sitting, with every moment labeled.

> Biggest lesson so far: a high score means nothing if the test is unfair. Every model is now tested on rounds it has never seen.

The team also built an app that teaches the band to read your hand: a live fit check of all 8 channels, guided recording of 5 hand and wrist movements, training, and live prediction.

## What's next

1. **Mechanical design.** Finalize the bellows and finger supports in CAD and start TPU fabrication.
2. **Actuation.** Choose pneumatics or servos and test tendon routing and finger movement.
3. **Wireless.** Connect the Meta armband to the onboard processor.
4. **EMG model.** Train the real-time finger-movement classifier.
5. **Integration.** Bring together the microcontroller, motor control and feedback sensors.
6. **System testing.** Make sure the full glove is reliable and responsive.

## How we'll measure it

- Intent detection accuracy (movement intended versus not)
- Range of motion with and without assistance
- Delay between the muscle signal and the glove moving
- Comfort and wearability feedback from volunteers
- Cost per unit

## Further reading

- [Soft robotic hand exoskeleton with enhanced PneuNet-type pneumatic actuators for rehabilitation and movement assistance](https://onlinelibrary.wiley.com/doi/10.1155/2024/5815358)
- [Scientists develop soft robotic exosuit to aid wrist movement](https://knowridge.com/2025/03/scientists-develop-soft-robotic-exosuit-to-aid-wrist-movement/)
