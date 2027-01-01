
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'

// 1. Convert MediaPipe coordinates into Three.js coordinates
function mapLandmarkToThree(landmark) {
  return new THREE.Vector3(
    (landmark.x - 0.5) * 4,
    (0.5 - landmark.y) * 4,
    -landmark.z * 4
  )
}

// 2. Create scene
const scene = new THREE.Scene()
scene.background = new THREE.Color(0x101820)

// 3. Camera
const camera = new THREE.PerspectiveCamera(
  45,
  window.innerWidth / window.innerHeight,
  0.1,
  100
)

camera.position.set(0, 0, 7)

// 4. Renderer
const renderer = new THREE.WebGLRenderer({ antialias: true })
renderer.setSize(window.innerWidth, window.innerHeight)
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
document.body.appendChild(renderer.domElement)

// 5. Camera controls
const controls = new OrbitControls(camera, renderer.domElement)
controls.enableDamping = true

// 6. Lighting
const ambientLight = new THREE.AmbientLight(0xffffff, 1.5)
scene.add(ambientLight)

const directionalLight = new THREE.DirectionalLight(0xffffff, 2)
directionalLight.position.set(3, 5, 5)
scene.add(directionalLight)

// 7. Hand model group
const hand = new THREE.Group()
scene.add(hand)

// Bone material
const boneMaterial = new THREE.MeshStandardMaterial({
  color: 0xe8d5b5,
  roughness: 0.7
})

// Joint material
const jointMaterial = new THREE.MeshStandardMaterial({
  color: 0x00d9ff,
  roughness: 0.4
})

// 8. Create a bone between two 3D points
function createBone(start, end, radius = 0.065) {
  const direction = new THREE.Vector3().subVectors(end, start)
  const length = direction.length()

  const geometry = new THREE.CylinderGeometry(
    radius * 0.8,
    radius,
    length,
    12
  )

  const bone = new THREE.Mesh(geometry, boneMaterial)

  bone.position.copy(start).add(end).multiplyScalar(0.5)

  bone.quaternion.setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    direction.normalize()
  )

  hand.add(bone)
}

// 9. Create a joint
function createJoint(position, radius = 0.09) {
  const geometry = new THREE.SphereGeometry(radius, 16, 16)
  const joint = new THREE.Mesh(geometry, jointMaterial)

  joint.position.copy(position)
  hand.add(joint)
}

// 10. Create the 8 carpal bones
const carpalPositions = [
  [-0.38, -0.95, 0],
  [-0.15, -1.05, 0],
  [0.10, -1.05, 0],
  [0.34, -0.95, 0],
  [-0.35, -1.27, 0],
  [-0.12, -1.32, 0],
  [0.12, -1.32, 0],
  [0.34, -1.25, 0]
]

carpalPositions.forEach(position => {
  const geometry = new THREE.SphereGeometry(0.12, 16, 16)
  const carpal = new THREE.Mesh(geometry, boneMaterial)

  carpal.position.set(...position)
  carpal.scale.set(1.2, 0.8, 0.8)

  hand.add(carpal)
})

// 11. Create the 5 metacarpal bones
const metacarpals = [
  [[-0.48, -0.95, 0], [-0.95, -0.35, 0]],
  [[-0.38, -0.95, 0], [-0.65, -0.10, 0]],
  [[-0.12, -1.05, 0], [-0.20, 0.00, 0]],
  [[0.12, -1.05, 0], [0.25, -0.10, 0]],
  [[0.34, -0.95, 0], [0.65, -0.25, 0]]
]

metacarpals.forEach(([start, end]) => {
  createBone(
    new THREE.Vector3(...start),
    new THREE.Vector3(...end)
  )
})

// 12. Create the 14 phalanges
const fingers = [
  // Thumb
  [
    [-0.95, -0.35, 0],
    [-1.22, 0.05, 0],
    [-1.40, 0.35, 0]
  ],

  // Index finger
  [
    [-0.65, -0.10, 0],
    [-0.78, 0.35, 0],
    [-0.85, 0.72, 0],
    [-0.90, 1.00, 0]
  ],

  // Middle finger
  [
    [-0.20, 0.00, 0],
    [-0.20, 0.45, 0],
    [-0.20, 0.85, 0],
    [-0.20, 1.15, 0]
  ],

  // Ring finger
  [
    [0.25, -0.10, 0],
    [0.30, 0.32, 0],
    [0.34, 0.68, 0],
    [0.37, 0.95, 0]
  ],

  // Little finger
  [
    [0.65, -0.25, 0],
    [0.76, 0.12, 0],
    [0.82, 0.42, 0],
    [0.86, 0.65, 0]
  ]
]

fingers.forEach(points => {
  for (let i = 0; i < points.length - 1; i++) {
    createBone(
      new THREE.Vector3(...points[i]),
      new THREE.Vector3(...points[i + 1]),
      0.055
    )
  }

  points.forEach(point => {
    createJoint(new THREE.Vector3(...point), 0.075)
  })
})

// 13. Add wrist joint
createJoint(new THREE.Vector3(0, -1.3, 0), 0.12)

// 14. Animation loop
function animate() {
  requestAnimationFrame(animate)

  controls.update()
  renderer.render(scene, camera)
}

animate()

// 15. Responsive window resizing
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight
  camera.updateProjectionMatrix()

  renderer.setSize(window.innerWidth, window.innerHeight)
})
