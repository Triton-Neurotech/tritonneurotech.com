---
title: Investigating Cheap EEG/EMG Systems
year: "2026–27"
status: active
kind: research
tracks: [EEG, EMG, ML]
summary: "Checking whether low-cost EEG really decodes motor imagery, or picks up eye movements, facial muscles and head motion instead."
team: [Siddhant Gulati, Hanna Sun]
image: ./images/brain-or-artifacts-diagram.svg
---

## The question

When a cheap EEG system classifies motor imagery well, is it reading brain activity, or is it picking up artifacts like eye movements, facial muscle activity and head motion?

## The plan

- Record EEG alongside EOG (eye movements), facial EMG and head motion
- Compare EEG-only, artifact-only and combined models
- Repeat the evaluation across recording sessions

## Example

1. Run a motor imagery classifier.
2. Test whether facial EMG alone can predict the class.
3. Remove frontal electrodes and contaminated trials.
4. Check whether the claimed EEG performance still holds.

## What it produces

- Artifact-only baselines
- Channel and frequency ablations
- Same-session versus cross-session results
- A validation checklist for future club projects

Background: [a review of EEG artifacts and how to handle them](https://pmc.ncbi.nlm.nih.gov/articles/PMC8433804/).
