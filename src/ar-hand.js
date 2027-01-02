
import * as THREE from 'three'
import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision'

// 1. Coordinate conversion
function mapLandmarkToThree(landmark) {
  return new THREE.Vector3(
    (landmark.x - 0.5) * 4,
    (0.5 - landmark.y) * 4,
    -landmark.z * 4
  )
}

// 2. Anatomical finger bone connections
const HAND_CONNECTIONS = [
  // Thumb
  [0, 1], [1, 2], [2, 3], [3, 4],

  // Index finger
  [0, 5], [5, 6], [6, 7], [7, 8],

  // Middle finger
  [0, 9], [9, 10], [10, 11], [11, 12],

  // Ring finger
  [0, 13], [13, 14], [14, 15], [15, 16],

  // Little finger
  [0, 17], [17, 18], [18, 19], [19, 20]
]

// 3. Create basic webpage elements
document.body.style.margin = '0'
document.body.style.overflow = 'hidden'
document.body.style.background = '#101820'

const video = document.createElement('video')
video.style.display = 'none'
video.autoplay = true
video.playsInline = true
document.body.appendChild(video)

const status = document.createElement('div')
status.textContent = 'Initializing AR-XRAY...'
status.style.cssText = `
  position: absolute;
  top: 20px;
  left: 20px;
  color: white;
  font: 16px Arial;
  z-index: 10;
`
document.body.appendChild(status)

// 4. Create Three.js scene
const scene = new THREE.Scene()
scene.background = new THREE.Color(0x101820)

const camera = new THREE.PerspectiveCamera(
  45,
  window.innerWidth / window.innerHeight,
  0.1,
  100
)

camera.position.set(0, 0, 7)

const renderer = new THREE.WebGLRenderer({ antialias: true })
renderer.setSize(window.innerWidth, window.innerHeight)
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
document.body.appendChild(renderer.domElement)

// 5. Add lighting
scene.add(new THREE.AmbientLight(0xffffff, 1.5))

const directionalLight = new THREE.DirectionalLight(0xffffff, 2)
directionalLight.position.set(3, 5, 5)
scene.add(directionalLight)


// 6. Create 21 anatomical joints

const jointMaterial = new THREE.MeshStandardMaterial({
  color: 0x00d9ff,
  roughness: 0.4
})

const joints = []

for (let i = 0; i < 21; i++) {

  // Larger joints around wrist and palm
  let radius = 0.045

  if ([0, 1, 5, 9, 13, 17].includes(i)) {
    radius = 0.075
  }

  // Smaller fingertips
  if ([4, 8, 12, 16, 20].includes(i)) {
    radius = 0.04
  }

  const geometry = new THREE.SphereGeometry(
    radius,
    16,
    16
  )

  const joint = new THREE.Mesh(geometry, jointMaterial)

  scene.add(joint)
  joints.push(joint)
}

// 7. Create connecting bones
const boneMaterial = new THREE.MeshStandardMaterial({
  color: 0xe8d5b5,
  roughness: 0.7
})

const bones = []

HAND_CONNECTIONS.forEach(([startIndex, endIndex]) => {

  // Thicker segments for palm connections
  const isMetacarpal = startIndex === 0

  const topRadius = isMetacarpal ? 0.055 : 0.035
  const bottomRadius = isMetacarpal ? 0.065 : 0.045

  const geometry = new THREE.CylinderGeometry(
    topRadius,
    bottomRadius,
    1,
    12
  )

  const bone = new THREE.Mesh(geometry, boneMaterial)

  scene.add(bone)
  bones.push(bone)
})

// 8. Update the 3D skeleton using landmarks
function updateHandSkeleton(landmarks) {
  const positions = landmarks.map(mapLandmarkToThree)

  // Update joint positions
  positions.forEach((position, index) => {
    joints[index].position.copy(position)
  })

  // Update bone positions and directions
  HAND_CONNECTIONS.forEach(([startIndex, endIndex], index) => {
    const start = positions[startIndex]
    const end = positions[endIndex]

    const direction = new THREE.Vector3().subVectors(end, start)
    const length = direction.length()

    const bone = bones[index]

    bone.position.copy(start).add(end).multiplyScalar(0.5)
    bone.scale.y = length

    bone.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      direction.normalize()
    )
  })
}

// 9. Hide skeleton when no hand is detected
function hideHandSkeleton() {
  joints.forEach(joint => {
    joint.visible = false
  })

  bones.forEach(bone => {
    bone.visible = false
  })
}

// 10. Initialize MediaPipe
async function initializeHandTracking() {
  try {
    status.textContent = 'Loading hand tracking model...'

    const vision = await FilesetResolver.forVisionTasks(
      'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm'
    )

    const handLandmarker = await HandLandmarker.createFromOptions(
      vision,
      {
        baseOptions: {
          modelAssetPath: '/models/hand/hand_landmarker.task',
          delegate: 'GPU'
        },
        runningMode: 'VIDEO',
        numHands: 1,
        minHandDetectionConfidence: 0.5,
        minHandPresenceConfidence: 0.5,
        minTrackingConfidence: 0.5
      }
    )

    status.textContent = 'Starting webcam...'

    const stream = await navigator.mediaDevices.getUserMedia({
      video: {
        width: 1280,
        height: 720
      }
    })

    video.srcObject = stream
    await video.play()

    status.textContent = 'Show your hand to the camera'

    let lastVideoTime = -1

    function detectHands() {
      if (video.currentTime !== lastVideoTime) {
        lastVideoTime = video.currentTime

        const results = handLandmarker.detectForVideo(
          video,
          performance.now()
        )

        if (results.landmarks.length > 0) {
          joints.forEach(joint => {
            joint.visible = true
          })

          bones.forEach(bone => {
            bone.visible = true
          })

          updateHandSkeleton(results.landmarks[0])

          status.textContent = 'Hand detected - 21 landmarks'
        } else {
          hideHandSkeleton()
          status.textContent = 'No hand detected'
        }
      }

      requestAnimationFrame(detectHands)
    }

    detectHands()

  } catch (error) {
    console.error('AR-XRAY error:', error)
    status.textContent = 'Error: ' + error.message
  }
}

// 11. Animation loop
function animate() {
  requestAnimationFrame(animate)
  renderer.render(scene, camera)
}

animate()

// 12. Responsive window resizing
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight
  camera.updateProjectionMatrix()

  renderer.setSize(window.innerWidth, window.innerHeight)
})

// 13. Start the application
initializeHandTracking()
