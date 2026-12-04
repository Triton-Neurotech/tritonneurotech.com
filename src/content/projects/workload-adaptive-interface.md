---
title: EEG Workload-Adaptive Control Interface
year: "2026–27"
status: active
kind: build
tracks: [EEG, ML, Hardware]
summary: "A miniature car that reads the driver’s mental workload from EEG and takes on more of the driving when they’re overloaded."
team: [Shreyas Rajesh (Software lead), Shakil Musthafa (Hardware lead)]
image: ./images/workload-model.png
---

## Why it matters

Complex driving raises cognitive demand. The team is testing whether a passive BCI can detect those changes in workload and support safer, more adaptive driving. The idea comes from studies that use EEG to detect when air traffic controllers are overloaded and adjust their interface automatically.

## How it works

A driver uses a real steering wheel and pedals to drive a partially autonomous miniature car. EEG decides how much help the car's autonomy gives.

- **Cockpit:** steering wheel, pedals, an Arduino UNO R4 and a laptop.
- **Car:** an RC-style car with onboard processing, steering and throttle control, and sensors.
- **Headset:** an 8-channel NeuroPawn EEG headset to measure workload.
- **Safety:** planned obstacle sensing, limits on how much control the car can take, and an independent stop.

## Progress this fall

1. **Learning the signal.** Studied frontal theta and posterior alpha, the EEG rhythms linked to workload. Practiced bandpass filtering, power spectra and band power on synthetic and real EEG.
2. **A first classifier.** Built a beginner logistic-regression workflow on synthetic EEG features.
3. **Recording real EEG.** Connected the NeuroPawn Knight Board through BrainFlow, recorded all 8 channels and worked through signal-quality issues.
4. **Designing the task.** Designed easy and hard driving trials, with repeatable conditions, labels and timing.

## What's next

1. **EEG.** Collect repeatable easy/hard driving trials, improve signal quality, train logistic regression on theta/alpha features and compare other classifiers.
2. **Car and cockpit.** Finalize the car, build the steering and pedal controls, and add independent safety stops.
3. **Connecting them.** Agree on workload messages and assistance logic, test with simulated EEG, then feed real NeuroPawn predictions to the car.
4. **Participant trials.** Validate workload predictions, driving behavior, response latency and fail-safes.

## How we'll measure it

- Collisions
- Completion time
- Missed warnings
- Unnecessary automation switches
- EEG workload detection compared with behavioral measures like reaction time
