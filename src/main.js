import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Planet } from './Planet.js';

const canvas = document.querySelector('canvas.webgl');

const scene = new THREE.Scene();

// Physical constants
const G = 6.674e-11;  // m³ kg⁻¹ s⁻² - Real gravitational constant for visualization
const c = 299792458;   // m/s - Speed of light

const windowSizes = {
    width: window.innerWidth,
    height: window.innerHeight
};

const camera = new THREE.PerspectiveCamera(75, windowSizes.width / windowSizes.height, 0.1, 10000000);
camera.position.y = 15000;
camera.position.z = 20000;
scene.add(camera);

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;

// Raycaster for mouse interaction
const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2();
let selectedPlanet = null;
let isDragging = false;

const renderer = new THREE.WebGLRenderer({
    canvas: canvas
});


window.addEventListener('resize', () => {
    sizes.width = window.innerWidth;
    sizes.height = window.innerHeight;

    camera.aspect = windowSizes.width / windowSizes.height;
    camera.updateProjectionMatrix();

    renderer.setSize(windowSizes.width, windowSizes.height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
});

renderer.setSize(windowSizes.width, windowSizes.height);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

// Mouse event handlers for dragging planets
function onMouseDown(event) {
    // Update mouse position in normalized device coordinates (-1 to +1)
    mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
    mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;

    // Update raycaster with camera and mouse position
    raycaster.setFromCamera(mouse, camera);

    // Check for intersections with planets
    const planetMeshes = planets.map(p => p.mesh);
    const intersects = raycaster.intersectObjects(planetMeshes);

    if (intersects.length > 0) {
        // Disable orbit controls while dragging
        controls.enabled = false;
        isDragging = true;
        selectedPlanet = planets.find(p => p.mesh === intersects[0].object);
    }
}

function onMouseMove(event) {
    if (!isDragging || !selectedPlanet) return;

    // Update mouse position
    mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
    mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;

    // Update raycaster
    raycaster.setFromCamera(mouse, camera);

    // Create an invisible plane at the planet's Y position to drag along
    const planeNormal = new THREE.Vector3(0, 1, 0);
    const planePoint = new THREE.Vector3(0, selectedPlanet.mesh.position.y, 0);
    const dragPlane = new THREE.Plane().setFromNormalAndCoplanarPoint(planeNormal, planePoint);

    // Find intersection point with the drag plane
    const intersectionPoint = new THREE.Vector3();
    raycaster.ray.intersectPlane(dragPlane, intersectionPoint);

    if (intersectionPoint) {
        // Update planet position
        selectedPlanet.mesh.position.x = intersectionPoint.x;
        selectedPlanet.mesh.position.z = intersectionPoint.z;
        // Reset velocity when manually dragging
        selectedPlanet.velocity.set(0, 0, 0);
    }
}

function onMouseUp() {
    isDragging = false;
    selectedPlanet = null;
    controls.enabled = true;
}

// Add event listeners
window.addEventListener('mousedown', onMouseDown);
window.addEventListener('mousemove', onMouseMove);
window.addEventListener('mouseup', onMouseUp);

const planets = [
    // Sun (using actual mass and density)
    new Planet({
        color: 0xfdb813,
        mass: 1.989e30,
        density: 1408,
        velocity: { x: 0, y: 0, z: 0 },
        position: { x: 0, y: 0, z: 0 }
    })
];

planets.forEach(planet => planet.addToScene(scene));

const geometry = new THREE.PlaneGeometry(100000, 100000, 100, 100);
// Store original positions before deformation
const originalPositions = geometry.attributes.position.array.slice();
const material = new THREE.MeshBasicMaterial({
    color: 0x0088ff,
    wireframe: true,
    side: THREE.DoubleSide
});
const plane = new THREE.Mesh(geometry, material);
plane.rotation.x = -Math.PI / 2; // Rotate to be horizontal
plane.position.y = -15000;
scene.add(plane);

// Animation loop
const clock = new THREE.Clock();
let time = 0;
const animate = () => {
    // Get delta time (this makes sure movement is consistent across different frame rates)
    const elapsedTime = clock.getElapsedTime();
    const deltaTime = elapsedTime - time;
    time = elapsedTime;

    controls.update();

    // Calculate gravitational forces between all planet pairs
    for (let i = 0; i < planets.length; i++) {
        for (let j = i + 1; j < planets.length; j++) {
            let dx = planets[j].mesh.position.x - planets[i].mesh.position.x;
            let dy = planets[j].mesh.position.y - planets[i].mesh.position.y;
            let dz = planets[j].mesh.position.z - planets[i].mesh.position.z;
            let distance = Math.sqrt(dx * dx + dy * dy + dz * dz);

            // Convert distance from sim units to meters (1 sim unit = 100km = 100,000m)
            let distance_m = distance * 100000;

            // Calculate force using real G and distances in meters
            let forceMagnitude = (G * planets[i].mass * planets[j].mass) / (distance_m * distance_m);
            let fx = (forceMagnitude * dx) / distance;
            let fy = (forceMagnitude * dy) / distance;
            let fz = (forceMagnitude * dz) / distance;

            // F = ma, so a = F/m
            // Apply time scaling like C++ code (divide by 96)
            let accelerationI = new THREE.Vector3(
                fx / (planets[i].mass),
                fy / (planets[i].mass),
                fz / (planets[i].mass)
            );
            let accelerationJ = new THREE.Vector3(
                -fx / (planets[j].mass),
                -fy / (planets[j].mass),
                -fz / (planets[j].mass)
            );

            planets[i].accelerate(accelerationI.multiplyScalar(deltaTime));
            planets[j].accelerate(accelerationJ.multiplyScalar(deltaTime));
        }
    }

    // Update all planets
    planets.forEach(planet => {
        planet.updatePosition(deltaTime);
    });

    // Deform the gravity well based on planet positions
    const positions = geometry.attributes.position;
    for (let i = 0; i < positions.count; i++) {
        // Use ORIGINAL positions for distance calculation, not deformed ones
        const localX = originalPositions[i * 3];
        const localY = originalPositions[i * 3 + 1];
        const localZ = originalPositions[i * 3 + 2];

        // Transform from local to world coordinates
        const worldPos = new THREE.Vector3(localX, localY, localZ);
        worldPos.applyMatrix4(plane.matrixWorld);

        let totalDisplacement = 0;

        // Calculate displacement from each planet
        planets.forEach(planet => {
            const dx = planet.mesh.position.x - worldPos.x;
            const dy = planet.mesh.position.y - worldPos.y;
            const dz = planet.mesh.position.z - worldPos.z;
            const distance = Math.sqrt(dx * dx + dy * dy + dz * dz);

            // Convert distance from sim units to meters (1 sim unit = 100km = 100,000m)
            const distance_m = distance * 100000;
            const mass_kg = planet.mass;

            // Schwarzschild radius: rs = (2 * G * M) / c²
            const rs = (2 * G * mass_kg) / (c * c);

            // Embedding diagram depth formula (matching C++ implementation)
                const depth = 2 * Math.sqrt(rs * (distance_m - rs));
                totalDisplacement += depth;
        });

        // Apply displacement to Z coordinate (depth of the well)
        // Use negative to make it dip DOWN (more negative Z = lower)
        positions.setZ(i, totalDisplacement / 800);
    }

    positions.needsUpdate = true;

    renderer.render(scene, camera);
    requestAnimationFrame(animate);
};

animate();