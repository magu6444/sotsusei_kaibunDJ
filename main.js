import * as THREE from 'three';

// Scene setup
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x000000);

// Camera
const camera = new THREE.PerspectiveCamera(
  45,
  window.innerWidth / window.innerHeight,
  0.1,
  1000
);
camera.position.z = 8;

// Renderer
const renderer = new THREE.WebGLRenderer({
  antialias: true,
  alpha: false
});
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
document.getElementById('app').appendChild(renderer.domElement);

// Mouse tracking
const mouse = {
  x: 0,
  y: 0,
  targetX: 0,
  targetY: 0
};

function updateMouse(x, y) {
  mouse.targetX = (x / window.innerWidth) * 2 - 1;
  mouse.targetY = -(y / window.innerHeight) * 2 + 1;
}

window.addEventListener('mousemove', (event) => {
  updateMouse(event.clientX, event.clientY);
});

window.addEventListener('touchmove', (event) => {
  if (event.touches.length > 0) {
    updateMouse(event.touches[0].clientX, event.touches[0].clientY);
  }
}, { passive: false });

window.addEventListener('touchstart', (event) => {
  if (event.touches.length > 0) {
    updateMouse(event.touches[0].clientX, event.touches[0].clientY);
  }
}, { passive: false });

// Gradient presets
const gradientPresets = {
  preset1: {
    name: 'Monochrome Dream',
    colors: [
      [41, 85, 217],
      [39, 147, 242],
      [242, 193, 46],
      [242, 62, 46],
      [13, 13, 13]
    ],
    background: 'rgb(13, 13, 13)',
    showTorus: true
  },
  preset2: {
    name: 'Green Torus',
    colors: [
      [0, 0, 0],      // All black for the torus
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0]
    ],
    background: '#6cff8b',  // Bright green background
    textColor: new THREE.Vector3(1, 1, 1), // White text
    showTorus: true
  },
  preset3: {
    colors: [
      [255, 0, 0],
      [255, 128, 0],
      [255, 255, 0],
      [0, 255, 0],
      [0, 0, 255]
    ],
    background: '#000000',
    showTorus: false,
    thermographicBg: true,
    smallBlobs: true // Enable small blobs for Pattern 3
  },
  preset4: {
    colors: [
      [255, 255, 255], // White text
      [255, 255, 255],
      [255, 255, 255],
      [255, 255, 255],
      [255, 255, 255]
    ],
    background: '#000000', // Black background
    showTorus: false,  // Text only mode
    thermographicBg: false
  },
  preset5: {
    colors: [
      [255, 255, 255],  // White text for tunnel
      [255, 255, 255],
      [255, 255, 255],
      [255, 255, 255],
      [255, 255, 255]
    ],
    background: '#0000FF',  // Blue background
    showTorus: false,
    thermographicBg: false,
    tunnelView: true  // Inside the donut tunnel
  }
};

let currentPreset = 'preset1';
let textRepeatCount = 1;
let animationSpeed = 1.0;
let scatterAmount = 0;
let torusThickness = 0.6;

// Camera and face photo
let cameraStream = null;
let facePhotoTexture = null;
let hasFacePhoto = false;

// MIDI Control setup
let midiAccess = null;
let volumeKnobMode = 'pattern'; // 'pattern' or 'volume'
let audioVolume = 1.0;

// Parameter ranges for keyboard control
const parameterRanges = {
  repeat: { min: 1, max: 30, step: 1, current: 1 },
  speed: { min: 0.1, max: 3, step: 0.1, current: 1.0 },
  scatter: { min: 0, max: 200, step: 5, current: 0 },
  thickness: { min: 0.3, max: 1.5, step: 0.1, current: 0.6 },
  weight: { min: 100, max: 900, step: 100, current: 400 },
  size: { min: 20, max: 240, step: 10, current: 120 }
};

// Keyboard event listener for numpad keys
let encoderValue = 0;

// Debounce timer for text updates
let updateTextTimeout = null;

function debouncedUpdateText(text) {
  if (updateTextTimeout) clearTimeout(updateTextTimeout);
  updateTextTimeout = setTimeout(() => {
    if (currentText) updateTextOnTorus(currentText);
  }, 100); // 100ms delay
}

function initKeyboardControl() {
  console.log('🎹 Initializing keyboard control...');

  // Listen for keydown events
  window.addEventListener('keydown', (e) => {
    console.log('🔑 Keydown event detected!');

    // Don't prevent default for now to see if keys are being detected
    // if (e.code.startsWith('Numpad') || e.code.startsWith('Digit')) {
    //   e.preventDefault();
    // }

    handleKeyPress(e);
  });

  // Listen for wheel events (for encoder rotation)
  window.addEventListener('wheel', (e) => {
    if (e.ctrlKey || e.metaKey) { // Encoder might send ctrl+wheel
      e.preventDefault();
      handleEncoderRotation(e.deltaY);
      console.log('🎛️ Wheel event detected!');
    }
  }, { passive: false });

  console.log('✅ Keyboard control initialized');
  showMIDIStatus(true); // Show as "connected"

  // Also check for Gamepad API
  checkGamepadSupport();
  // And HID API
  checkHIDSupport();
}

// Gamepad API support
let gamepadIndex = -1;
let previousButtonStates = [];

function checkGamepadSupport() {
  console.log('🎮 Checking Gamepad API support...');

  window.addEventListener('gamepadconnected', (e) => {
    console.log('🎮 Gamepad connected:', e.gamepad);
    gamepadIndex = e.gamepad.index;
    previousButtonStates = new Array(e.gamepad.buttons.length).fill(false);
    startGamepadPolling();
  });

  window.addEventListener('gamepaddisconnected', (e) => {
    console.log('🎮 Gamepad disconnected');
    gamepadIndex = -1;
  });

  // Check if already connected
  const gamepads = navigator.getGamepads();
  for (let i = 0; i < gamepads.length; i++) {
    if (gamepads[i]) {
      console.log('🎮 Gamepad already connected:', gamepads[i]);
      gamepadIndex = i;
      previousButtonStates = new Array(gamepads[i].buttons.length).fill(false);
      startGamepadPolling();
      break;
    }
  }
}

function startGamepadPolling() {
  console.log('🎮 Starting gamepad polling...');

  function pollGamepad() {
    if (gamepadIndex === -1) return;

    const gamepads = navigator.getGamepads();
    const gamepad = gamepads[gamepadIndex];

    if (!gamepad) return;

    // Check buttons
    gamepad.buttons.forEach((button, index) => {
      const isPressed = button.pressed;
      const wasPressed = previousButtonStates[index];

      // Button just pressed (edge detection)
      if (isPressed && !wasPressed) {
        console.log(`🎮 Button ${index} pressed`);
        handleGamepadButton(index);
      }

      previousButtonStates[index] = isPressed;
    });

    // Check axes (for encoder)
    if (gamepad.axes.length > 0) {
      // Log axes values when they change significantly
      gamepad.axes.forEach((value, index) => {
        if (Math.abs(value) > 0.5) {
          console.log(`🎮 Axis ${index}: ${value}`);
          handleGamepadAxis(index, value);
        }
      });
    }

    requestAnimationFrame(pollGamepad);
  }

  pollGamepad();
}

function handleGamepadButton(buttonIndex) {
  // Map gamepad buttons to parameters (0-5 for keys 1-6)
  const buttonMapping = {
    0: 'repeat',
    1: 'speed',
    2: 'scatter',
    3: 'thickness',
    4: 'weight',
    5: 'size',
    6: 'toggleMode', // Encoder click might be button 6
    7: 'toggleMode',
    8: 'toggleMode'
  };

  const param = buttonMapping[buttonIndex];
  if (param === 'toggleMode') {
    toggleVolumeKnobMode();
    console.log('✓ Mode toggled via gamepad');
  } else if (param) {
    incrementParameter(param);
    console.log(`✓ Gamepad button ${buttonIndex} -> ${param}`);
  }
}

function handleGamepadAxis(axisIndex, value) {
  // Encoder rotation might be on axis 0 or 1
  if (axisIndex === 0 || axisIndex === 1) {
    handleEncoderRotation(value > 0 ? 1 : -1);
  }
}

// HID API support (experimental)
async function checkHIDSupport() {
  if (!navigator.hid) {
    console.log('⚠️ WebHID API not supported');
    return;
  }

  console.log('🔌 Checking HID devices...');

  try {
    const devices = await navigator.hid.getDevices();
    console.log('🔌 HID devices:', devices);

    if (devices.length > 0) {
      console.log('🔌 Found HID devices. You may need to request permission.');
    }
  } catch (error) {
    console.log('⚠️ HID API error:', error);
  }
}

