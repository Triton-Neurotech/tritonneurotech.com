---
title: Investigating Cheap EEG/EMG Systems
year: "2026–27"
status: active
kind: research
tracks: [EEG, EMG, ML]
summary: "How much can low-cost EEG really decode, and is it reading the brain, or picking up blinks and muscle activity instead?"
team: [Siddhant Gulati, Hanna Sun]
image: ./images/cheap-eeg-model.png
---

## The question

Research-grade EEG like BrainVision's actiCHamp costs many times more than consumer headsets like the Emotiv EPOC X or the NeuroPawn kit. How much neural information can the affordable systems reliably decode?

High accuracy doesn't prove brain decoding. A model can score well by picking up eye movements, muscle activity or other artifacts.

> One published 94% result was matched at 85.6% using a single eye movement.

## The approach

The team tests low-cost EEG on three established BCI paradigms:

- **SSVEP:** brain responses that lock to the frequency of a flickering visual stimulus.
- **P300:** a characteristic response to an unexpected or task-relevant stimulus.
- **Motor imagery:** changes in sensorimotor rhythms when you imagine moving.

Alongside the EEG, they record eye movements (EOG), facial EMG and head motion, then compare EEG-only, artifact-only and combined models.

## The hardware

The NeuroPawn biopotential kit: 8-channel EEG with dry electrodes on NeuroPawn's Knight Board.

- 125, 250 or 500 Hz sampling
- A 9-axis IMU to track movement artifacts
- SSVEP, motor imagery, P300 and more through BrainFlow

It's low-cost, gel-free and lets you place electrodes where you want. The trade-offs: only 8 channels, and dry electrodes are more prone to poor contact, motion artifacts and changing impedance.

## What's next

1. **SSVEP first.** Data collection starts with SSVEP, then moves through P300 and motor imagery.
2. **Artifact tests.** For each paradigm, test whether facial EMG or eye movements alone can predict the class, then drop frontal electrodes and contaminated trials and check whether the EEG result still holds.
3. **More participants.** Experiments run within Triton NeuroTech, and hopefully through UCSD’s SONA research pool.

## What it produces

- Artifact-only baselines
- Channel and frequency ablations
- Same-session versus cross-session results
- A validation checklist for future club projects

## Further reading

- [A review of EEG artifacts and how to handle them](https://pmc.ncbi.nlm.nih.gov/articles/PMC8433804/)
