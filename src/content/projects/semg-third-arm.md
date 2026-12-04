---
title: sEMG Supernumerary Robotic Arm
year: "2026–27"
status: active
kind: build
tracks: [EMG, ML, Hardware]
summary: "Reconstructing a continuous 3D hand pose from forearm sEMG, then using it to drive an extra robotic limb worn alongside your own two."
team: [Vilem Olmstead (Software lead), Aaran Kyros (Hardware lead)]
image: ./images/third-arm-neural-band-pcb.jpg
---

## The idea

This project builds on the EMG-to-hand-pose work from last year's ASL, prosthetics and piano teams. The question: using MindRove EMG sensors placed away from the wrist, can we reconstruct a continuous 3D hand pose, rather than only classifying a small set of gestures?

The team will then use that control for a third limb: an extra robotic arm worn alongside your own two, rather than only a replacement prosthetic. For background, see this [research paper on supernumerary robotic limbs](https://dl.acm.org/doi/10.1145/3544548.3581184).

## What the team will do

- Collect synchronized EMG and hand-pose data
- Train models that reconstruct individual joint angles from EMG
- Test how well they hold up across recording sessions and electrode placements

Later this year or in 2027–28, this can grow into real-time control of a fully dynamic prosthetic hand.

## How we'll measure it

- Dropped or crushed objects
- Grip-force error
- Task completion time
- Performance without visual feedback
- Discrete versus proportional EMG control