function handleKeyPress(e) {
  // デバッグ: すべてのキー入力を表示
  console.log('Key pressed:', {
    code: e.code,
    key: e.key,
    keyCode: e.keyCode,
    which: e.which,
    location: e.location
  });

  // Map numpad keys to parameters
  const keyMapping = {
    // Numpad keys
    'Numpad1': 'repeat',
    'Numpad2': 'speed',
    'Numpad3': 'scatter',
    'Numpad4': 'thickness',
    'Numpad5': 'weight',
    'Numpad6': 'size',
    // Regular number keys
    'Digit1': 'repeat',
    'Digit2': 'speed',
    'Digit3': 'scatter',
    'Digit4': 'thickness',
    'Digit5': 'weight',
    'Digit6': 'size',
    // QWERTY keys for easy testing
    'KeyQ': 'repeat',
    'KeyW': 'speed',
    'KeyE': 'scatter',
    'KeyA': 'thickness',
    'KeyS': 'weight',
    'KeyD': 'size',
    // Support by keyCode (fallback)
    '97': 'repeat',   // Numpad 1
    '98': 'speed',    // Numpad 2
    '99': 'scatter',  // Numpad 3
    '100': 'thickness', // Numpad 4
    '101': 'weight',  // Numpad 5
    '102': 'size',    // Numpad 6
    // Support by key value
    '1': 'repeat',
    '2': 'speed',
    '3': 'scatter',
    '4': 'thickness',
    '5': 'weight',
    '6': 'size',
    'q': 'repeat',
    'w': 'speed',
    'e': 'scatter',
    'a': 'thickness',
    's': 'weight',
    'd': 'size'
  };

  // Try multiple ways to match the key
  let param = keyMapping[e.code] || keyMapping[e.keyCode] || keyMapping[e.key];

  if (param) {
    incrementParameter(param);
    console.log(`✓ Key matched - ${param}`);
  } else {
    console.log('✗ Key not mapped to any parameter');
  }

  // Encoder click - cycle through presets
  if (e.code === 'NumpadEnter' || e.code === 'Enter' || e.keyCode === 13 || e.code === 'Space') {
    const presets = ['preset1', 'preset2', 'preset3', 'preset4', 'preset5'];
    const currentIndex = presets.indexOf(currentPreset);
    const nextIndex = (currentIndex + 1) % presets.length;
    switchPreset(presets[nextIndex]);
    console.log('✓ Preset switched to:', presets[nextIndex]);
  }

  // Arrow keys for encoder simulation
  if (e.code === 'ArrowUp' || e.code === 'ArrowRight' || e.keyCode === 38 || e.keyCode === 39) {
    handleEncoderRotation(-1);
    console.log('✓ Encoder rotated UP/RIGHT');
  }
  if (e.code === 'ArrowDown' || e.code === 'ArrowLeft' || e.keyCode === 40 || e.keyCode === 37) {
    handleEncoderRotation(1);
    console.log('✓ Encoder rotated DOWN/LEFT');
  }

  // Z/X keys for preset switching (alternative to encoder)
  if (e.code === 'KeyZ') {
    const presets = ['preset1', 'preset2', 'preset3', 'preset4', 'preset5'];
    const currentIndex = presets.indexOf(currentPreset);
    const nextIndex = (currentIndex - 1 + presets.length) % presets.length;
    switchPreset(presets[nextIndex]);
    console.log('✓ Preset switched via Z key');
  }
  if (e.code === 'KeyX') {
    const presets = ['preset1', 'preset2', 'preset3', 'preset4', 'preset5'];
    const currentIndex = presets.indexOf(currentPreset);
    const nextIndex = (currentIndex + 1) % presets.length;
    switchPreset(presets[nextIndex]);
    console.log('✓ Preset switched via X key');
  }

  // Volume keys (encoder rotation) - always adjust volume
  if (e.code === 'AudioVolumeUp' || e.code === 'VolumeUp') {
    e.preventDefault();
    audioVolume = Math.max(0, Math.min(1, audioVolume + 0.05));
    if (audioElement) {
      audioElement.volume = audioVolume;
    }
    console.log('✓ Volume UP:', Math.round(audioVolume * 100) + '%');
  }
  if (e.code === 'AudioVolumeDown' || e.code === 'VolumeDown') {
    e.preventDefault();
    audioVolume = Math.max(0, Math.min(1, audioVolume - 0.05));
    if (audioElement) {
      audioElement.volume = audioVolume;
    }
    console.log('✓ Volume DOWN:', Math.round(audioVolume * 100) + '%');
  }

  // Also support + and - keys
  if (e.code === 'Equal' || e.code === 'NumpadAdd' || e.key === '+') {
    audioVolume = Math.max(0, Math.min(1, audioVolume + 0.05));
    if (audioElement) {
      audioElement.volume = audioVolume;
    }
    console.log('✓ Volume UP:', Math.round(audioVolume * 100) + '%');
  }
  if (e.code === 'Minus' || e.code === 'NumpadSubtract' || e.key === '-') {
    audioVolume = Math.max(0, Math.min(1, audioVolume - 0.05));
    if (audioElement) {
      audioElement.volume = audioVolume;
    }
    console.log('✓ Volume DOWN:', Math.round(audioVolume * 100) + '%');
  }
}

function handleEncoderRotation(delta) {
  console.log(`🎛️ Encoder rotated: delta=${delta}`);

  // Change volume (always)
  audioVolume = Math.max(0, Math.min(1, audioVolume + (delta > 0 ? 0.05 : -0.05)));
  if (audioElement) {
    audioElement.volume = audioVolume;
  }
  console.log('Volume:', Math.round(audioVolume * 100) + '%');
}

// Initialize Web MIDI API (fallback)
async function initMIDI() {
  try {
    midiAccess = await navigator.requestMIDIAccess();
    console.log('MIDI Access granted!');

    // Listen to all MIDI inputs
    for (let input of midiAccess.inputs.values()) {
      input.onmidimessage = handleMIDIMessage;
      console.log('MIDI Input connected:', input.name);
    }

    // Show MIDI status
    showMIDIStatus(true);
  } catch (error) {
    console.log('MIDI Access denied or not supported:', error);
    // Don't show as disconnected - keyboard control is primary
  }
}

function showMIDIStatus(connected) {
  const statusEl = document.getElementById('midiStatus');
  if (connected) {
    statusEl.classList.add('connected');
  } else {
    statusEl.classList.remove('connected');
  }
  console.log('Control Status:', connected ? 'Connected' : 'Not Connected');
}

function handleMIDIMessage(message) {
  const [status, note, velocity] = message.data;
  console.log('MIDI Message:', [status, note, velocity]);

  // Note On (144) or Note Off (128)
  if (status === 144 && velocity > 0) {
    handleMIDIKeyPress(note);
  }

  // Control Change (176) - for knobs/sliders
  if (status === 176) {
    handleControlChange(note, velocity);
  }
}

function handleMIDIKeyPress(note) {
  // Map MIDI notes to parameters
  const keyMapping = {
    60: 'repeat',
    61: 'speed',
    62: 'scatter',
    63: 'thickness',
    64: 'weight',
    65: 'size'
  };

  const param = keyMapping[note];
  if (param) {
    incrementParameter(param);
  }
}

function handleControlChange(cc, value) {
  console.log('CC:', cc, 'Value:', value);

  // Knob rotation: Volume only
  if (cc === 1 || cc === 7) {
    audioVolume = value / 127;
    if (audioElement) {
      audioElement.volume = audioVolume;
    }
    console.log('Volume:', Math.round(audioVolume * 100) + '%');
  }

  // Knob click (CC 64): Cycle through patterns 1-5
  if (cc === 64 && value > 64) {
    const presets = ['preset1', 'preset2', 'preset3', 'preset4', 'preset5'];
    let currentIndex = presets.indexOf(currentPreset);

    // If current preset is not found (shouldn't happen), default to 0
    if (currentIndex === -1) currentIndex = 0;

    let nextIndex = currentIndex + 1;
    if (nextIndex >= presets.length) nextIndex = 0;

    console.log(`Switching to ${presets[nextIndex]}`);
    switchPreset(presets[nextIndex]);
  }
}

function incrementParameter(param) {
  const range = parameterRanges[param];
  range.current += range.step;

  // Wrap around
  if (range.current > range.max) {
    range.current = range.min;
  }

  // Update the actual parameter and UI
  updateParameterValue(param, range.current);
}

function updateParameterValue(param, value) {
  switch (param) {
    case 'repeat':
      textRepeatCount = Math.round(value);
      document.getElementById('textRepeat').value = textRepeatCount;
      document.getElementById('repeatValue').textContent = textRepeatCount;
      if (currentText) updateTextOnTorus(currentText);
      break;
    case 'speed':
      animationSpeed = parseFloat(value.toFixed(1));
      document.getElementById('speed').value = animationSpeed;
      document.getElementById('speedValue').textContent = animationSpeed.toFixed(1);
      break;
    case 'scatter':
      scatterAmount = Math.round(value);
      document.getElementById('scatter').value = scatterAmount;
      document.getElementById('scatterValue').textContent = scatterAmount;
      break;
    case 'thickness':
      torusThickness = parseFloat(value.toFixed(1));
      document.getElementById('thickness').value = torusThickness;
      document.getElementById('thicknessValue').textContent = torusThickness.toFixed(1);
      torus.geometry.dispose();
      torus.geometry = new THREE.TorusGeometry(2, torusThickness, 128, 128);
      break;
    case 'weight':
      fontWeight = Math.round(value);
      document.getElementById('fontWeight').value = fontWeight;
      document.getElementById('weightValue').textContent = fontWeight;
      if (currentText) updateTextOnTorus(currentText);
      break;
    case 'size':
      fontSize = Math.round(value);
      document.getElementById('fontSize').value = fontSize;
      document.getElementById('sizeValue').textContent = fontSize;
      if (currentText) updateTextOnTorus(currentText);
      break;
  }
}

function switchPreset(presetName) {
  if (currentPreset === presetName) return;

  updateGradientColors(presetName);
  document.querySelectorAll('.preset-btn').forEach(btn => btn.classList.remove('active'));
  document.getElementById(presetName).classList.add('active');

  // Update pattern display
  const patternNumber = presetName.replace('preset', '');
  const patternEl = document.getElementById('currentPattern');
  if (patternEl) {
    patternEl.textContent = `パターン ${patternNumber}`;
  }
}

function toggleVolumeKnobMode() {
  // Deprecated: Knob is now always volume, click cycles patterns
}

function initUIControls() {
  // Volume Slider
  const volumeSlider = document.getElementById('volumeSlider');
  if (volumeSlider) {
    volumeSlider.addEventListener('input', (e) => {
      audioVolume = parseFloat(e.target.value);
      if (audioElement) {
        audioElement.volume = audioVolume;
      }
      const valDisplay = document.getElementById('volumeValue');
      if (valDisplay) valDisplay.textContent = Math.round(audioVolume * 100);
    });
  }

  // Existing Sliders
  const sliders = {
    'textRepeat': 'repeat',
    'speed': 'speed',
    'scatter': 'scatter',
    'thickness': 'thickness',
    'fontWeight': 'weight',
    'fontSize': 'size'
  };

  for (const [id, param] of Object.entries(sliders)) {
    const el = document.getElementById(id);
    if (el) {
      el.addEventListener('input', (e) => {
        const value = parseFloat(e.target.value);
        if (parameterRanges[param]) {
          parameterRanges[param].current = value;
        }
        updateParameterValue(param, value);
      });
    }
  }

  // Preset Buttons
  document.querySelectorAll('.preset-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const presetName = e.target.id;
      if (presetName) switchPreset(presetName);
    });
  });
}

// Initialize keyboard control on load
initKeyboardControl();
initUIControls();
// Also try MIDI as fallback
initMIDI();

// Audio analysis setup
let audioContext = null;
let analyser = null;
let audioSource = null;
let audioElement = null;
let audioDataArray = null;
let audioPlaying = false;

// Playlist management
let playlist = [];
let isLooping = true; // Always loop
let currentTrackIndex = -1;

// Preloaded music files with display names
const preloadedTracks = [
  { path: '/music/RvnnN.mp3', name: 'RvnnN' },
  { path: '/music/move.mp3', name: 'move' },
  { path: '/music/cosmos.mp3', name: 'cosmos' },
  { path: '/music/Heaven.mp3', name: 'Heaven' }
];

