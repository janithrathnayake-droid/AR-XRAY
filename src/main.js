
import './style.css'
import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision'

document.querySelector('#app').innerHTML = `
  <div class="app-container">
    <header class="header">
      <div class="logo">
        <span class="logo-icon">✦</span>
        <div>
          <h1>AR-XRAY</h1>
          <p>Human Anatomy Visualizer</p>
        </div>
      </div>
      <div class="status" id="camera-status">
        <span class="status-dot"></span>
        Camera Offline
      </div>
    </header>

    <main class="main-content">
      <section class="camera-section">
        <div class="section-heading">
          <h2>Live Hand Tracking</h2>
          <p>Show your hand in front of the camera.</p>
        </div>

        <div class="camera-container">
          <video id="camera-feed" autoplay playsinline muted></video>
          <canvas id="tracking-canvas"></canvas>

          <div class="camera-placeholder" id="placeholder">
            <span class="camera-icon">📷</span>
            <h3>Camera is not active</h3>
            <p>Enable your webcam to begin.</p>
          </div>

          <div class="camera-overlay">
            <span>AR-XRAY LIVE VIEW</span>
            <span id="resolution">-- × --</span>
          </div>
        </div>

        <div class="controls">
          <button id="start-camera" class="start-button">
            Start Tracking
          </button>
          <button id="stop-camera" class="stop-button" disabled>
            Stop Tracking
          </button>
        </div>
      </section>

      <section class="information-panel">
        <h2>System Information</h2>

        <div class="info-card">
          <span>Camera Status</span>
          <strong id="info-status">Offline</strong>
        </div>
        <div class="info-card">
          <span>Hand Detection</span>
          <strong id="hand-status">Not initialized</strong>
        </div>
        <div class="info-card">
          <span>Detected Hands</span>
          <strong id="hand-count">0</strong>
        </div>
        <div class="info-card">
          <span>Detected Landmarks</span>
          <strong id="landmark-count">0</strong>
        </div>
        <div class="info-card">
          <span>Video Resolution</span>
          <strong id="info-resolution">Not available</strong>
        </div>
      </section>
    </main>

    <footer>
      AR-XRAY | Real-Time Human Anatomy Visualization
    </footer>
  </div>
`

// Get HTML elements
const video = document.querySelector('#camera-feed')
const canvas = document.querySelector('#tracking-canvas')
const ctx = canvas.getContext('2d')

const startButton = document.querySelector('#start-camera')
const stopButton = document.querySelector('#stop-camera')
const placeholder = document.querySelector('#placeholder')

const cameraStatus = document.querySelector('#camera-status')
const infoStatus = document.querySelector('#info-status')
const handStatus = document.querySelector('#hand-status')
const handCount = document.querySelector('#hand-count')
const landmarkCount = document.querySelector('#landmark-count')
const resolution = document.querySelector('#resolution')
const infoResolution = document.querySelector('#info-resolution')

let cameraStream = null
let handLandmarker = null
let animationId = null
let lastVideoTime = -1

// Connections between the 21 hand landmarks
const HAND_CONNECTIONS = [
  [0,1], [1,2], [2,3], [3,4],
  [0,5], [5,6], [6,7], [7,8],
  [5,9], [9,10], [10,11], [11,12],
  [9,13], [13,14], [14,15], [15,16],
  [13,17], [17,18], [18,19], [19,20],
  [0,17]
]

function updateStatus(active) {
  cameraStatus.innerHTML = `
    <span class="status-dot ${active ? 'active' : ''}"></span>
    Camera ${active ? 'Online' : 'Offline'}
  `

  infoStatus.textContent = active ? 'Online' : 'Offline'
  startButton.disabled = active
  stopButton.disabled = !active
}

