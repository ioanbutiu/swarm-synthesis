
import * as THREE from 'three';
import { getDroneFrequency } from './AudioUtils.js';

export class Drone {
    constructor(scene, id, listener) {
        this.scene = scene;
        this.id = id;
        this.listener = listener;

        // Position & Physics
        this.position = new THREE.Vector3(
            (Math.random() - 0.5) * 10,
            1 + Math.random() * 8,
            (Math.random() - 0.5) * 10
        );
        this.velocity = new THREE.Vector3(
            (Math.random() - 0.5) * 0.1,
            (Math.random() - 0.5) * 0.1,
            (Math.random() - 0.5) * 0.1
        );
        this.acceleration = new THREE.Vector3();

        // Visuals
        // Visuals
        this.mesh = this.createVisuals();
        this.mesh.position.copy(this.position);
        this.scene.add(this.mesh);

        // Audio
        this.initAudio();
    }

    initAudio() {
        if (!this.listener) return;

        const sound = new THREE.PositionalAudio(this.listener);
        const oscillator = this.listener.context.createOscillator();
        const gain = this.listener.context.createGain();

        oscillator.type = 'sine';
        oscillator.frequency.value = getDroneFrequency(this.id, 20); // 20 is total count, hardcoded for now or pass in

        sound.setNodeSource(oscillator);
        sound.setRefDistance(2);
        sound.setRolloffFactor(1);
        sound.setVolume(0.5); // Adjust volume

        // Connect graph
        // oscillator -> gain -> sound (which handles panning/distance)
        // Actually PositionalAudio wraps the source. 
        // We can just use sound.setNodeSource(oscillator).
        // But to control start/stop easily we usually interact with oscillator.

        this.sound = sound;
        this.oscillator = oscillator;

        this.mesh.add(sound);

        // Note: Oscillator must be started by a user gesture. 
        // We will expose a start method.
    }

    startAudio() {
        if (this.oscillator) {
            try {
                this.oscillator.start();
            } catch (e) {
                // Ignore if already started
            }
        }
    }

    createVisuals() {
        const group = new THREE.Group();

        // 1. Pixel Art Border (Wireframe Box or LineLoop)
        // Using EdgesGeometry on a plane for a sharp 1px outline
        const size = 0.4;
        const geometry = new THREE.PlaneGeometry(size, size);
        const edges = new THREE.EdgesGeometry(geometry);
        const borderMat = new THREE.LineBasicMaterial({ color: 0xffffff });
        const border = new THREE.LineSegments(edges, borderMat);
        group.add(border);

        // 2. Small Center Dot (Solid Square)
        const dotSize = 0.05;
        const dotGeo = new THREE.PlaneGeometry(dotSize, dotSize);
        const dotMat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
        const dot = new THREE.Mesh(dotGeo, dotMat);
        group.add(dot);

        return group;
    }

    update(dt, camera) {
        // Physics integration
        this.velocity.add(this.acceleration);
        // Clamp speed
        const maxSpeed = 8; // Faster for murmuration swoops
        if (this.velocity.length() > maxSpeed * dt) {
            this.velocity.clampLength(0, maxSpeed * dt);
        }

        this.position.add(this.velocity);
        this.mesh.position.copy(this.position);

        // Billboard (Face camera)
        this.mesh.children[0].lookAt(camera.position); // Rotate just the vertical billboard part?
        this.mesh.children[1].lookAt(camera.position);
        this.mesh.lookAt(camera.position); // This rotates the whole group

        // Reset acceleration
        this.acceleration.set(0, 0, 0);
    }
}