// Load preloaded tracks on startup
async function loadPreloadedTracks() {
  for (const trackInfo of preloadedTracks) {
    try {
      const response = await fetch(trackInfo.path);
      if (response.ok) {
        const track = {
          id: Date.now() + Math.random(),
          name: trackInfo.name,
          file: null,
          url: trackInfo.path
        };
        playlist.push(track);
        console.log(`✓ Loaded: ${trackInfo.name}`);
      }
    } catch (error) {
      console.log(`⚠️ Could not load: ${trackInfo.name}`);
    }
  }

  if (playlist.length > 0) {
    updateTrackList();
    console.log(`🎵 Loaded ${playlist.length} tracks`);

    // Load and auto-play first track (muted to bypass browser policy)
    setTimeout(() => {
      loadTrack(0);
      if (audioElement) {
        audioElement.muted = true;
        audioElement.play()
          .then(() => {
            audioPlaying = true;
            console.log('🎵 Auto-play started (muted)');
            // Unmute on first user interaction
            document.addEventListener('click', () => {
              if (audioElement.muted) {
                audioElement.muted = false;
                console.log('🔊 Audio unmuted');
              }
            }, { once: true });
          })
          .catch(error => {
            console.log('⚠️ Auto-play blocked. Click anywhere to start music.');
            // Set up fallback for user interaction
            hasStartedAudio = false;
          });
      }
    }, 500);
  }
}

// Auto-play on first user interaction
let hasStartedAudio = false;
function tryAutoPlay() {
  if (!hasStartedAudio && playlist.length > 0 && currentTrackIndex >= 0) {
    console.log('🎵 Starting audio on user interaction...');
    audioElement.muted = false; // Unmute for user-initiated play
    playAudio()
      .then(() => {
        hasStartedAudio = true;
        console.log('✅ Music started successfully!');
      })
      .catch(err => {
        console.log('❌ Could not start music:', err.message);
      });
  }
}

// Listen for any user interaction to start audio
document.addEventListener('click', tryAutoPlay, { once: true });
document.addEventListener('keydown', tryAutoPlay, { once: true });
document.addEventListener('touchstart', tryAutoPlay, { once: true });


// Auto-load tracks when page loads
window.addEventListener('load', () => {
  loadPreloadedTracks();
});

// Camera functions for face photo
async function startCamera() {
  try {
    const video = document.getElementById('cameraPreview');
    cameraStream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'user', width: 640, height: 480 }
    });
    video.srcObject = cameraStream;
    video.play();
    video.style.display = 'block';
    document.getElementById('capturePhoto').style.display = 'block';
    document.getElementById('photoStatus').textContent = 'カメラ起動中...';
  } catch (error) {
    console.error('Camera error:', error);
    document.getElementById('photoStatus').textContent = 'カメラエラー';
  }
}

async function startCameraForPattern5() {
  const video = document.getElementById('cameraPreview');
  const canvas = document.getElementById('photoCanvas');

  try {
    cameraStream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'user', width: 640, height: 480 }
    });
    video.srcObject = cameraStream;
    await video.play();

    // Start processing loop
    processVideoFrame();

    document.getElementById('photoStatus').textContent = '✓ カメラ起動中';
    console.log('✓ Camera started for pattern 5');
  } catch (error) {
    console.error('Camera error:', error);
    document.getElementById('photoStatus').textContent = 'カメラエラー';
  }
}

function processVideoFrame() {
  if (!cameraStream || currentPreset !== 'preset5') {
    return; // Stop if camera is off or not pattern 5
  }

  const video = document.getElementById('cameraPreview');
  const canvas = document.getElementById('photoCanvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });

  if (video.readyState === video.HAVE_ENOUGH_DATA) {
    // Set canvas size (larger for full screen)
    const size = 1024; // Larger canvas for better quality
    canvas.width = size;
    canvas.height = size;

    // Draw video frame (square crop, centered, mirrored)
    const videoSize = Math.min(video.videoWidth, video.videoHeight);
    const x = (video.videoWidth - videoSize) / 2;
    const y = (video.videoHeight - videoSize) / 2;

    // Apply blur filter
    ctx.filter = 'blur(2px)'; // Blur: 2

    // Mirror the image (flip horizontally)
    ctx.save();
    ctx.scale(-1, 1);
    ctx.drawImage(video, x, y, videoSize, videoSize, -size, 0, size, size);
    ctx.restore();

    ctx.filter = 'none'; // Reset filter

    // Get image data for processing
    const imageData = ctx.getImageData(0, 0, size, size);
    const data = imageData.data;

    // Image preprocessing parameters
    const gamma = 0.8;
    const blackPoint = 47; // Back to original value
    const whitePoint = 255;
    const contrast = 1.6; // High contrast (+60%)
    const threshold = 200; // High threshold to make bright areas pure white

    // Line parameters
    const lineSpacing = 6; // Distance between vertical lines (smaller = more detail)
    const minLineWidth = 0; // Minimum line width for bright areas
    const maxLineWidth = lineSpacing * 0.95; // Maximum line width (95% of spacing)
    const pixelHeight = 3; // Height of each pixel/rectangle (larger = bigger squares)

    // Convert to grayscale with adjustments
    const grayData = new Uint8Array(size * size);
    for (let i = 0; i < data.length; i += 4) {
      let r = data[i];
      let g = data[i + 1];
      let b = data[i + 2];

      // Convert to grayscale
      let gray = 0.299 * r + 0.587 * g + 0.114 * b;

      // Apply gamma
      gray = Math.pow(gray / 255, gamma) * 255;

      // Apply levels (black point / white point)
      gray = ((gray - blackPoint) / (whitePoint - blackPoint)) * 255;
      gray = Math.max(0, Math.min(255, gray));

      // Apply contrast
      gray = ((gray - 128) * contrast + 128);
      gray = Math.max(0, Math.min(255, gray));

      // Apply threshold (bright areas become pure white)
      if (gray > threshold) {
        gray = 255;
      }

      grayData[Math.floor(i / 4)] = gray;
    }

    // Clear canvas to white
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, size, size);

    // Draw vertical lines with varying thickness based on brightness
    ctx.fillStyle = 'black';
    for (let x = 0; x < size; x += lineSpacing) {
      for (let y = 0; y < size; y += pixelHeight) {
        const idx = y * size + x;
        const brightness = grayData[idx];

        // Calculate line width based on brightness
        // Darker = thicker line, Brighter = thinner line
        const darkness = 1 - (brightness / 255);
        const lineWidth = minLineWidth + (maxLineWidth - minLineWidth) * darkness;

        // Draw line segment (rectangle)
        if (lineWidth > 0.1) {
          ctx.fillRect(x, y, lineWidth, pixelHeight);
        }
      }
    }

    // Update texture
    if (facePhotoTexture) {
      facePhotoTexture.needsUpdate = true;
    } else {
      facePhotoTexture = new THREE.CanvasTexture(canvas);
    }
    hasFacePhoto = true;
  }

  // Continue processing
  requestAnimationFrame(processVideoFrame);
}

function stopCameraForPattern5() {
  if (cameraStream) {
    cameraStream.getTracks().forEach(track => track.stop());
    cameraStream = null;
    document.getElementById('photoStatus').textContent = '';
    console.log('✓ Camera stopped');
  }
}



function addTracksToPlaylist(files) {
  Array.from(files).forEach(file => {
    const track = {
      id: Date.now() + Math.random(),
      name: file.name,
      file: file,
      url: URL.createObjectURL(file)
    };
    playlist.push(track);
  });
  updateTrackList();

  // Auto-select first track if none selected
  if (currentTrackIndex === -1 && playlist.length > 0) {
    loadTrack(0);
  }
}

function removeTrack(index) {
  if (index === currentTrackIndex) {
    stopAudio();
  }
  URL.revokeObjectURL(playlist[index].url);
  playlist.splice(index, 1);

  if (currentTrackIndex >= playlist.length) {
    currentTrackIndex = playlist.length - 1;
  }

  updateTrackList();

  if (playlist.length === 0) {
    currentTrackIndex = -1;
  }
}

function updateTrackList() {
  const trackListEl = document.getElementById('trackList');
  trackListEl.innerHTML = '';

  playlist.forEach((track, index) => {
    const trackItem = document.createElement('div');
    trackItem.className = 'track-item';
    if (index === currentTrackIndex) {
      trackItem.classList.add('active');
    }

    const trackName = document.createElement('span');
    trackName.className = 'track-name';
    trackName.textContent = track.name; // Display name only

    trackItem.appendChild(trackName);

    // Click to play track
    trackItem.onclick = () => {
      loadTrack(index);
      playAudio();
    };
    trackItem.style.cursor = 'pointer';

    trackListEl.appendChild(trackItem);
  });
}

function loadTrack(index) {
  if (index < 0 || index >= playlist.length) return;

  const wasPlaying = audioPlaying;

  // Stop current track
  if (audioElement) {
    audioElement.pause();
    audioElement = null;
  }

  // Create audio context if not exists
  if (!audioContext) {
    audioContext = new (window.AudioContext || window.webkitAudioContext)();
  }

  // Stop mic if active
  if (micStream) {
    stopMic();
  }

  // Create new audio element
  audioElement = new Audio();
  audioElement.src = playlist[index].url;
  audioElement.load();

  // Update track display
  const trackDisplay = document.getElementById('currentTrackDisplay');
  if (trackDisplay) {
    trackDisplay.textContent = `♪ ${playlist[index].name}`;
  }
  audioElement.addEventListener('ended', () => {
    if (isLooping) {
      // Loop mode: play next track or restart from beginning
      const nextIndex = (currentTrackIndex + 1) % playlist.length;
      loadTrack(nextIndex);
      playAudio();
    } else {
      // No loop: just stop
      audioPlaying = false;
    }
  });

  // Create analyser
  if (!analyser) {
    analyser = audioContext.createAnalyser();
    analyser.fftSize = 256;
    audioDataArray = new Uint8Array(analyser.frequencyBinCount);
  }

  // Connect audio source
  if (audioSource) {
    audioSource.disconnect();
  }
  audioSource = audioContext.createMediaElementSource(audioElement);
  audioSource.connect(analyser);
  analyser.connect(audioContext.destination);

  currentTrackIndex = index;
  updateTrackList();

  // Resume playing if was playing
  if (wasPlaying) {
    playAudio();
  }
}

function playAudio() {
  if (audioElement) {
    return audioElement.play()
      .then(() => {
        audioPlaying = true;
        console.log('Audio playing:', audioPlaying);
      })
      .catch(error => {
        if (error.name === 'NotAllowedError') {
          console.log('🔇 Autoplay prevented. Waiting for user interaction.');
        } else {
          console.warn('Play failed:', error);
        }
        audioPlaying = false;
        // Don't re-throw, just return rejected promise to let caller handle if needed
        return Promise.reject(error);
      });
  }
  return Promise.reject('No audio element');
}