// Initialize MediaPipe Hand Landmarker
async function initializeHandLandmarker() {
  handStatus.textContent = 'Loading model...'

  const vision = await FilesetResolver.forVisionTasks(
    'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm'
  )

  const options = {
    baseOptions: {
      modelAssetPath: '/models/hand/hand_landmarker.task',
      delegate: 'GPU'
    },
    runningMode: 'VIDEO',
    numHands: 2,
    minHandDetectionConfidence: 0.5,
    minHandPresenceConfidence: 0.5,
    minTrackingConfidence: 0.5
  }

  try {
    handLandmarker = await HandLandmarker.createFromOptions(
      vision, options
    )
  } catch (gpuError) {
    console.warn('GPU initialization failed. Trying CPU.', gpuError)

    options.baseOptions.delegate = 'CPU'

    handLandmarker = await HandLandmarker.createFromOptions(
      vision, options
    )
  }

  handStatus.textContent = 'Ready'
}

// Draw the hand skeleton
function drawHand(landmarks) {
  ctx.strokeStyle = '#00E5FF'
  ctx.lineWidth = 3

  for (const [start, end] of HAND_CONNECTIONS) {
    const pointA = landmarks[start]
    const pointB = landmarks[end]

    ctx.beginPath()
    ctx.moveTo(
      pointA.x * canvas.width,
      pointA.y * canvas.height
    )
    ctx.lineTo(
      pointB.x * canvas.width,
      pointB.y * canvas.height
    )
    ctx.stroke()
  }

  for (const point of landmarks) {
    const x = point.x * canvas.width
    const y = point.y * canvas.height

    ctx.beginPath()
    ctx.arc(x, y, 5, 0, Math.PI * 2)
    ctx.fillStyle = '#FFFFFF'
    ctx.fill()

    ctx.strokeStyle = '#00E5FF'
    ctx.lineWidth = 2
    ctx.stroke()
  }
}

// Process each webcam frame
function detectHands() {
  if (!handLandmarker || video.readyState < 2) {
    animationId = requestAnimationFrame(detectHands)
    return
  }

  if (video.currentTime !== lastVideoTime) {
    lastVideoTime = video.currentTime

    canvas.width = video.videoWidth
    canvas.height = video.videoHeight

    ctx.clearRect(0, 0, canvas.width, canvas.height)

    const results = handLandmarker.detectForVideo(
      video,
      performance.now()
    )

    const detectedHands = results.landmarks || []

    detectedHands.forEach(landmarks => {
      drawHand(landmarks)
    })

    handCount.textContent = detectedHands.length
    landmarkCount.textContent = detectedHands.length * 21
  }

  animationId = requestAnimationFrame(detectHands)
}

// Start webcam and tracking
async function startCamera() {
  try {
    startButton.disabled = true
    startButton.textContent = 'Initializing...'

    if (!handLandmarker) {
      await initializeHandLandmarker()
    }

    cameraStream = await navigator.mediaDevices.getUserMedia({
      video: {
        width: { ideal: 1280 },
        height: { ideal: 720 },
        facingMode: 'user'
      },
      audio: false
    })

    video.srcObject = cameraStream
    await video.play()

    placeholder.classList.add('hidden')

    const width = video.videoWidth
    const height = video.videoHeight

    resolution.textContent = `${width} × ${height}`
    infoResolution.textContent = `${width} × ${height}`

    updateStatus(true)

    lastVideoTime = -1
    detectHands()

  } catch (error) {
    console.error('Application error:', error)
    alert(`Unable to start hand tracking: ${error.message}`)
    stopCamera()
  } finally {
    startButton.textContent = 'Start Tracking'
  }
}

// Stop webcam and tracking
function stopCamera() {
  if (animationId !== null) {
    cancelAnimationFrame(animationId)
    animationId = null
  }

  if (cameraStream) {
    cameraStream.getTracks().forEach(track => track.stop())
    cameraStream = null
  }

  video.srcObject = null

  ctx.clearRect(0, 0, canvas.width, canvas.height)

  placeholder.classList.remove('hidden')

  resolution.textContent = '-- × --'
  infoResolution.textContent = 'Not available'

  handCount.textContent = '0'
  landmarkCount.textContent = '0'
  handStatus.textContent = handLandmarker ? 'Ready' : 'Not initialized'

  updateStatus(false)
}

startButton.addEventListener('click', startCamera)
stopButton.addEventListener('click', stopCamera)

window.addEventListener('pagehide', stopCamera)
