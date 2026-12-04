---
title: sEMG Supernumerary Robotic Arm
year: "2026–27"
status: active
kind: build
tracks: [EMG, ML, Hardware]
summary: "Reading a full 3D hand pose from forearm muscle signals, then using it to drive an extra robotic arm worn alongside your own two."
team: [Vilem Olmstead (Software lead), Aaran Kyros (Hardware lead)]
image: ./images/third-arm-model.png
gallery:
  - src: ../../designs/blueprint/img/drive/project-2026-camera-rig-finished.jpg
    caption: The finished camera rig, built to film the hand from four angles.
  - src: ./images/third-arm-rig-build.jpg
    caption: Assembling the wooden frame.
    position: 50% 15%
  - src: ./images/third-arm-band-pcb-render.png
    caption: The team’s own 8-channel EMG band, designed in KiCad.
  - src: ./images/third-arm-band-pcb-layout.png
    caption: Its 4-layer, 45 × 25 mm board layout.
---

## Why it matters

A third arm lets someone do tasks they couldn't manage with two hands alone. This project builds on the EMG-to-hand work from last year's ASL, prosthetic and piano teams, but goes further: instead of picking from a handful of gestures, it reconstructs a continuous 3D hand pose. For background, see this [research paper on supernumerary robotic limbs](https://dl.acm.org/doi/10.1145/3544548.3581184).

## How it works

Surface EMG electrodes on the forearm pick up the electrical activity of the muscles that move the hand. The team's model follows equilibrium-point motor control theory, where the brain sets a target position and stiffness for the hand:

- **Position** comes from reciprocal activation: flexor minus extensor.
- **Stiffness** comes from co-contraction: flexor plus extensor.

Decoding both, not just the pose, is what makes it possible to grip an object firmly or gently.

## Progress this fall

1. **Camera rig.** A wooden frame with aluminum extrusions, so four iPhone cameras can move in two dimensions and see the hand and forearm without obstruction. 3D-printed pivots hold the cameras.
2. **Our own EMG band.** An 8-channel front end (TI ADS1298, 24-bit, 2 kHz) on a XIAO nRF52840 that streams over Bluetooth LE, with a 9-axis IMU and magnetometer, on a 4-layer 45 × 25 mm board.
3. **EMG-to-pose pipeline.** EMG streams in through RawMeta. Camera, AirPods IMU and EMG data are synced to one clock with LSL. MediaPipe motion tracking on the camera footage gives the "ground truth" hand pose that the decoder learns to predict.

## What's next

1. **Stiffness rig.** A test bench, inspired by Shi et al. (2020), that treats muscles like springs to measure stiffness directly.
2. **EMG to stiffness.** Decode stiffness alongside pose.
3. **Robot hand.** Separate flexor and extensor tendons, so the hand can reproduce both pose and stiffness.
4. **Robotic arm control.** Drive the third arm from the decoded signals.

## How we'll measure it

- Dropped or crushed objects
- Grip-force error
- Task completion time
- Performance without visual feedback
- Discrete versus proportional EMG control