function pauseAudio() {
  if (audioElement) {
    audioElement.pause();
    audioPlaying = false;
  }
}

function stopAudio() {
  if (audioElement) {
    audioElement.pause();
    audioElement.currentTime = 0;
    audioPlaying = false;
  }
}

function toggleLoop() {
  isLooping = !isLooping;
  const loopBtn = document.getElementById('audioLoop');
  if (isLooping) {
    loopBtn.classList.add('active');
  } else {
    loopBtn.classList.remove('active');
  }
}

let micStream = null;
let micSource = null;

async function setupMic() {
  try {
    // Create audio context if not exists
    if (!audioContext) {
      audioContext = new (window.AudioContext || window.webkitAudioContext)();
    }

    // Stop file playback if active
    if (audioElement) {
      audioElement.pause();
      audioPlaying = false;
    }

    // Request microphone access
    micStream = await navigator.mediaDevices.getUserMedia({ audio: true });

    // Create analyser
    if (!analyser) {
      analyser = audioContext.createAnalyser();
      analyser.fftSize = 256;
      audioDataArray = new Uint8Array(analyser.frequencyBinCount);
    }

    // Connect mic source
    if (micSource) {
      micSource.disconnect();
    }
    micSource = audioContext.createMediaStreamSource(micStream);
    micSource.connect(analyser);

    audioPlaying = true;
    return true;
  } catch (error) {
    console.error('Microphone access denied:', error);
    alert('マイクへのアクセスが拒否されました。ブラウザの設定を確認してください。');
    return false;
  }
}

function stopMic() {
  if (micStream) {
    micStream.getTracks().forEach(track => track.stop());
    micStream = null;
  }
  if (micSource) {
    micSource.disconnect();
    micSource = null;
  }
  audioPlaying = false;
}

function getAudioData() {
  if (!analyser || !audioPlaying) {
    return {
      bass: 0,
      mid: 0,
      treble: 0,
      overall: 0,
      spectrum: new Float32Array(128)
    };
  }

  analyser.getByteFrequencyData(audioDataArray);

  // Split frequency ranges
  const bass = audioDataArray.slice(0, 10).reduce((a, b) => a + b, 0) / 10 / 255;
  const mid = audioDataArray.slice(10, 50).reduce((a, b) => a + b, 0) / 40 / 255;
  const treble = audioDataArray.slice(50, 100).reduce((a, b) => a + b, 0) / 50 / 255;
  const overall = audioDataArray.reduce((a, b) => a + b, 0) / audioDataArray.length / 255;

  // Create spectrum array (128 values, normalized 0-1)
  const spectrum = new Float32Array(128);
  for (let i = 0; i < 128; i++) {
    spectrum[i] = audioDataArray[i] / 255;
  }

  return { bass, mid, treble, overall, spectrum };
}

// Auto-load music files from public/music folder
async function loadDefaultMusic() {
  const musicFiles = [
    { name: 'Heaven', url: '/music/Heaven.mp3' },
    { name: 'RvnnN', url: '/music/RvnnN.mp3' },
    { name: 'cosmos', url: '/music/cosmos.mp3' },
    { name: 'move', url: '/music/move.mp3' }
  ];

  // Clear existing playlist and add music files (prevent duplicates)
  playlist = [];
  musicFiles.forEach(file => {
    playlist.push(file);
  });

  // Update UI (internal state only, elements hidden via CSS)
  updateTrackList();


  // Load first track immediately
  if (playlist.length > 0) {
    loadTrack(0);

    // Try to auto-play, but don't fail silently
    console.log('🎵 Attempting to auto-play music...');
    playAudio().then(() => {
      console.log('✅ Music started successfully!');
    }).catch((err) => {
      console.log('⚠️ Auto-play blocked. Setting up interaction listeners...');

      // Set up listener for ANY user interaction
      let musicStarted = false;
      const startMusic = (eventType) => {
        if (musicStarted) return; // Prevent multiple attempts

        console.log(`🎵 User interaction detected (${eventType}), attempting to start music...`);
        playAudio().then(() => {
          console.log('✅ Music started after user interaction!');
          musicStarted = true;
          // Remove all listeners after successful start
          document.removeEventListener('click', clickHandler);
          document.removeEventListener('touchstart', touchHandler);
          document.removeEventListener('keydown', keyHandler);
          document.body.removeEventListener('mousemove', moveHandler);
        }).catch(e => {
          console.log('❌ Still blocked, will retry on next interaction:', e.message);
          // Don't remove listeners, keep trying
        });
      };

      const clickHandler = () => startMusic('click');
      const touchHandler = () => startMusic('touch');
      const keyHandler = () => startMusic('keydown');
      const moveHandler = () => startMusic('mousemove');

      document.addEventListener('click', clickHandler);
      document.addEventListener('touchstart', touchHandler);
      document.addEventListener('keydown', keyHandler);
      // Only try mousemove once after a delay
      setTimeout(() => {
        document.body.addEventListener('mousemove', moveHandler, { once: true });
      }, 1000);
    });
  }
}

// Call on page load
window.addEventListener('load', () => {
  loadDefaultMusic();
});

// Create torus geometry (will be updated dynamically)
// Create initial torus geometry - smaller to fit 9:16 aspect ratio
let geometry = new THREE.TorusGeometry(1.5, torusThickness, 128, 128);

// Custom shader material
const material = new THREE.ShaderMaterial({
  uniforms: {
    uTime: { value: 0 },
    uColorOffset: { value: 0 },
    uColor1: { value: new THREE.Vector3(41 / 255, 85 / 255, 217 / 255) },
    uColor2: { value: new THREE.Vector3(39 / 255, 147 / 255, 242 / 255) },
    uColor3: { value: new THREE.Vector3(242 / 255, 193 / 255, 46 / 255) },
    uColor4: { value: new THREE.Vector3(242 / 255, 62 / 255, 46 / 255) },
    uColor5: { value: new THREE.Vector3(13 / 255, 13 / 255, 13 / 255) },
    uAudioData: { value: new Float32Array(128) },
    uAudioStrength: { value: 0.0 },
    uFlat: { value: 0.0 } // 1.0 for flat shading (2D look)
  },
  vertexShader: `
    varying vec3 vPosition;
    varying vec3 vNormal;
    varying vec2 vUv;
    uniform float uTime;
    uniform float uAudioData[128];
    uniform float uAudioStrength;
    
    void main() {
      vPosition = position;
      vNormal = normalize(normalMatrix * normal);
      vUv = uv;
      
      // Calculate angle around the torus (0 to 2PI)
      float angle = uv.x * 6.28318; // 2 * PI
      
      // Map angle to audio data index (0-127)
      int audioIndex = int(mod(angle / 6.28318 * 128.0, 128.0));
      float audioValue = uAudioData[audioIndex];
      
      // Displace vertices outward based on audio
      vec3 displaced = position + normal * audioValue * uAudioStrength;
      
      gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);
    }
  `,
  fragmentShader: `
    uniform float uTime;
    uniform float uColorOffset;
    uniform vec3 uColor1;
    uniform vec3 uColor2;
    uniform vec3 uColor3;
    uniform vec3 uColor4;
    uniform vec3 uColor5;
    uniform float uFlat;
    varying vec3 vPosition;
    varying vec3 vNormal;
    varying vec2 vUv;
    
    vec3 getGradientColor(float t, float hueShift) {
      t = mod(t + hueShift, 1.0);
      vec3 colors[6];
      colors[0] = uColor1;
      colors[1] = uColor2;
      colors[2] = uColor3;
      colors[3] = uColor4;
      colors[4] = uColor5;
      colors[5] = uColor1;
      float scaledT = t * 5.0;
      int index = int(floor(scaledT));
      float localT = fract(scaledT);
      vec3 color1 = colors[index];
      vec3 color2 = colors[index + 1];
      return mix(color1, color2, smoothstep(0.0, 1.0, localT));
    }
    
    void main() {
      float gradientT = vUv.x;
      vec3 baseColor = getGradientColor(gradientT, uColorOffset);
      
      if (uFlat > 0.5) {
        // Flat shading (2D look) - no lighting
        gl_FragColor = vec4(baseColor, 1.0);
      } else {
        // 3D shading with lighting
        vec3 lightDir = normalize(vec3(0.5, 0.8, 1.0));
        float diffuse = max(dot(vNormal, lightDir), 0.0);
        float ambient = 0.5;
        vec3 viewDir = normalize(cameraPosition - vPosition);
        float rim = 1.0 - max(dot(viewDir, vNormal), 0.0);
        rim = pow(rim, 3.0) * 0.3;
        float lighting = ambient + diffuse * 0.5 + rim;
    vec3 finalColor = baseColor * lighting;
        gl_FragColor = vec4(finalColor, 1.0);
      }
    }
  `,
  side: THREE.DoubleSide
});

const torus = new THREE.Mesh(geometry, material);
scene.add(torus);

// Pattern 2: Stadium bouncing text
let bouncingTextSprites = [];
let stadiumBackground = null;
// Keep ribbons array defined to prevent errors in other parts of the code
let ribbons = [];
let pattern2BackgroundSprites = []; // Animated ASCII sprites for Pattern 2

// Function to create animated ASCII background sprites
function createAsciiBackgroundSprites(text) {
  // Clear existing sprites
  pattern2BackgroundSprites.forEach(sprite => {
    scene.remove(sprite);
    if (sprite.material.map) sprite.material.map.dispose();
    sprite.material.dispose();
  });
  pattern2BackgroundSprites = [];

  // Characters to use: input text + sparkles
  const sparkles = ['.', '*'];
  const inputChars = text && text.length > 0 ? text.split('') : [];
  const allChars = [...inputChars, ...sparkles];

  // Create grid of sprites
  const numCols = 40;
  const numRows = 30;
  const spacing = 0.5;

  for (let row = 0; row < numRows; row++) {
    for (let col = 0; col < numCols; col++) {
      // Pick random character
      const char = allChars[Math.floor(Math.random() * allChars.length)];

      const canvas = document.createElement('canvas');
      canvas.width = 64;
      canvas.height = 64;
      const ctx = canvas.getContext('2d');

      ctx.font = '32px "Courier New", monospace';
      ctx.fillStyle = 'rgba(0, 0, 0, 0.3)'; // Darker black (increased from 0.1)
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(char, 32, 32);

      const texture = new THREE.CanvasTexture(canvas);
      const spriteMaterial = new THREE.SpriteMaterial({
        map: texture,
        transparent: true,
        depthTest: false
      });
      const sprite = new THREE.Sprite(spriteMaterial);

      // Position
      const x = (col - numCols / 2) * spacing;
      const y = (row - numRows / 2) * spacing;
      sprite.position.set(x, y, -5); // Behind torus
      sprite.scale.set(0.4, 0.4, 1);

      // Animation data
      sprite.userData = {
        char: char,
        baseX: x,
        baseY: y,
        phase: Math.random() * Math.PI * 2,
        speed: 0.5 + Math.random() * 0.5,
        allChars: allChars // Store for changing characters
      };

      sprite.renderOrder = -1; // Render behind everything
      scene.add(sprite);
      pattern2BackgroundSprites.push(sprite);
    }
  }
}

