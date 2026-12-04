---
title: Bio-plausible Learning vs Traditional Backpropagation
year: "2026–27"
status: active
kind: research
tracks: [EEG, ML]
summary: "Do brain-like learning rules make a network see images more like a human brain does, or do they just make it worse?"
team: [Amartya Raybo Ghosh, Sanaa Taneja]
image: ./images/bioplausible-model.png
---

## The question

Every AI vision model learns with backpropagation, where errors travel back through the same weights. The brain can’t do that: a real neuron would need to know the strength of every connection downstream of it. This is the "weight transport" problem.

Bio-plausible rules learn from local signals only. The first one the team tests, **feedback alignment**, sends errors back through fixed random wiring instead.

Do these rules make a network see more like a human brain does, or just make it worse?

## The approach

The same 200 everyday photos from the THINGS image set go to two kinds of "brain":

1. **A network.** A CNN trained with backpropagation or feedback alignment. For each layer, a representational dissimilarity matrix (RDM) records how differently it sees every pair of photos.
2. **People.** The same photos were shown to 10 people while EEG recorded 17 channels over the visual cortex, from the [THINGS-EEG2 dataset](https://pmc.ncbi.nlm.nih.gov/articles/PMC9771828). A brain RDM is built every 10 ms after a photo appears.
3. **The comparison.** Representational similarity analysis (RSA) shows which network layer matches the brain, and when.

## Progress this fall

1. **Foundations.** How backprop works, why it can’t work in the brain, and a first CNN trained on MNIST.
2. **Feedback alignment from scratch.** Wrote the feedback alignment backward pass in PyTorch and ran it on MNIST.
3. **Feedback alignment in a CNN, plus RSA.** On CIFAR-10, backprop reached 75% and feedback alignment 53%. Introduced RDMs, RSA and UMAP.
4. **The real comparison.** Two teams: one trained backprop and feedback alignment on 16,540 photos, the other built the brain RDMs.

Between workdays, members do weekly homework, Kahoot quizzes and workbooks.

## First results

Both rules learn; backpropagation learns faster. Across 1,654 image categories, where chance is 0.06%:

- **Backpropagation:** 1.7% top-1 accuracy after 20 epochs, 28× chance.
- **Feedback alignment:** 0.7% top-1, 12× chance.

The brain-similarity comparison of untrained, backprop and feedback-alignment networks is in progress.

## What's next

A new bio-plausible learning rule every two workdays:

1. **Winter break · Baselines.** Final backprop and feedback alignment runs, 5 seeds each.
2. **January · Predictive coding and target propagation.** Two more rules, one every two workdays.
3. **February · Equilibrium propagation and e-prop.** E-prop is a spiking-style rule.
4. **March · Compare all.** Match every rule against the brain on several metrics.
5. **April · Poster.** Present the results at the California Neurotechnology Conference 2027.

## What it produces

- Classification accuracy for each learning rule
- A brain-similarity (RSA) score for each rule at each timepoint
- A comparison of compute and training cost
- A test of whether "biologically plausible" rules are actually more brain-like, not just less accurate
