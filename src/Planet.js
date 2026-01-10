import * as THREE from 'three';

export class Planet {
    constructor(options = {}) {
        const {
            color = 0xff0000,
            position = { x: 0, y: 0, z: 0 },
            velocity = { x: 0, y: 0, z: 0 },
            mass = 1,
            density = 5515  // Earth's density in kg/m³ as default
        } = options;

        // Physics properties
        this.mass = mass;
        this.density = density;

        // Calculate radius from mass and density (like the C++ code)
        // Volume = mass / density
        // Radius from volume of sphere: r = ∛(3V / 4π)
        const volume = this.mass / this.density;  // m³
        const radius_m = Math.pow((3 * volume) / (4 * Math.PI), 1/3);  // meters
        this.radius = radius_m / 100000;  // Scale to sim units (1 sim unit = 100km)

        // Rendering properties
        this.geometry = new THREE.SphereGeometry(this.radius, 32, 32);
        this.material = new THREE.MeshBasicMaterial({
            color: color,
            wireframe: true
        });
        this.mesh = new THREE.Mesh(this.geometry, this.material);

        this.mesh.position.set(position.x, position.y, position.z);
        this.velocity = new THREE.Vector3(velocity.x, velocity.y, velocity.z);
        this.acceleration = new THREE.Vector3(0, 0, 0);
    }

    addToScene(scene) {
        scene.add(this.mesh);
    }

    accelerate(deltaV) {
        this.velocity.add(deltaV);
    }

    updatePosition(deltaTime = 1) {
        const deltaPosition = this.velocity.clone().multiplyScalar(deltaTime);
        this.mesh.position.add(deltaPosition);
    }
}