// Function to create a stick figure
function createStickFigure() {
  const figure = new THREE.Group();

  // Head (circle)
  const headGeometry = new THREE.CircleGeometry(0.3, 16);
  const headMaterial = new THREE.MeshBasicMaterial({ color: 0x000000 });
  const head = new THREE.Mesh(headGeometry, headMaterial);
  head.position.y = 0.6;
  figure.add(head);

  // Body (line - using thin cylinder)
  const bodyGeometry = new THREE.CylinderGeometry(0.05, 0.05, 0.8, 8);
  const bodyMaterial = new THREE.MeshBasicMaterial({ color: 0x000000 });
  const body = new THREE.Mesh(bodyGeometry, bodyMaterial);
  body.rotation.z = Math.PI / 2;
  body.position.y = 0;
  figure.add(body);

  // Arms (lines)
  const armGeometry = new THREE.CylinderGeometry(0.04, 0.04, 0.5, 8);
  const armMaterial = new THREE.MeshBasicMaterial({ color: 0x000000 });

  const leftArm = new THREE.Mesh(armGeometry, armMaterial.clone());
  leftArm.position.set(-0.15, 0.3, 0);
  leftArm.rotation.z = Math.PI / 4;
  figure.add(leftArm);

  const rightArm = new THREE.Mesh(armGeometry, armMaterial.clone());
  rightArm.position.set(0.15, 0.3, 0);
  rightArm.rotation.z = -Math.PI / 4;
  figure.add(rightArm);

  // Legs (lines)
  const legGeometry = new THREE.CylinderGeometry(0.04, 0.04, 0.6, 8);
  const legMaterial = new THREE.MeshBasicMaterial({ color: 0x000000 });

  const leftLeg = new THREE.Mesh(legGeometry, legMaterial.clone());
  leftLeg.position.set(-0.1, -0.6, 0);
  leftLeg.rotation.z = Math.PI / 6;
  figure.add(leftLeg);

  const rightLeg = new THREE.Mesh(legGeometry, legMaterial.clone());
  rightLeg.position.set(0.1, -0.6, 0);
  rightLeg.rotation.z = -Math.PI / 6;
  figure.add(rightLeg);

  // User data for animation
  figure.userData = {
    posX: 20 + Math.random() * 10,
    posY: -3 + (Math.random() - 0.5) * 2
  };

  return figure;
}

let stickFigures = []; // Running stick figures

// Load stadium background
const textureLoader = new THREE.TextureLoader();
textureLoader.load('/stadium.jpg', (texture) => {
  stadiumBackground = texture;
  console.log('✅ Stadium background loaded');
}, undefined, (err) => {
  console.error('❌ Failed to load stadium background:', err);
});


// Add a light for the 3D tubes
const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
scene.add(ambientLight);
const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
directionalLight.position.set(5, 5, 5);
scene.add(directionalLight);

