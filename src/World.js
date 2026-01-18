
import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';
import { Swarm } from './Swarm.js';

export class World {
    constructor(container) {
        this.container = container;
        this.clock = new THREE.Clock();

        // Scene
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x000000);

        // Camera (Viewer)
        this.camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
        this.camera.position.set(0, 1.7, 0); // Eye level

        // Controls
        this.controls = new PointerLockControls(this.camera, document.body);
        this.controls.pointerSpeed = 0.3; // Reduced sensitivity (default 1.0)


        // Movement state
        this.move = { forward: false, backward: false, left: false, right: false };
        this.velocity = new THREE.Vector3();
        this.direction = new THREE.Vector3();

        document.addEventListener('keydown', (e) => this.onKeyDown(e));
        document.addEventListener('keyup', (e) => this.onKeyUp(e));

        // Renderer
        this.renderer = new THREE.WebGLRenderer({ antialias: true });
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setPixelRatio(window.devicePixelRatio);
        this.container.appendChild(this.renderer.domElement);

        // Audio Listener
        this.listener = new THREE.AudioListener();
        this.camera.add(this.listener);

        // Minimap Camera (Static Top-Down)
        // Room is 20x20. Center is 0,0.
        // Ortho camera left/right/top/bottom are relative to the camera position if we use lookAt(0,0,0)
        // We set position to (0, 20, 0).
        // To cover -10 to 10 with margin, let's say 12.
        const orthoSize = 12;
        this.mapCamera = new THREE.OrthographicCamera(-orthoSize, orthoSize, orthoSize, -orthoSize, 1, 50);
        this.mapCamera.position.set(0, 20, 0); // Position FIRST
        this.mapCamera.up.set(0, 0, -1);
        this.mapCamera.lookAt(0, 0, 0);
        // this.mapCamera.updateProjectionMatrix();

        // Player Marker (Red Square)
        const playerMarkerGeo = new THREE.PlaneGeometry(1, 1);
        const playerMarkerMat = new THREE.MeshBasicMaterial({ color: 0xff0000 });
        this.playerMarker = new THREE.Mesh(playerMarkerGeo, playerMarkerMat);
        this.playerMarker.rotation.x = -Math.PI / 2; // Flat on ground
        this.scene.add(this.playerMarker);

        // Room
        this.createRoom();

        // Swarm
        this.swarm = new Swarm(this.scene, this.camera, 40);

        // Resize Handler
        window.addEventListener('resize', () => this.onWindowResize(), false);
        window.addEventListener('keydown', (e) => {
            if (e.key === 'v' || e.key === 'V') {
                this.swarm.toggleVisibility();
            }
            if (e.key === 'm' || e.key === 'M') {
                this.toggleAudio();
            }
        });
    }

    createRoom() {
        const geometry = new THREE.BoxGeometry(20, 10, 20);
        const edges = new THREE.EdgesGeometry(geometry);
        const line = new THREE.LineSegments(edges, new THREE.LineBasicMaterial({ color: 0xffffff, linewidth: 1 }));
        line.position.y = 5; // Center on floor
        this.scene.add(line);
    }

    onWindowResize() {
        this.camera.aspect = window.innerWidth / window.innerHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(window.innerWidth, window.innerHeight);
    }

    onKeyDown(event) {
        switch (event.code) {
            case 'ArrowUp':
            case 'KeyW': this.move.forward = true; break;
            case 'ArrowLeft':
            case 'KeyA': this.move.left = true; break;
            case 'ArrowDown':
            case 'KeyS': this.move.backward = true; break;
            case 'ArrowRight':
            case 'KeyD': this.move.right = true; break;
        }
    }

    onKeyUp(event) {
        switch (event.code) {
            case 'ArrowUp':
            case 'KeyW': this.move.forward = false; break;
            case 'ArrowLeft':
            case 'KeyA': this.move.left = false; break;
            case 'ArrowDown':
            case 'KeyS': this.move.backward = false; break;
            case 'ArrowRight':
            case 'KeyD': this.move.right = false; break;
        }
    }

    updateControls(dt) {
        if (this.controls.isLocked) {
            this.velocity.x -= this.velocity.x * 10.0 * dt;
            this.velocity.z -= this.velocity.z * 10.0 * dt;

            this.direction.z = Number(this.move.forward) - Number(this.move.backward);
            this.direction.x = Number(this.move.right) - Number(this.move.left);
            this.direction.normalize();

            if (this.move.forward || this.move.backward) this.velocity.z -= this.direction.z * 100.0 * dt;
            if (this.move.left || this.move.right) this.velocity.x -= this.direction.x * 100.0 * dt;

            this.controls.moveRight(-this.velocity.x * dt);
            this.controls.moveForward(-this.velocity.z * dt);

            // Bounds Check (Clamp Player to Room)
            // Room is -10 to 10 in X/Z. Wall thickness issues? use 9.5
            const limit = 9.5;
            this.camera.position.x = Math.max(-limit, Math.min(limit, this.camera.position.x));
            this.camera.position.z = Math.max(-limit, Math.min(limit, this.camera.position.z));

            // Floor/Ceiling check (0 to 10)
            this.camera.position.y = Math.max(1.0, Math.min(9.0, this.camera.position.y));
        }
    }

    render() {
        const dt = this.clock.getDelta();

        this.updateControls(dt);
        this.swarm.update(dt);

        const width = window.innerWidth;
        const height = window.innerHeight;

        // 1. Render Main View (Full Screen)
        this.renderer.setViewport(0, 0, width, height);
        this.renderer.setScissor(0, 0, width, height);
        this.renderer.setScissorTest(true);
        this.renderer.render(this.scene, this.camera);

        // 2. Render Minimap
        // Sync Player Marker
        this.playerMarker.position.copy(this.camera.position);
        this.playerMarker.position.y = 0.5; // Slightly above ground

        // Static Camera - no positional update needed

        const mapSize = 250;
        const mapPadding = 20;
        this.renderer.setViewport(mapPadding, mapPadding, mapSize, mapSize);
        this.renderer.setScissor(mapPadding, mapPadding, mapSize, mapSize);
        this.renderer.setScissorTest(true);

        this.renderer.render(this.scene, this.mapCamera);
    }
    async start() {
        if (this.listener.context.state === 'suspended') {
            await this.listener.context.resume();
        }
        this.swarm.startAudio();
        this.controls.lock(); // Lock mouse on start
    }

    toggleAudio() {
        if (this.listener.context.state === 'running') {
            this.listener.context.suspend();
        } else {
            this.listener.context.resume();
        }
    }
}
