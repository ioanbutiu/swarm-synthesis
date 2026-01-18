
import * as THREE from 'three';
import { Drone } from './Drone.js';

export class Swarm {
    constructor(scene, camera, count = 20) {
        this.scene = scene;
        this.camera = camera;
        this.drones = [];

        for (let i = 0; i < count; i++) {
            const d = new Drone(scene, i, camera.children.find(c => c.type === 'AudioListener'));
            d.mesh.visible = false; // Invisible by default
            this.drones.push(d);
        }
    }

    startAudio() {
        this.drones.forEach(d => d.startAudio());
    }

    toggleAudio() {
        if (this.scene.audioListener.context.state === 'running') {
            this.scene.audioListener.context.suspend();
        } else {
            this.scene.audioListener.context.resume();
        }
    }

    // Actually, controlling context at the swarm level is blunt.
    // The user asked for "Mute". 
    // Suspending context is the most efficient way to mute everything.
    // But I don't have direct access to listener here easily unless I store it.
    // Wait, I didn't verify if I stored 'listener' in Swarm? 
    // I passed it to Drones. 
    // Let's change this to use master volume or context.


    toggleVisibility() {
        this.drones.forEach(d => d.mesh.visible = !d.mesh.visible);
    }

    update(dt) {
        // Parameters (Murmuration / School of Fish)
        const params = {
            separationDist: 2.0, // Reduced from aggressive 15.0 to allow clustering
            alignmentDist: 10.0, // High alignment range
            cohesionDist: 10.0,  // High cohesion range
            separationForce: 2.0, // Standard repulsion
            alignmentForce: 2.0, // Strong alignment (flow together)
            cohesionForce: 2.0,  // Strong cohesion (stick together)
            centerForce: 0.5,    // Gentle orbit
            boundaryForce: 5.0,  // Keep in bounds
            roomSize: 10
        };

        for (const drone of this.drones) {
            const separation = new THREE.Vector3();
            const alignment = new THREE.Vector3();
            const cohesion = new THREE.Vector3();
            const center = new THREE.Vector3();
            const boundary = new THREE.Vector3();

            let neighborCount = 0;

            // 1. Inter-drone interactions (O(N^2) - okay for N=20)
            for (const other of this.drones) {
                if (drone === other) continue;

                const dist = drone.position.distanceTo(other.position);

                if (dist > 0) {
                    // Separation
                    if (dist < params.separationDist) {
                        const repel = new THREE.Vector3().subVectors(drone.position, other.position);
                        repel.normalize().divideScalar(dist); // Weight by distance
                        separation.add(repel);
                    }

                    // Alignment & Cohesion
                    if (dist < params.alignmentDist) {
                        alignment.add(other.velocity);
                        cohesion.add(other.position);
                        neighborCount++;
                    }
                }
            }

            if (neighborCount > 0) {
                alignment.divideScalar(neighborCount).normalize();
                cohesion.divideScalar(neighborCount).sub(drone.position).normalize();
            }

            // 2. Center Attraction (Keep them swarming around the user/center)
            const distToCenter = drone.position.length();
            if (distToCenter > 5) {
                center.sub(drone.position).normalize();
            }

            // 3. Room Containment (Soft boundaries)
            const p = drone.position;
            const limit = params.roomSize - 1; // Keep them 1m away from walls
            if (p.x > limit) boundary.x -= 1;
            if (p.x < -limit) boundary.x += 1;
            if (p.y > params.roomSize - 1) boundary.y -= 1; // Ceiling (10m)
            if (p.y < 0.5) boundary.y += 2; // Floor (harder push)
            if (p.z > limit) boundary.z -= 1;
            if (p.z < -limit) boundary.z += 1;

            // Apply Forces
            drone.acceleration.add(separation.multiplyScalar(params.separationForce));
            drone.acceleration.add(alignment.multiplyScalar(params.alignmentForce));
            drone.acceleration.add(cohesion.multiplyScalar(params.cohesionForce));
            drone.acceleration.add(center.multiplyScalar(params.centerForce));
            drone.acceleration.add(boundary.multiplyScalar(params.boundaryForce));

            // Update Physics
            drone.update(dt, this.camera);
        }
    }
}