// Thermographic background
const bgGeometry = new THREE.PlaneGeometry(20, 20);
const bgMaterial = new THREE.ShaderMaterial({
  uniforms: {
    uTime: { value: 0 },
    uSmallBlobs: { value: 0.0 } // 0 = large blobs (Pattern 3), 1 = small blobs (Pattern 2)
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform float uTime;
    uniform float uSmallBlobs;
    varying vec2 vUv;
    
    vec2 pixelate(vec2 uv, float resolution) {
      return floor(uv * resolution) / resolution;
    }
    
    // Simplex noise function
    vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
    vec2 mod289(vec2 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
    vec3 permute(vec3 x) { return mod289(((x*34.0)+1.0)*x); }
    
    float snoise(vec2 v) {
      const vec4 C = vec4(0.211324865405187, 0.366025403784439, -0.577350269189626, 0.024390243902439);
      vec2 i  = floor(v + dot(v, C.yy));
      vec2 x0 = v - i + dot(i, C.xx);
      vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
      vec4 x12 = x0.xyxy + C.xxzz;
      x12.xy -= i1;
      i = mod289(i);
      vec3 p = permute(permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
      vec3 m = max(0.5 - vec3(dot(x0,x0), dot(x12.xy,x12.xy), dot(x12.zw,x12.zw)), 0.0);
      m = m*m;
      m = m*m;
      vec3 x = 2.0 * fract(p * C.www) - 1.0;
      vec3 h = abs(x) - 0.5;
      vec3 ox = floor(x + 0.5);
      vec3 a0 = x - ox;
      m *= 1.79284291400159 - 0.85373472095314 * (a0*a0 + h*h);
      vec3 g;
      g.x  = a0.x  * x0.x  + h.x  * x0.y;
      g.yz = a0.yz * x12.xz + h.yz * x12.yw;
      return 130.0 * dot(m, g);
    }
    
    float fbm(vec2 p) {
      float value = 0.0;
      float amplitude = 0.5;
      for(int i = 0; i < 4; i++) {
        value += amplitude * snoise(p);
        p *= 2.0;
        amplitude *= 0.5;
      }
      return value;
    }
    
    void main() {
      // Low resolution UV for pixelated effect
      vec2 pixelUv = pixelate(vUv, 128.0);
      
      // Adjust scale based on blob size setting
      float baseScale = mix(4.0, 6.0, uSmallBlobs); // Scale 6 for Pattern 3 blobs
      float speedMult = mix(1.0, 1.5, uSmallBlobs); // Smaller blobs move faster
      
      // Multi-directional organic noise for amoeba-like movement
      vec2 p1 = pixelUv * baseScale + vec2(uTime * 0.3 * speedMult, uTime * 0.2 * speedMult);
      float n1 = fbm(p1);
      
      vec2 p2 = pixelUv * (baseScale * 0.875) - vec2(uTime * 0.25 * speedMult, uTime * 0.18 * speedMult);
      float n2 = fbm(p2);
      
      float angle = uTime * 0.4 * speedMult;
      vec2 p3 = pixelUv * (baseScale * 1.125);
      p3 = vec2(
        p3.x * cos(angle) - p3.y * sin(angle),
        p3.x * sin(angle) + p3.y * cos(angle)
      );
      float n3 = fbm(p3);
      
      // Combine layers for complex amoeba-like movement
      float n = (n1 * 0.5 + n2 * 0.3 + n3 * 0.2);
      
      // Gray base background
      vec3 baseGray = vec3(0.75, 0.75, 0.75); // #C0C0C0
      
      // Neon gradient colors for amoeba blobs - rainbow gradient
      vec3 neonCyan = vec3(0.0, 1.0, 1.0);      // Electric cyan (#00FFFF)
      vec3 neonLime = vec3(0.6, 1.0, 0.0);      // Neon lime/yellow-green (#99FF00)
      vec3 neonOrange = vec3(1.0, 0.6, 0.0);    // Neon orange (#FF9900)
      vec3 neonPink = vec3(1.0, 0.2, 0.8);      // Neon pink/magenta (#FF33CC)
      vec3 neonMagenta = vec3(1.0, 0.0, 1.0);   // Pure magenta (#FF00FF)
      
      // Create amoeba blob effect with bleeding/bleeding edges
      // Lower threshold and softer transitions for bleeding effect
      float threshold = 0.2;
      float bleedRange = 0.35; // Wider range for softer bleed
      float blobIntensity = smoothstep(threshold, threshold + bleedRange, n);
      
      // More distinct gradient within the blobs - increased magenta range
      vec3 blobColor;
      if (n < 0.30) {
        blobColor = neonCyan;
      } else if (n < 0.43) {
        blobColor = mix(neonCyan, neonLime, (n - 0.30) / 0.13);
      } else if (n < 0.48) {
        // Reduced orange range (only 5%)
        blobColor = mix(neonLime, neonOrange, (n - 0.43) / 0.05);
      } else if (n < 0.68) {
        // Increased pink range
        blobColor = mix(neonOrange, neonPink, (n - 0.48) / 0.20);
      } else {
        // Maximum magenta range (32% of total)
        blobColor = mix(neonPink, neonMagenta, (n - 0.68) / 0.32);
      }
      
      // Add soft glow/bleed effect around the edges
      float glowIntensity = smoothstep(threshold - 0.1, threshold + bleedRange + 0.1, n);
      vec3 glowColor = mix(baseGray, blobColor, glowIntensity * 0.3); // Subtle glow
      
      // Mix gray background with neon blobs and glow
      vec3 color = mix(glowColor, blobColor, blobIntensity);
      
      gl_FragColor = vec4(color, 1.0);
    }
  `,
  side: THREE.DoubleSide
});

const thermographicBg = new THREE.Mesh(bgGeometry, bgMaterial);
thermographicBg.position.z = -5;
thermographicBg.visible = false;  // Hidden by default
scene.add(thermographicBg);



let currentText = '';
let fontWeight = 400;
let fontSize = 120;

// Function to create sphere texture with text wrapped around it
function createSphereTextTexture(text) {
  const canvas = document.createElement('canvas');
  const size = 2048; // High resolution for better quality
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d');

  // Fill with transparent background
  context.fillStyle = 'rgba(0, 0, 0, 0)';
  context.fillRect(0, 0, size, size);

  // Set text properties
  context.font = `${fontWeight} ${fontSize * 1.5}px "Noto Sans JP", sans-serif`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillStyle = 'white';

  // Use textRepeatCount to control text density (number of rows)
  // More repeat = more text rows
  const rows = Math.max(3, Math.min(textRepeatCount, 12)); // Limit 3-12 rows to prevent overcrowding
  const cols = Math.ceil(rows * 1.5); // Columns proportional to rows
  const cellWidth = size / cols;
  const cellHeight = size / rows;

  let charIndex = 0;
  const textLength = text.length;

  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const char = text[charIndex % textLength];
      const x = col * cellWidth + cellWidth / 2;
      const y = row * cellHeight + cellHeight / 2;

      // Account for sphere distortion - characters near poles need to be wider
      const normalizedY = (row / (rows - 1)) * 2 - 1; // -1 to 1
      const distortion = Math.cos(normalizedY * Math.PI / 2);

      context.save();
      context.translate(x, y);
      // Reduce text size near poles to prevent overlap
      const scale = Math.max(distortion, 0.3);
      context.scale(1 / scale, 1);
      context.fillText(char, 0, 0);
      context.restore();

      charIndex++;
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

// Text sprites
let textSprites = [];




// Texture cache to prevent recreating textures for same char/style
let textureCache = {};

function clearTextureCache() {
  Object.values(textureCache).forEach(t => t.dispose());
  textureCache = {};
}

function createTextTexture(text, color = 'white') {
  // Create cache key based on text, color, weight, and size
  // Use current fontWeight for all patterns
  const weight = fontWeight;
  const cacheKey = `${text}_${color}_${weight}_${fontSize}`;

  if (textureCache[cacheKey]) {
    return textureCache[cacheKey];
  }

  const canvas = document.createElement('canvas');
  const size = 256;
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d');

  // Transparent background
  context.clearRect(0, 0, size, size);

  context.font = `${fontWeight} ${fontSize}px "Noto Sans JP", sans-serif`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillStyle = color;
  context.fillText(text, size / 2, size / 2);

  const texture = new THREE.CanvasTexture(canvas);
  textureCache[cacheKey] = texture;
  return texture;
}

// Create a texture with repeated text for the ribbon
function createRibbonTextTexture(text) {
  const canvas = document.createElement('canvas');
  // Make canvas wide enough for repeated text
  const width = 2048;
  const height = 128;
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');

  // Transparent background
  context.clearRect(0, 0, width, height);

  const fontSize = 60;
  const fontWeight = 'bold';
  context.font = `${fontWeight} ${fontSize}px "Noto Sans JP", sans-serif`;
  context.textAlign = 'left';
  context.textBaseline = 'middle';
  context.fillStyle = 'white';

  // Repeat text to fill the width
  const textString = text + '   '; // Add spacing
  const textWidth = context.measureText(textString).width;
  const repeatCount = Math.ceil(width / textWidth) + 1;

  for (let i = 0; i < repeatCount; i++) {
    context.fillText(textString, i * textWidth, height / 2);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  // Adjust repeat based on ribbon length? 
  // For now, let's just stretch it or repeat it
  texture.repeat.set(2, 1);
  return texture;
}

// Track last text for Pattern 2 to avoid unnecessary regeneration
let lastPattern2Text = null;

function updateTextOnTorus(text) {
  // Clear texture cache when updating all text (likely param change)
  // But we can keep it if only text content changed... 
  // For simplicity and to ensure params update, we clear on param changes.
  // Since updateTextOnTorus is called on param changes, we don't need to clear explicitly unless memory concern.
  // Let's keep cache growing for now, it's small (chars * colors).

  // Clean up existing sprites ONLY if preset changed or we need a full reset
  // For Pattern 5, we want to reuse sprites to avoid stuttering
  if (currentPreset !== 'preset5' || (textSprites.length > 0 && !textSprites[0].userData.isPattern5)) {
    textSprites.forEach(sprite => {
      scene.remove(sprite);
      if (sprite.geometry) sprite.geometry.dispose();
      if (sprite.material.map) sprite.material.map.dispose();
      sprite.material.dispose();
    });
    textSprites = [];
  }

  currentText = text;
  const preset = gradientPresets[currentPreset];


  // Pattern 2: Create ASCII background sprites
  // Only update if text content changed or preset just switched to 2
  if (currentPreset === 'preset2') {
    if (text !== lastPattern2Text || pattern2BackgroundSprites.length === 0) {
      createAsciiBackgroundSprites(text);
      lastPattern2Text = text;
    }
  }
  // No special text handling needed - torus will be shown based on preset.showTorus


  // Pattern 5: Vertical flowing text lanes (no camera)
  if (currentPreset === 'preset5') {
    // Use default text if empty so it keeps moving/showing something
    const displayText = text || 'text...';

    // Create background lanes first
    const laneCount = Math.max(1, textRepeatCount);
    const actualLaneCount = laneCount;
    // Fixed lane width, independent of thickness
    const baseLaneWidth = 0.6;
    const screenWidth = actualLaneCount * baseLaneWidth;
    const laneWidth = baseLaneWidth;

    // Reuse or create background planes
    let bgIndex = 0;

    // Filter existing background planes
    const existingBgs = textSprites.filter(s => s.userData.isBackground);
    const existingSprites = textSprites.filter(s => s.userData.isPattern5Text);

    // We need to rebuild the main textSprites array with preserved objects
    const newTextSprites = [];

    for (let lane = 0; lane < actualLaneCount; lane++) {
      const goingDown = lane % 2 === 0;
      const bgColor = goingDown ? 0x0000FF : 0xFFFFFF;

      let bgPlane;
      if (bgIndex < existingBgs.length) {
        bgPlane = existingBgs[bgIndex];
        bgPlane.visible = true;
        // Update material color if needed
        if (bgPlane.material.color.getHex() !== bgColor) {
          bgPlane.material.color.setHex(bgColor);
        }
        // Update geometry size if width changed (scale is better for perf)
        bgPlane.scale.set(laneWidth / bgPlane.userData.initialWidth, 1, 1);
      } else {
        const bgGeometry = new THREE.PlaneGeometry(1, 40); // Base width 1
        const bgMaterial = new THREE.MeshBasicMaterial({
          color: bgColor,
          transparent: false,
          side: THREE.DoubleSide
        });
        bgPlane = new THREE.Mesh(bgGeometry, bgMaterial);
        bgPlane.userData = { isBackground: true, initialWidth: 1, isPattern5: true };
        bgPlane.scale.set(laneWidth, 1, 1);
        scene.add(bgPlane);
      }

      // Update position
      const x = -screenWidth / 2 + lane * laneWidth + laneWidth / 2;
      bgPlane.position.set(x, 0, -0.1);
      bgPlane.renderOrder = 0;

      bgPlane.userData.laneIndex = lane;
      bgPlane.userData.laneCount = actualLaneCount;

      newTextSprites.push(bgPlane);
      bgIndex++;
    }

    // Hide unused backgrounds
    for (let i = bgIndex; i < existingBgs.length; i++) {
      existingBgs[i].visible = false;
      newTextSprites.push(existingBgs[i]); // Keep in array for reuse
    }

    // Create text sprites
    const chars = displayText.split('');
    const charsPerLane = 20; // Fixed number of chars per lane for filling screen

    let spriteIndex = 0;

    for (let lane = 0; lane < actualLaneCount; lane++) {
      const goingDown = lane % 2 === 0;
      const textColor = goingDown ? 'white' : 'blue';

      for (let i = 0; i < charsPerLane; i++) {
        const char = chars[i % chars.length];

        let sprite;
        // Check if we have a reusable sprite with same char and color
        // Optimization: Just reuse any sprite and update texture if needed
        if (spriteIndex < existingSprites.length) {
          sprite = existingSprites[spriteIndex];
          sprite.visible = true;

          // Check if texture update needed (char, color, weight, or size changed)
          if (sprite.userData.char !== char ||
            sprite.userData.color !== textColor ||
            sprite.userData.weight !== fontWeight ||
            sprite.userData.size !== fontSize) {
            const texture = createTextTexture(char, textColor);
            // Don't dispose map if it's cached!
            // if (sprite.material.map) sprite.material.map.dispose();
            sprite.material.map = texture;
            sprite.userData.char = char;
            sprite.userData.color = textColor;
            sprite.userData.weight = fontWeight;
            sprite.userData.size = fontSize;
          }
        } else {
          const texture = createTextTexture(char, textColor);
          const spriteMaterial = new THREE.SpriteMaterial({
            map: texture,
            transparent: true,
            depthTest: false
          });
          sprite = new THREE.Sprite(spriteMaterial);
          sprite.userData = {
            isPattern5Text: true,
            isPattern5: true,
            char: char,
            color: textColor,
            weight: fontWeight,
            size: fontSize
          };
          scene.add(sprite);
        }

        // Scale based on fontSize (base 0.8 at size 120)
        // Ensure scale is updated even for reused sprites
        const scale = fontSize / 150;
        sprite.scale.set(scale, scale, 1);
        sprite.renderOrder = 1;

        // Initial position (X only, Y updated in animate)
        const laneX = -screenWidth / 2 + lane * laneWidth + laneWidth / 2;

        // Scatter effect
        const randomSeed = lane * 100 + i;
        const scatterX = (Math.sin(randomSeed) * 0.5) * (scatterAmount / 100);

        sprite.position.set(laneX + scatterX, 0, 0);

        sprite.userData.laneIndex = lane;
        sprite.userData.charIndex = i;
        sprite.userData.speed = goingDown ? -1 : 1;
        sprite.userData.laneCount = actualLaneCount;

        newTextSprites.push(sprite);
        spriteIndex++;
      }
    }

    // Hide unused sprites
    for (let i = newTextSprites.length; i < existingSprites.length; i++) {
      existingSprites[i].visible = false;
    }

    textSprites = newTextSprites;
    return;
  }

  // Other patterns: use text
  if (!text) return;

  // Create repeated text
  const repeatedText = text.repeat(textRepeatCount);
  const chars = repeatedText.split('');

  const textColor = (currentPreset === 'preset1' || currentPreset === 'preset2' || currentPreset === 'preset3' || currentPreset === 'preset4') ? 'white' : 'black';

  chars.forEach((char, index) => {
    const texture = createTextTexture(char, textColor);

    const spriteMaterial = new THREE.SpriteMaterial({
      map: texture,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1
    });
    const sprite = new THREE.Sprite(spriteMaterial);
    // Scale based on fontSize (base 0.6 at size 120)
    const scale = fontSize / 200;
    sprite.scale.set(scale, scale, 1);
    sprite.renderOrder = 999;
    sprite.userData.index = index;
    sprite.userData.totalChars = chars.length;
    sprite.userData.repeatIndex = Math.floor(index / text.length);
    textSprites.push(sprite);
    scene.add(sprite);
  });
}

function updateGradientColors(presetName) {
  currentPreset = presetName;

  // Update active button state
  document.querySelectorAll('.preset-btn').forEach(btn => {
    if (btn.id === presetName) {
      btn.classList.add('active');
    } else {
      btn.classList.remove('active');
    }
  });

  // Update UI colors based on preset
  // Pattern 2 now uses black UI (opposite of others)
  const isDarkBackground = currentPreset === 'preset1' || currentPreset === 'preset3' || currentPreset === 'preset4';

  if (isDarkBackground) {
    document.body.classList.add('light-theme');
  } else {
    document.body.classList.remove('light-theme');
  }

  const uiColor = isDarkBackground ? 'white' : 'black';

  // Reset camera for all presets first
  camera.position.set(0, 0, 10);
  camera.lookAt(0, 0, 0);

  // Update background
  const preset = gradientPresets[presetName];
  if (preset.background) {
    scene.background = new THREE.Color(preset.background);
  }

  material.uniforms.uColor1.value.set(preset.colors[0][0] / 255, preset.colors[0][1] / 255, preset.colors[0][2] / 255);
  material.uniforms.uColor2.value.set(preset.colors[1][0] / 255, preset.colors[1][1] / 255, preset.colors[1][2] / 255);
  material.uniforms.uColor3.value.set(preset.colors[2][0] / 255, preset.colors[2][1] / 255, preset.colors[2][2] / 255);
  material.uniforms.uColor4.value.set(preset.colors[3][0] / 255, preset.colors[3][1] / 255, preset.colors[3][2] / 255);
  material.uniforms.uColor5.value.set(preset.colors[4][0] / 255, preset.colors[4][1] / 255, preset.colors[4][2] / 255);

  // Set flat shading for preset2
  material.uniforms.uFlat.value = (presetName === 'preset2') ? 1.0 : 0.0;

  // Toggle Dark UI for Black Theme (Preset 2 only)
  const controls = document.getElementById('controls');
  if (presetName === 'preset2') {
    controls.classList.add('dark-ui');
  } else {
    controls.classList.remove('dark-ui');
  }

  scene.background = new THREE.Color(preset.background);
  document.body.style.backgroundColor = preset.background;

  // Show/hide geometry based on preset
  if (presetName === 'preset2') {
    // Pattern 2: Show torus and ASCII sprites
    torus.visible = true;
    ribbons.forEach(ribbon => ribbon.visible = false);
    bouncingTextSprites.forEach(sprite => sprite.visible = false);
    stickFigures.forEach(figure => { if (figure) figure.visible = false; });
    pattern2BackgroundSprites.forEach(sprite => sprite.visible = true);
    // Hide Pattern 5 text sprites
    textSprites.forEach(sprite => sprite.visible = false);
  } else {
    // Other patterns: Show torus (if needed), hide ribbons and box
    torus.visible = preset.showTorus;
    ribbons.forEach(ribbon => ribbon.visible = false);
    bouncingTextSprites.forEach(sprite => sprite.visible = false);
    pattern2BackgroundSprites.forEach(sprite => sprite.visible = false);

    // Pattern 5 text sprites handled by updateTextOnTorus, but hide if not Pattern 5
    if (presetName !== 'preset5') {
      textSprites.forEach(sprite => sprite.visible = false);
    }
  }

  // Show/hide thermographic background
  thermographicBg.visible = preset.thermographicBg || false;

  // Update text input border
  const textInputEl = document.getElementById('textInput');
  if (textInputEl) {
    textInputEl.style.borderColor = uiColor;
    textInputEl.style.color = uiColor;
  }

  // Update track display color
  const trackDisplay = document.getElementById('currentTrackDisplay');
  if (trackDisplay) {
    trackDisplay.style.color = uiColor;
  }

  // Get current text and update
  const textInput = document.getElementById('textInput');
  let text = textInput ? textInput.value : currentText;

  // Use default text if empty, to ensure something is shown
  if (currentPreset === 'preset2') text = "GOAL";
  else if (currentPreset === 'preset5') text = "CASCADE";
  else text = "TEXT";
  if (textInput && textInput.value) text = textInput.value; // Override with user input if available


  updateTextOnTorus(text);
}

// UI Controls
let firstTextInput = true; // Track if this is the first text input
document.getElementById('textInput').addEventListener('input', (e) => {
  updateTextOnTorus(e.target.value);

  // Auto-play music on first text input
  if (firstTextInput && e.target.value.length > 0) {
    firstTextInput = false;
    if (playlist.length > 0 && !audioPlaying) {
      console.log('Starting music on first text input');
      if (currentTrackIndex === -1) {
        loadTrack(0);
      }
      playAudio();
    }
  }
});

// Audio play button
document.getElementById('audioPlay').addEventListener('click', () => {
  if (playlist.length > 0) {
    if (currentTrackIndex === -1) {
      loadTrack(0);
    }
    playAudio();
  }
});

// Preset buttons
document.getElementById('preset1').addEventListener('click', () => {
  stopCameraForPattern5();
  updateGradientColors('preset1');
  document.querySelectorAll('.preset-btn').forEach(btn => btn.classList.remove('active'));
  document.getElementById('preset1').classList.add('active');
});

document.getElementById('preset2').addEventListener('click', () => {
  stopCameraForPattern5();
  updateGradientColors('preset2');
  document.querySelectorAll('.preset-btn').forEach(btn => btn.classList.remove('active'));
  document.getElementById('preset2').classList.add('active');
});

document.getElementById('preset3').addEventListener('click', () => {
  stopCameraForPattern5();
  updateGradientColors('preset3');
  document.querySelectorAll('.preset-btn').forEach(btn => btn.classList.remove('active'));
  document.getElementById('preset3').classList.add('active');
});

document.getElementById('preset4').addEventListener('click', () => {
  stopCameraForPattern5();
  updateGradientColors('preset4');
  document.querySelectorAll('.preset-btn').forEach(btn => btn.classList.remove('active'));
  document.getElementById('preset4').classList.add('active');
});

document.getElementById('preset5').addEventListener('click', () => {
  updateGradientColors('preset5');
  document.querySelectorAll('.preset-btn').forEach(btn => btn.classList.remove('active'));
  document.getElementById('preset5').classList.add('active');
});


document.getElementById('textRepeat').addEventListener('input', (e) => {
  textRepeatCount = parseInt(e.target.value);
  document.getElementById('repeatValue').textContent = textRepeatCount;

  // Update for all patterns (Pattern 2 needs rebuild for lane count)
  const textInput = document.getElementById('textInput');
  const text = textInput ? textInput.value : currentText;
  updateTextOnTorus(text || 'text...');
});

document.getElementById('scatter').addEventListener('input', (e) => {
  scatterAmount = parseInt(e.target.value);
  document.getElementById('scatterValue').textContent = scatterAmount;
});

document.getElementById('speed').addEventListener('input', (e) => {
  animationSpeed = parseFloat(e.target.value);
  document.getElementById('speedValue').textContent = animationSpeed.toFixed(1);
});


document.getElementById('thickness').addEventListener('input', (e) => {
  torusThickness = parseFloat(e.target.value);
  document.getElementById('thicknessValue').textContent = torusThickness.toFixed(1);

  if (currentPreset === 'preset5') {
    // For Pattern 5 only, update immediately
    const textInput = document.getElementById('textInput');
    const text = textInput ? textInput.value : currentText;
    updateTextOnTorus(text || 'text...');
  } else if (currentPreset === 'preset2') {
    // For Pattern 2, kerning is applied in real-time in animate loop, no reset needed
    // Do nothing - parameters will be picked up automatically
  } else {
    // For other patterns, update torus geometry with smaller radius
    torus.geometry.dispose();
    torus.geometry = new THREE.TorusGeometry(1.5, torusThickness, 128, 128);
  }
});

// Debounce timers for heavy operations
let fontWeightTimeout = null;
let fontSizeTimeout = null;

document.getElementById('fontWeight').addEventListener('input', (e) => {
  fontWeight = parseInt(e.target.value);
  document.getElementById('weightValue').textContent = fontWeight;

  // Clear existing timeout
  if (fontWeightTimeout) clearTimeout(fontWeightTimeout);

  // Debounce the update to prevent lag
  fontWeightTimeout = setTimeout(() => {
    if (currentPreset !== 'preset2' && (currentText || currentPreset === 'preset5')) {
      // Pattern 2: weight is applied in real-time, no reset
      const textInput = document.getElementById('textInput');
      const text = textInput ? textInput.value : currentText;
      updateTextOnTorus(text || 'text...');
    }
  }, 300); // Wait 300ms after user stops moving slider
});

document.getElementById('fontSize').addEventListener('input', (e) => {
  fontSize = parseInt(e.target.value);
  document.getElementById('sizeValue').textContent = fontSize;

  // Clear existing timeout
  if (fontSizeTimeout) clearTimeout(fontSizeTimeout);

  // Debounce the update to prevent lag
  fontSizeTimeout = setTimeout(() => {
    if (currentPreset !== 'preset2' && (currentText || currentPreset === 'preset5')) {
      // Pattern 2: size is applied in real-time, no reset
      const textInput = document.getElementById('textInput');
      const text = textInput ? textInput.value : currentText;
      updateTextOnTorus(text || 'text...');
    }
  }, 300); // Wait 300ms after user stops moving slider
});

// Animation
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);

  const elapsedTime = clock.getElapsedTime();

  // Get audio data
  const audio = getAudioData();

  mouse.x += (mouse.targetX - mouse.x) * 0.05;
  mouse.y += (mouse.targetY - mouse.y) * 0.05;



  // Normal 3D rotation for torus (Patterns 1, 3, 4)
  // Enhanced audio-reactive rotation - moderate bounce
  const rotationBoost = 1 + audio.mid * 0.4; // Reverted to 0.4
  torus.rotation.x = mouse.y * Math.PI * 0.5 + elapsedTime * 0.05 * rotationBoost;
  torus.rotation.y = mouse.x * Math.PI * 0.5 + elapsedTime * 0.08 * rotationBoost;
  torus.rotation.z = (mouse.x + mouse.y) * 0.2;

  // Enhanced audio-reactive scale for torus - moderate bounce
  const scaleBoost = 1 + audio.bass * 0.25; // Reverted to 0.25
  torus.scale.set(scaleBoost, scaleBoost, scaleBoost);

  // Update audio spectrum in shader (wave effect)
  material.uniforms.uAudioData.value = audio.spectrum;
  material.uniforms.uAudioStrength.value = audioPlaying ? 0.2 : 0.0;

  material.uniforms.uTime.value = elapsedTime;
  material.uniforms.uColorOffset.value = (elapsedTime * 0.1) % 1.0;

  // Update thermographic background
  bgMaterial.uniforms.uTime.value = elapsedTime;

  // Set blob size based on current preset's smallBlobs flag
  const preset = gradientPresets[currentPreset];

  // Set background
  if (currentPreset === 'preset2') {
    // Pure green background for Pattern 2
    scene.background = new THREE.Color('#6cff8b');

    // Animate ASCII sprites
    pattern2BackgroundSprites.forEach((sprite, idx) => {
      const data = sprite.userData;

      // Gentle floating animation
      data.phase += data.speed * 0.016;
      const offsetX = Math.sin(data.phase) * 0.05;
      const offsetY = Math.cos(data.phase * 1.3) * 0.05;
      sprite.position.set(data.baseX + offsetX, data.baseY + offsetY, -5);

      // Occasionally change character (sparkle effect)
      if (Math.random() < 0.01) {
        const canvas = document.createElement('canvas');
        canvas.width = 64;
        canvas.height = 64;
        const ctx = canvas.getContext('2d');
        ctx.font = '32px "Courier New", monospace';
        ctx.fillStyle = 'rgba(0, 0, 0, 0.3)'; // Darker black
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        const newChar = data.allChars[Math.floor(Math.random() * data.allChars.length)];
        ctx.fillText(newChar, 32, 32);

        const newTexture = new THREE.CanvasTexture(canvas);
        if (sprite.material.map) sprite.material.map.dispose();
        sprite.material.map = newTexture;
        sprite.material.needsUpdate = true;
      }
    });
  } else if (preset.thermographicBg && preset.smallBlobs) {
    bgMaterial.uniforms.uSmallBlobs.value = 1.0; // Small blobs
  } else {
    bgMaterial.uniforms.uSmallBlobs.value = 0.0; // Large blobs (default)
  }

  // Pre-calculate lane positions for Pattern 5
  let laneCenters = [];
  let laneWidths = [];

  if (currentPreset === 'preset5' && textSprites.length > 0) {
    // Find lane count from the first sprite
    const firstSprite = textSprites[0];
    const laneCount = firstSprite.userData.laneCount || 2;

    // Use same calculation as in updateTextOnTorus
    // Use same calculation as in updateTextOnTorus
    const baseLaneWidth = 0.6;
    const screenWidth = laneCount * baseLaneWidth;
    const laneWidth = baseLaneWidth;

    let currentX = -screenWidth / 2;

    for (let i = 0; i < laneCount; i++) {
      // Static width (no pulsation)
      const currentWidth = laneWidth;

      laneWidths.push(currentWidth);
      laneCenters.push(currentX + currentWidth / 2);
      currentX += currentWidth;
    }
  }

  textSprites.forEach((sprite, i) => {
    const preset = gradientPresets[currentPreset];

    // Pattern 2: Tunnel text animation
    if (sprite.userData.isTunnelText) {
      const ringIndex = sprite.userData.ringIndex;
      const charIndex = sprite.userData.charIndex;

      // Get camera Z position
      const fallSpeed = 3.0 * animationSpeed;
      const cameraZ = (elapsedTime * fallSpeed) % 50 - 25;

      // Calculate sprite Z relative to tunnel loop
      const baseZ = (ringIndex / 20) * 50 - 25;

      // Distance from camera to sprite
      const relativeZ = sprite.position.z - cameraZ;

      // Loop sprites that pass behind camera
      if (relativeZ > 25) {
        sprite.position.z -= 50;
      } else if (relativeZ < -25) {
        sprite.position.z += 50;
      }

      // Update perspective scale based on distance
      const distance = Math.abs(sprite.position.z - cameraZ);
      const perspectiveScale = 0.8 / (1.0 + distance * 0.08);
      sprite.scale.set(perspectiveScale, perspectiveScale, 1);

      // Audio reactivity - text pulses with music
      const audioPulse = 1.0 + audio.bass * 0.5;
      sprite.scale.multiplyScalar(audioPulse);

      return;
    }

    if (preset.tunnelView) {
      // Pattern 5 Logic
      const laneIndex = sprite.userData.laneIndex;

      // Handle background planes
      if (sprite.userData.isBackground) {
        if (laneWidths[laneIndex] !== undefined) {
          const newWidth = laneWidths[laneIndex];
          const initialWidth = sprite.userData.initialWidth;

          // Update scale to match new width
          sprite.scale.x = newWidth / initialWidth;
          // Update position
          sprite.position.x = laneCenters[laneIndex];
        }
        return;
      }

      // Handle text sprites
      const charIndex = sprite.userData.charIndex;
      const charsPerLane = 20; // Fixed constant matching updateTextOnTorus
      const goingDown = sprite.userData.speed < 0; // Use speed from userData

      // Update X position based on dynamic lane center
      if (laneCenters[laneIndex] !== undefined) {
        // Add scatter effect again
        const randomSeed = laneIndex * 100 + charIndex;
        const scatterX = (Math.sin(randomSeed) * 0.5) * (scatterAmount / 100);

        sprite.position.x = laneCenters[laneIndex] + scatterX;

        // Fixed scale based on lane count to fit nicely
        const scaleSize = 0.6;
        sprite.scale.set(scaleSize, scaleSize, 1);
      }

      // Vertical movement
      const speed = 2.0 * animationSpeed;
      const laneHeight = 20; // Visible height range
      // Use torusThickness to control kerning (spacing)
      // torusThickness ranges from 0.1 to 3.0 (default around 0.6)
      const spacing = 0.5 + torusThickness * 0.8; // Vertical spacing between chars

      // Calculate Y position
      // Base position based on index
      let y = (charIndex * spacing) - (charsPerLane * spacing / 2);

      // Add movement
      if (goingDown) {
        y -= elapsedTime * speed;
      } else {
        y += elapsedTime * speed;
      }

      // Loop Y position
      const totalHeight = charsPerLane * spacing;
      y = ((y + totalHeight / 2) % totalHeight) - totalHeight / 2;

      // Adjust loop wrap-around
      if (y < -totalHeight / 2) y += totalHeight;
      if (y > totalHeight / 2) y -= totalHeight;

      sprite.position.y = y;

      return;
    } else if (preset.showTorus) {
      // Torus mode: text orbits around geometry (Pattern 1 only)
      const totalChars = sprite.userData.totalChars;
      const randomSeed = i * 12.9898;
      const randomAngleOffset = (Math.sin(randomSeed) * 43758.5453 % 1.0) * (scatterAmount / 100) * Math.PI * 2;
      const randomZOffset = (Math.cos(randomSeed * 1.5) * 43758.5453 % 1.0) * (scatterAmount / 100) * 0.5;

      // Pattern 1: orbit around the donut
      const orbitRadius = 2.0;
      const angleSpacing = (Math.PI * 2) / Math.max(totalChars, 1);
      const angle = (elapsedTime * 0.3 * animationSpeed + i * angleSpacing + randomAngleOffset) % (Math.PI * 2);

      const localX = orbitRadius * Math.cos(angle);
      const localY = orbitRadius * Math.sin(angle);
      const localZ = randomZOffset;

      const localPos = new THREE.Vector3(localX, localY, localZ);
      localPos.applyEuler(torus.rotation);
      sprite.position.copy(localPos);
    } else {
      // Text-only mode (preset3, preset4): stack vertically with rotation
      const charsPerLine = currentText.length;
      const charIndex = i % charsPerLine;
      const lineIndex = sprite.userData.repeatIndex;
      const randomSeed = i * 12.9898;
      const randomAngleOffset = (Math.sin(randomSeed) * 43758.5453 % 1.0) * (scatterAmount / 100) * Math.PI * 2;
      const randomZOffset = (Math.cos(randomSeed * 1.5) * 43758.5453 % 1.0) * (scatterAmount / 100) * 0.5;

      // For Patterns 3 and 4: torusThickness controls how tight the text clusters around center
      // min (0.3) = tight cluster (radius ~0.5), max (1.5) = spread out (radius 2.0)
      // Map 0.3-1.5 to 0.5-2.0
      const radius = 0.5 + (torusThickness - 0.3) * (1.5 / 1.2); // Linear mapping

      const angleSpacing = (Math.PI * 2) / Math.max(charsPerLine, 1);
      const angle = (elapsedTime * 0.3 * animationSpeed + charIndex * angleSpacing + randomAngleOffset) % (Math.PI * 2);

      const localX = radius * Math.cos(angle);
      const localY = radius * Math.sin(angle);
      const localZ = lineIndex * 0.4 - (textRepeatCount * 0.4) / 2 + randomZOffset;

      // Apply same rotation as torus for mouse control
      const localPos = new THREE.Vector3(localX, localY, localZ);
      localPos.applyEuler(torus.rotation);
      sprite.position.copy(localPos);

      // Enhanced audio-reactive scale for Patterns 3 and 4
      if (currentPreset === 'preset3' || currentPreset === 'preset4') {
        // Much stronger reaction - bass affects overall size, mid affects per-character variation
        const baseScale = fontSize / 200; // Use fontSize instead of fixed 0.6
        const bassScale = 1.0 + audio.bass * 1.2;
        const midVariation = (Math.sin(charIndex + elapsedTime * 2) * 0.5 + 0.5) * audio.mid * 0.6;
        const finalScale = baseScale * bassScale * (1.0 + midVariation);
        sprite.scale.set(finalScale, finalScale, 1);
      }
    }
  });

  renderer.render(scene, camera);
}

animate();

// Resize handler for 1080x1920 aspect ratio
function handleResize() {
  const targetAspect = 1080 / 1920;
  const windowAspect = window.innerWidth / window.innerHeight;
  let width, height;

  if (windowAspect > targetAspect) {
    // Window is wider than target
    height = window.innerHeight;
    width = height * targetAspect;
  } else {
    // Window is taller than target
    width = window.innerWidth;
    height = width / targetAspect;
  }

  renderer.setSize(width, height);
  camera.aspect = targetAspect;
  camera.updateProjectionMatrix();

  // Center the canvas
  renderer.domElement.style.position = 'absolute';
  renderer.domElement.style.left = '50%';
  renderer.domElement.style.top = '50%';
  renderer.domElement.style.transform = 'translate(-50%, -50%)';
}

window.addEventListener('resize', handleResize);
// Call once to set initial size
handleResize();

// Start Overlay Handler
document.getElementById('startOverlay').addEventListener('click', async () => {
  const overlay = document.getElementById('startOverlay');

  // Try to start audio context first (needed for some browsers)
  if (audioContext && audioContext.state === 'suspended') {
    await audioContext.resume();
  }

  // Ensure playlist is loaded
  if (playlist.length === 0) {
    console.log('⏳ Waiting for tracks to load...');
    await loadPreloadedTracks();
  }

  // Start audio
  if (playlist.length > 0) {
    if (currentTrackIndex === -1) {
      loadTrack(0);
    }

    playAudio().then(() => {
      console.log('✅ Audio started by user interaction');
      // Hide overlay only on success
      overlay.style.opacity = '0';
      setTimeout(() => {
        overlay.style.display = 'none';
      }, 500);
    }).catch(err => {
      console.warn('⚠️ Audio start failed:', err);
      alert('Audio failed to start: ' + err.message + '. Please try clicking again.');
    });
  } else {
    console.error('❌ No tracks found in playlist');
    alert('No music tracks found. Please check console.');
    // Hide overlay anyway so user can at least see visuals
    overlay.style.opacity = '0';
    setTimeout(() => {
      overlay.style.display = 'none';
    }, 500);
  }
});
