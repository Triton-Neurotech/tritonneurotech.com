# Verified facts from TNT Officers Drive

Each line cites its source file. Only what the sources say.

## Club
- Triton NeuroTech is a NeuroTechX student club, a chapter of an international non-profit advancing neurotechnology. (TNT FA26 GBM Slides.pptx, slide 5)
- Part of the UCSD ECE Department; faculty advisor Prof. Karcher Morris; lab space in the FAH CENI Collaboratory. (TNT FA26 GBM Slides.pptx, slide 5; TNT SP26 Project Showcase.pptx)
- "2nd in NTX Student Club Competition two years in a row!" (WI25 GBM Slides.pptx slide 6; TNT SP26 Project Showcase.pptx)
- Three ways to get involved: Projects (application, year-long teams of 10–15+, weekly Saturday workdays, ship a GitHub repo + report, poster at CNTC 2027); Events (open to everyone); Education (EEG & EMG bootcamps, ML/deep learning series). (TNT FA26 GBM Slides.pptx, slide 9)
- Project tracks for 2026–27: BCI projects (hardware + software, end-to-end) and Research projects (software, open research question, write-up). Deliverables: open-source GitHub contribution, project report, poster at CNTC 2027 @ UCLA, quarterly showcases. (TNT FA26 GBM Slides.pptx, slide 13)
- Workdays: Saturdays 11–3 (Fall 2026). (TNT FA26 GBM Slides.pptx, slide 20). In Winter 2025: FAH 2nd floor, Saturdays 11am–4pm. (WI25 GBM Slides.pptx, slide 22)
- Sponsors/collaborators logos shown include UC San Diego Jacobs School ECE, NeatLabs, ACM (others on slide 10 not inspected). (TNT FA26 GBM Slides.pptx, slide 10)

## 2026–27 board (TNT FA26 GBM Slides.pptx, slide 6)
- Sanjith Shanmugavel and Hansel Puthenparambil (Co-Presidents); Uddhav Panchavati and Skylar Belsher (Project Directors); Rona Cetin (Operations Chair); Thejo Tattala (External Events Chair); Raymond Quilario (Marketing Chair); Olivia (Internal Affairs).

## 2026–27 projects and leads (TNT FA26 GBM Slides.pptx, slides 14–19)
- sEMG Supernumerary Robotic Arm (BCI) — a wearable "third arm" that moves with your own muscle signals. Leads: Vilem Olmstead (software), Aaran Kyros (hardware). Repo id: semg-third-arm.
- EEG Workload-Adaptive Control Interface (BCI) — EEG estimates mental workload; demo drives a rover through an obstacle course, with obstacle avoidance kicking in at high workload. Leads: Shreyas Rajesh (software), Shakil Musthafa (hardware). Repo id: workload-adaptive-interface.
- sEMG Soft-Exosuit for Hand Rehab & Learning (BCI) — soft fabric glove, pneumatic or cable-driven actuators, triggered by forearm sEMG. Leads: Tristan Lee (software), Hriday Somaiya (hardware). Repo id: semg-soft-exosuit.
- Investigating Cheap EEG/EMG Systems (Research) — benchmark SSVEP, P300 and motor imagery across 1–8 channels; artifact-only baselines from eye, facial-muscle and head-motion signals; MOABB datasets. Leads: Siddhant Gulati, Hanna Sun. Repo id: brain-or-artifacts.
- Bio-Plausible Learning vs. Backpropagation (Research) — same CNN trained with backprop, feedback alignment and predictive coding, compared to human EEG (THINGS-EEG2) via RSA. Lead: Amartya Raybo Ghosh (slide text truncated after this name). Repo id: bioplausible-learning-vs-backprop.

## 2025–26 projects (TNT FA26 GBM Slides.pptx slide 12; TNT SP26 Project Showcase.pptx)
- EMG Prosthetics (emg-prosthetic-arm): 3D-printed hand, MindRove armband, BiLSTM classifier, Arduino-driven servos with spring-tensioned string tendons and silicone fingertips; "250ms prediction, 97% accuracy across users"; target ~$150; "50x cheaper than normal prosthetic arm"; "Presented at CNTC". Gestures in data: Relax, Fist, Rock, Peace, Shaka.
- EMG ASL Translator (asl-translator): MindRove 4-channel EMG band, Arduino speaker, 3D-printed housing; Random Forest 70% vs 2D CNN 78% gesture accuracy.
- EEG + EMG Wheelchair (eeg-emg-wheelchair): Unicorn Hybrid Black 8-channel dry EEG for intent-gating (double eye-blink trigger, near-100% on competition data); two-stage EMG cascade classifier; ESP32, 250 W 24 V motors. FA26 GBM summary: "EMG navigation plus an SSVEP communication panel".
- EMG Piano (emg-piano): small Vision Transformer pretrained on emg2pose, fine-tuned on piano EMG; best on single and repeated notes, simple triads decoded reasonably well.

## Earlier projects
- 2024–25 kickoff (Fall 2024): EEG RC Car (SSVEP-controlled), EMG Prosthetics, Synaptic: Bio-sensing Bodysuit. (WI25 GBM Slides.pptx, slide 12)
- SSVEP RC Car: ELEGOO Smart Robot Car V4.0 with camera, Unicorn Hybrid Black headset, 12 Hz / 15 Hz flicker targets for forward/backward, FFT-based detection. (Fall 2024 Project Showcase Slides.pptx). No repo entry.
- Synaptic bodysuit: open-source bodysuit, EMG sensors in 16 places plus Unicorn Hybrid Black EEG, GUI platform. (WI25 GBM Slides.pptx, slide 19). No repo entry.
- Winter 2025 data projects: EMG to QWERTY (keyboard mapping) and MEG image reconstruction. (WI25 GBM Slides.pptx, slide 21)

## Events
- Fall 2026 GBM: Monday, October 19, 2026. (TNT FA26 GBM Slides.pptx, slide 1)
- Fall 2026 bootcamps: Intro to Neurotech; EMG Game Workshop (calibrate a MindRove armband, make a character jump by clenching); EEG BCI Workshop (wear an EEG cap, build a P300 speller or motor-imagery game); ML & Deep Learning (week 6). (slide 23)
- NeuroTech Olympics, Sat Oct 24, 2026 at La Jolla Shores (project orientation + team games); Game Room Social + Yogurt World fundraiser (week 8); Bio Journal Club (week 7) with The Catalyst, Decoded Brain, BMES, CSSA & Triton Prosthetics; Academic Event & Showcase (week 9). (slides 22–25)
- Looking ahead: CNTC Spring 2027 hosted at UCLA, every project team presents a poster; Winter 2027 designathon and hackathons (industry partners like Openwater); Winter Symposium with CSSA, Decoded Brain, HKN and The Catalyst. (slide 26)
- 2025 major events: HARD Hack 2025 (24-hour hardware hackathon, co-hosted with HKN & IEEE); California NeuroTech Conference, spring 2025, "Hosted here at UC San Diego", co-hosting with UCLA, UCD, UCB, UCSC, USC, Stanford. (WI25 GBM Slides.pptx, slide 26)
- CNTC 2025 photo folders include: BCI Comp, Poker Demo, Industry Panel, Academic Panel, Industry Workshop, Keynote & AULI.TECH, EMBS Speech, Posters & Networking, Closing. (Drive folder "2025 CNTC Photos")
