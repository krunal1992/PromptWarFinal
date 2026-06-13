/**
 * Mindfulness and Audio Synthesizer Controller for MindEase.
 * Manages the animated breathing coach schedules (Box, 4-7-8, and Custom AI drills)
 * and hosts real-time Web Audio API synthesizers to dynamically compile ambient noise sounds.
 */

document.addEventListener('DOMContentLoaded', () => {
  // --- DOM Query Bindings ---
  const presetSelector = document.getElementById('breath-preset');
  const breathingCircle = document.getElementById('breathing-circle');
  const breathingInstruction = document.getElementById('breathing-instruction');
  const breathingTimer = document.getElementById('breathing-timer');
  const btnToggleBreathing = document.getElementById('btn-toggle-breathing');

  // Sound toggles
  const btnWind = document.getElementById('btn-sound-wind');
  const btnWaves = document.getElementById('btn-sound-waves');
  const btnTheta = document.getElementById('btn-sound-theta');
  const btnZen = document.getElementById('btn-sound-zen');

  // Sound volumes sliders
  const volWind = document.getElementById('vol-wind');
  const volWaves = document.getElementById('vol-waves');
  const volTheta = document.getElementById('vol-theta');
  const volZen = document.getElementById('vol-zen');

  // --- Scheduler States Variables ---
  let timerInterval = null;
  let isBreathingRunning = false;
  let totalBreathingSeconds = 0;
  let currentStepIndex = 0;
  let stepTimeout = null;

  /**
   * The shared browser Web Audio API AudioContext instance.
   * @type {AudioContext|null}
   */
  let audioCtx = null;

  /**
   * References to active sound generators nodes.
   * @type {Object.<string, Object|null>}
   */
  const soundInstances = {
    wind: null,
    waves: null,
    theta: null,
    zen: null
  };

  /**
   * Breathing Presets cycle instructions and timings.
   * @type {Object.<string, Array<{name: string, duration: number, action: string, text: string}>>}
   */
  const presets = {
    box: [
      { name: 'Inhale', duration: 4, action: 'inhale', text: 'Breathe In... Fill your lungs' },
      { name: 'Hold', duration: 4, action: 'hold', text: 'Hold... Rest in the stillness' },
      { name: 'Exhale', duration: 4, action: 'exhale', text: 'Breathe Out... Release the tension' },
      { name: 'Hold', duration: 4, action: 'hold', text: 'Hold... Empty and peaceful' }
    ],
    478: [
      { name: 'Inhale', duration: 4, action: 'inhale', text: 'Breathe In... Calm energy' },
      { name: 'Hold', duration: 7, action: 'hold', text: 'Hold... Absorb the peace' },
      { name: 'Exhale', duration: 8, action: 'exhale', text: 'Breathe Out... Let stress dissolve' }
    ],
    relax: [
      { name: 'Inhale', duration: 4, action: 'inhale', text: 'Breathe In...' },
      { name: 'Exhale', duration: 6, action: 'exhale', text: 'Breathe Out... Long and slow' }
    ]
  };

  // --- Preset Dropdown Listener ---
  presetSelector.addEventListener('change', () => {
    stopBreathing();
    const val = presetSelector.value;
    if (val === 'custom') {
      try {
        const customDrill = JSON.parse(sessionStorage.getItem('mindease_custom_drill'));
        if (customDrill && customDrill.instructions) {
          presets.custom = customDrill.instructions.map((inst, index) => {
            let act = 'hold';
            const lower = inst.toLowerCase();
            if (lower.includes('in') || lower.includes('inhale')) act = 'inhale';
            else if (lower.includes('out') || lower.includes('exhale')) act = 'exhale';
            
            return {
              name: `Step ${index + 1}`,
              duration: 5, // default 5 seconds per custom step
              action: act,
              text: inst
            };
          });
        } else {
          presets.custom = presets.box;
        }
      } catch (err) {
        console.warn('Failed to parse custom drill instructions:', err);
        presets.custom = presets.box;
      }
    }
  });

  /**
   * Starts the breathing coach timing loop, resetting timer variables.
   * @returns {void}
   */
  function startBreathing() {
    isBreathingRunning = true;
    btnToggleBreathing.textContent = 'Stop Breathing Coach';
    totalBreathingSeconds = 0;
    currentStepIndex = 0;
    
    // Start general Timer
    timerInterval = setInterval(() => {
      totalBreathingSeconds++;
      const min = String(Math.floor(totalBreathingSeconds / 60)).padStart(2, '0');
      const sec = String(totalBreathingSeconds % 60).padStart(2, '0');
      breathingTimer.textContent = `${min}:${sec}`;
    }, 1000);

    runBreathingCycle();
  }

  /**
   * Halts the breathing coach timing loop and resets visual selectors.
   * @returns {void}
   */
  function stopBreathing() {
    isBreathingRunning = false;
    btnToggleBreathing.textContent = 'Start Breathing Coach';
    breathingTimer.textContent = '00:00';
    breathingInstruction.textContent = 'Resting';
    breathingInstruction.style.color = 'var(--accent-teal)';
    
    breathingCircle.className = 'breathing-circle';
    
    clearInterval(timerInterval);
    clearTimeout(stepTimeout);
  }

  /**
   * Executes a single segment of the selected breathing cycle, scaling the circle and planning the next stage.
   * @returns {void}
   */
  function runBreathingCycle() {
    if (!isBreathingRunning) return;

    const currentPreset = presetSelector.value;
    const steps = presets[currentPreset] || presets.box;
    const step = steps[currentStepIndex];

    breathingCircle.className = 'breathing-circle';
    breathingCircle.classList.add(step.action);

    // Apply scaling speed transition rules
    breathingCircle.style.transition = `transform ${step.duration}s cubic-bezier(0.4, 0, 0.2, 1)`;

    breathingInstruction.textContent = step.text;
    
    if (step.action === 'inhale') {
      breathingInstruction.style.color = 'var(--accent-teal)';
    } else if (step.action === 'hold') {
      breathingInstruction.style.color = 'var(--accent-violet)';
    } else {
      breathingInstruction.style.color = 'var(--color-warning)';
    }

    stepTimeout = setTimeout(() => {
      currentStepIndex = (currentStepIndex + 1) % steps.length;
      runBreathingCycle();
    }, step.duration * 1000);
  }

  btnToggleBreathing.addEventListener('click', () => {
    if (isBreathingRunning) {
      stopBreathing();
    } else {
      startBreathing();
    }
  });


  // ---------------------------------
  // WEB AUDIO GENERATORS (SYNTHS)
  // ---------------------------------

  /**
   * Initializes or resumes the browser's AudioContext.
   * Required to satisfy browser security interactions restrictions.
   * @returns {void}
   */
  function initAudioContext() {
    try {
      if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      }
      if (audioCtx.state === 'suspended') {
        audioCtx.resume();
      }
    } catch (e) {
      console.error('Browser does not support Web Audio API:', e.message);
    }
  }

  /**
   * Synthesizes a 2-second white noise buffer array.
   * @returns {AudioBuffer} The synthesized audio buffer block.
   */
  function createNoiseBuffer() {
    const bufferSize = 2 * audioCtx.sampleRate;
    const noiseBuffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      output[i] = Math.random() * 2 - 1;
    }
    return noiseBuffer;
  }

  /**
   * Creates and connects a real-time forest breeze wind synthesizer node chain.
   * @returns {Object} References to the created sound sources.
   */
  function createWindSynth() {
    initAudioContext();

    const noise = audioCtx.createBufferSource();
    noise.buffer = createNoiseBuffer();
    noise.loop = true;

    const filter = audioCtx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 8; // resonance

    const gainNode = audioCtx.createGain();
    gainNode.gain.value = (parseFloat(volWind.value) / 100) * 0.15;

    // Gust oscillator
    const osc = audioCtx.createOscillator();
    const oscGain = audioCtx.createGain();
    osc.frequency.value = 0.08; // slow gusts cycles (12 seconds)
    oscGain.gain.value = 250; // swing cutoff frequency +/- 250Hz

    filter.frequency.value = 500;

    // Connect modulators
    osc.connect(oscGain);
    oscGain.connect(filter.frequency);

    // Signal connections
    noise.connect(filter);
    filter.connect(gainNode);
    gainNode.connect(audioCtx.destination);

    osc.start();
    noise.start();

    return {
      source: noise,
      gain: gainNode,
      oscillator: osc,
      stop() {
        try { noise.stop(); } catch (e) {}
        try { osc.stop(); } catch (e) {}
      }
    };
  }

  /**
   * Creates and connects a real-time ocean waves synthesizer node chain (8s cycles).
   * @returns {Object} References to the created sound sources.
   */
  function createWavesSynth() {
    initAudioContext();

    const noise = audioCtx.createBufferSource();
    noise.buffer = createNoiseBuffer();
    noise.loop = true;

    const filter = audioCtx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 350;
    filter.Q.value = 1.5;

    const gainNode = audioCtx.createGain();
    gainNode.gain.value = (parseFloat(volWaves.value) / 100) * 0.25;

    // Tides oscillator
    const waveLfo = audioCtx.createOscillator();
    const lfoGain = audioCtx.createGain();
    waveLfo.type = 'sine';
    waveLfo.frequency.value = 0.125; // 8-second wave rolling
    lfoGain.gain.value = 180;

    waveLfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);

    noise.connect(filter);
    filter.connect(gainNode);
    gainNode.connect(audioCtx.destination);

    waveLfo.start();
    noise.start();

    return {
      source: noise,
      gain: gainNode,
      oscillator: waveLfo,
      stop() {
        try { noise.stop(); } catch (e) {}
        try { waveLfo.stop(); } catch (e) {}
      }
    };
  }

  /**
   * Synthesizes 4Hz binaural beats (Theta focus wave) by playing panned left/right split frequencies.
   * @returns {Object} References to the created gain nodes.
   */
  function createThetaSynth() {
    initAudioContext();

    const leftOsc = audioCtx.createOscillator();
    const rightOsc = audioCtx.createOscillator();
    
    leftOsc.frequency.value = 200; // Left channel 200Hz
    rightOsc.frequency.value = 204; // Right channel 204Hz (4Hz shift)

    const leftPanner = audioCtx.createStereoPanner();
    const rightPanner = audioCtx.createStereoPanner();
    leftPanner.pan.value = -1;
    rightPanner.pan.value = 1;

    const gainNode = audioCtx.createGain();
    gainNode.gain.value = (parseFloat(volTheta.value) / 100) * 0.08;

    leftOsc.connect(leftPanner);
    rightOsc.connect(rightPanner);
    leftPanner.connect(gainNode);
    rightPanner.connect(gainNode);
    gainNode.connect(audioCtx.destination);

    leftOsc.start();
    rightOsc.start();

    return {
      gain: gainNode,
      stop() {
        try { leftOsc.stop(); } catch (e) {}
        try { rightOsc.stop(); } catch (e) {}
      }
    };
  }

  /**
   * Synthesizes a minor chord (F Major 7) resonant zen pad drone with filter sweep automations.
   * @returns {Object} References to the created sound generators.
   */
  function createZenSynth() {
    initAudioContext();

    const gainNode = audioCtx.createGain();
    gainNode.gain.value = (parseFloat(volZen.value) / 100) * 0.12;

    const voices = [];
    const freqs = [87.31, 130.81, 220.00, 261.63, 329.63];

    const filter = audioCtx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 400;
    filter.Q.value = 2;

    // Pad filter sweep
    const filterLfo = audioCtx.createOscillator();
    const lfoGain = audioCtx.createGain();
    filterLfo.frequency.value = 0.05; // 20s sweeps
    lfoGain.gain.value = 150;

    filterLfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);

    freqs.forEach(freq => {
      const osc = audioCtx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      
      const voiceGain = audioCtx.createGain();
      voiceGain.gain.value = 0.2;
      
      osc.connect(voiceGain);
      voiceGain.connect(filter);
      
      osc.start();
      voices.push(osc);
    });

    filter.connect(gainNode);
    gainNode.connect(audioCtx.destination);
    filterLfo.start();

    return {
      gain: gainNode,
      voices,
      filterLfo,
      stop() {
        voices.forEach(v => { try { v.stop(); } catch (e) {} });
        try { filterLfo.stop(); } catch (e) {}
      }
    };
  }

  /**
   * Hooks toggle triggers and volume automation slides for individual soundscapes.
   * @param {HTMLElement} btn - Play/Mute toggle button.
   * @param {string} storageKey - String key map identifying the active instance.
   * @param {Function} synthCreator - Builder function initializing the synth chain nodes.
   * @param {HTMLElement} volumeSlider - Volume HTML5 slider input.
   * @returns {void}
   */
  function setupSoundToggle(btn, storageKey, synthCreator, volumeSlider) {
    btn.addEventListener('click', () => {
      initAudioContext();

      if (soundInstances[storageKey]) {
        soundInstances[storageKey].stop();
        soundInstances[storageKey] = null;
        btn.classList.remove('playing');
        btn.textContent = 'Play';
      } else {
        soundInstances[storageKey] = synthCreator();
        btn.classList.add('playing');
        btn.textContent = 'Mute';
      }
    });

    volumeSlider.addEventListener('input', () => {
      const vol = parseFloat(volumeSlider.value) / 100;
      if (soundInstances[storageKey]) {
        let scale = 1;
        if (storageKey === 'wind') scale = 0.15;
        if (storageKey === 'waves') scale = 0.25;
        if (storageKey === 'theta') scale = 0.08;
        if (storageKey === 'zen') scale = 0.12;

        soundInstances[storageKey].gain.gain.value = vol * scale;
      }
    });
  }

  // Bind individual controllers
  setupSoundToggle(btnWind, 'wind', createWindSynth, volWind);
  setupSoundToggle(btnWaves, 'waves', createWavesSynth, volWaves);
  setupSoundToggle(btnTheta, 'theta', createThetaSynth, volTheta);
  setupSoundToggle(btnZen, 'zen', createZenSynth, volZen);
});
