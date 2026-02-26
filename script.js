/**
 * Shadow Clone Jutsu AR Experience
 * Uses MediaPipe Hands for gesture detection.
 */

// Smoke Particle System for Jutsu activation
class SmokeParticle {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        // Explosion velocity outward
        this.vx = (Math.random() - 0.5) * 40;
        this.vy = (Math.random() - 0.5) * 40;
        this.life = 1.0;
        this.decay = Math.random() * 0.02 + 0.015;
        this.size = Math.random() * 30 + 30;
    }
    update() {
        this.x += this.vx;
        this.y += this.vy;
        this.vx *= 0.9; // Friction to slow down explosion
        this.vy *= 0.9;
        this.y -= 2;    // Smoke naturally rises
        this.life -= this.decay;
        this.size += 3; // Smoke expands as it dissipates
    }
    draw(ctx) {
        if (this.life <= 0) return;
        ctx.save();
        ctx.globalAlpha = Math.max(0, this.life * 0.6); // slight transparency
        ctx.fillStyle = '#e0e0e0';
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
}

// Helper class for Clones
class Clone {
    constructor(image, xOffset, yOffset, targetScale, delay = 0) {
        this.image = image;
        this.xOffset = xOffset;
        this.yOffset = yOffset;

        // Physics / Animation states
        this.targetScale = targetScale;
        this.scale = 0;
        this.opacity = 0;
        this.delay = delay;
    }

    update() {
        if (this.delay > 0) {
            this.delay -= 16;
            return;
        }
        // Spring-like transition for popping in
        this.scale += (this.targetScale - this.scale) * 0.2;

        // Fade in opacity
        if (this.opacity < 0.9) {
            this.opacity += 0.08;
        }
    }

    draw(ctx, canvasWidth, canvasHeight, currentFrameSource = null) {
        if (this.delay > 0 || this.opacity <= 0) return;

        ctx.save();
        ctx.globalAlpha = this.opacity;

        // Scale from bottom-center to prevent "floating" or "cut-in-half" feet
        ctx.translate(canvasWidth / 2 + this.xOffset, canvasHeight + this.yOffset);
        ctx.scale(this.scale, this.scale);
        ctx.translate(-canvasWidth / 2, -canvasHeight);

        // Add a mystical glow behind the clone
        ctx.shadowColor = 'rgba(0, 200, 255, 0.6)';
        ctx.shadowBlur = 15;

        // Draw the captured frame or live frame
        const source = currentFrameSource || this.image;
        if (source) {
            ctx.drawImage(source, 0, 0, canvasWidth, canvasHeight);
        }

        ctx.restore();
    }
}

// Main Application Logic
class JutsuApp {
    constructor() {
        // DOM Elements
        this.video = document.getElementById('webcam');
        this.canvas = document.getElementById('ar-canvas');
        this.ctx = this.canvas.getContext('2d');

        this.ui = {
            loading: document.getElementById('loading-screen'),
            loadingText: document.getElementById('loading-text'),
            start: document.getElementById('start-screen'),
            error: document.getElementById('error-screen'),
            errorMsg: document.getElementById('error-msg'),
            hud: document.getElementById('hud'),
            status: document.getElementById('status-text'),
            startBtn: document.getElementById('start-btn'),
            audio: document.getElementById('jutsu-audio'),
            guide: document.getElementById('guide-container')
        };

        // State variables
        this.hands = null;
        this.segmentation = null;
        this.segmentationMask = null;
        this.camera = null;
        this.clones = [];
        this.particles = [];
        this.isJutsuActive = false;

        // Activation states
        this.lastActivationTime = 0;
        this.jutsuCooldown = 3000; // 3 seconds cooldown
        this.gestureHoldStartTime = 0;
        this.gestureHoldDuration = 300; // Faster trigger (0.3s)
        this.isGestureHeld = false;

        // Backbuffer for capturing frames without UI/tracking lines
        this.frameBuffer = document.createElement('canvas');
        this.frameCtx = this.frameBuffer.getContext('2d', { willReadFrequently: true });
        this.results = null;
        this.lastTwoHandTime = 0;

        this.bindEvents();
        this.initMediaPipe();
    }

    bindEvents() {
        this.ui.startBtn.addEventListener('click', () => this.startExperience());
    }

    async initMediaPipe() {
        try {
            this.ui.loadingText.innerText = "Initializing Chakra...";

            // Setup MediaPipe Hands
            this.hands = new Hands({
                locateFile: (file) => {
                    return `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`;
                }
            });

            this.hands.setOptions({
                maxNumHands: 2, // We need both hands for the seal
                modelComplexity: 1,
                minDetectionConfidence: 0.5,
                minTrackingConfidence: 0.5
            });

            this.hands.onResults((results) => this.onResults(results));

            // Setup MediaPipe SelfieSegmentation
            this.segmentation = new SelfieSegmentation({
                locateFile: (file) => {
                    return `https://cdn.jsdelivr.net/npm/@mediapipe/selfie_segmentation/${file}`;
                }
            });
            this.segmentation.setOptions({
                modelSelection: 1, // 1 for fast inference
            });
            this.segmentation.onResults((results) => {
                this.segmentationMask = results.segmentationMask;
            });

            // Dummy initialization to trigger model download
            await this.hands.initialize();
            await this.segmentation.initialize();

            // Show Start screen once loaded
            this.ui.loading.classList.add('hidden');
            this.ui.start.classList.remove('hidden');
        } catch (err) {
            console.error("MediaPipe Init Error:", err);
            this.showError("Failed to load computer vision models. Check your connection.");
        }
    }

    async startExperience() {
        // Unlock AudioContext safely upon user interaction
        if (this.ui.audio) {
            this.ui.audio.volume = 0;
            this.ui.audio.play().then(() => {
                this.ui.audio.pause();
                this.ui.audio.currentTime = 0;
                this.ui.audio.volume = 1;
            }).catch(e => console.warn("Audio unlock failed / missing placeholder file.", e));
        }

        this.ui.start.classList.add('hidden');
        this.ui.loading.classList.remove('hidden');
        this.ui.loadingText.innerText = "Accessing Camera...";

        await this.setupCamera();
    }

    async setupCamera() {
        this.ui.loadingText.innerText = "Requesting camera...";

        try {
            this.camera = new Camera(this.video, {
                onFrame: async () => {
                    if (this.video.readyState >= 2 && !this.isProcessingFrame) {
                        this.isProcessingFrame = true;
                        try {
                            await this.hands.send({ image: this.video });

                            const now = performance.now();
                            if (this.segmentation && (now - this.lastSegTime > 30)) { // 30ms for smooth live masks
                                this.lastSegTime = now;
                                this.segmentation.send({ image: this.video }).catch(e => console.error(e));
                            }
                        } catch (err) {
                            console.error("Frame processing error:", err);
                        }
                        this.isProcessingFrame = false;
                    }
                },
                width: 1280,
                height: 720,
                facingMode: 'user'
            });

            await this.camera.start();

            // Setup dimensions once camera is active
            const w = this.video.videoWidth || 1280;
            const h = this.video.videoHeight || 720;

            this.canvas.width = w;
            this.canvas.height = h;
            this.frameBuffer.width = w;
            this.frameBuffer.height = h;

            this.ui.loading.classList.add('hidden');
            this.ui.hud.classList.remove('hidden');
            this.ui.guide.classList.remove('hidden');

            this.isProcessingFrame = false;
            this.lastSegTime = 0;
            requestAnimationFrame(() => this.renderLoop());
        } catch (err) {
            console.error("Camera failed:", err);
            this.ui.loading.classList.add('hidden');
            this.showError(`Camera error: ${err.message || err.name}. Ensure you are running this app on a local web server (http://localhost), not from the file:// protocol.`);
        }
    }

    showError(msg) {
        this.ui.error.classList.remove('hidden');
        this.ui.errorMsg.innerText = msg;
    }

    onResults(results) {
        this.results = results;
        this.detectGesture(results);
    }

    // --- Math & Gesture Helpers ---
    getDistance(p1, p2) {
        // Cartesian distance between normalized landmarks
        return Math.sqrt(Math.pow(p1.x - p2.x, 2) + Math.pow(p1.y - p2.y, 2));
    }

    isFingerExtended(landmarks, tipIdx, pipIdx) {
        const wrist = landmarks[0];
        const tipDist = this.getDistance(wrist, landmarks[tipIdx]);
        const pipDist = this.getDistance(wrist, landmarks[pipIdx]);
        return tipDist > pipDist * 1.02; // Reduced from 1.05 for easier triggering
    }

    isCloneSeal(landmarks) {
        if (!landmarks) return false;
        const indexExtended = this.isFingerExtended(landmarks, 8, 6);
        const middleExtended = this.isFingerExtended(landmarks, 12, 10);

        // Allow more flexibility: Index and Middle should be extended.
        // Ring and Pinky don't have to be perfectly folded, just less extended than index/middle.
        const ringExtended = this.isFingerExtended(landmarks, 16, 14);
        const pinkyExtended = this.isFingerExtended(landmarks, 20, 18);

        // Permissive: as long as index and middle are up, and at least one other is folded
        return indexExtended && middleExtended && (!ringExtended || !pinkyExtended);
    }

    detectGesture(results) {
        const now = performance.now();
        const landmarks = results.multiHandLandmarks;
        const hasTwoHands = landmarks && landmarks.length >= 2;
        const hasOneHand = landmarks && landmarks.length === 1;

        if (hasTwoHands) {
            const hand1 = landmarks[0];
            const hand2 = landmarks[1];

            const hand1Seal = this.isCloneSeal(hand1);
            const hand2Seal = this.isCloneSeal(hand2);

            const indexTipDist = this.getDistance(hand1[8], hand2[8]);
            const indexPipDist = this.getDistance(hand1[6], hand2[6]);

            // Very generous crossing distance (0.3 of screen)
            const areIndexesCrossed = indexTipDist < 0.3 || indexPipDist < 0.3;

            // Trigger if both are seals and crossed, OR if one is a strong seal and they are very close
            const isCorrectStance = (hand1Seal && hand2Seal && areIndexesCrossed) ||
                ((hand1Seal || hand2Seal) && (indexTipDist < 0.15 || indexPipDist < 0.15));

            if (isCorrectStance) {
                this.handleGestureSuccess(now);
                this.lastTwoHandTime = now; // Remember we had two hands
                return;
            }
        } else if (hasOneHand && (now - (this.lastTwoHandTime || 0) < 1000)) {
            // Grace period: If we had two hands recently and now have one (likely overlap),
            // and that one hand is still a seal, keep the gesture active.
            if (this.isCloneSeal(landmarks[0])) {
                this.handleGestureSuccess(now);
                return;
            }
        }

        this.resetGestureState();
    }

    handleGestureSuccess(now) {
        if (!this.isGestureHeld) {
            this.isGestureHeld = true;
            this.gestureHoldStartTime = now;

            this.ui.status.innerText = "GATHERING CHAKRA...";
            this.ui.status.style.color = "#ffaa00";
        } else {
            const holdTime = now - this.gestureHoldStartTime;
            if (holdTime > this.gestureHoldDuration) {
                this.activateJutsu();
            }
        }
    }

    resetGestureState() {
        this.isGestureHeld = false;
        if (this.isJutsuActive) {
            this.ui.status.innerText = "KAGE BUNSHIN NO JUTSU!";
            this.ui.status.style.color = "#00ffcc";
        } else {
            this.ui.status.innerText = "READY";
            this.ui.status.style.color = "#4df";
        }
    }

    activateJutsu() {
        const now = performance.now();
        if (now - this.lastActivationTime < this.jutsuCooldown) return;

        this.lastActivationTime = now;
        this.isJutsuActive = true;
        this.isGestureHeld = false;

        this.ui.status.innerText = "KAGE BUNSHIN NO JUTSU!";
        this.ui.status.style.color = "#00ffcc";

        // Hide guide when Jutsu triggers
        this.ui.guide.classList.add('hidden');

        // Play SFX
        if (this.ui.audio && this.ui.audio.src) {
            this.ui.audio.currentTime = 0;
            this.ui.audio.play().catch(e => console.warn("Autoplay blocked or missing file", e));
        }

        // Screen Flash Effect for extra punch
        const flash = document.createElement('div');
        flash.style.position = 'absolute';
        flash.style.top = '0';
        flash.style.left = '0';
        flash.style.width = '100vw';
        flash.style.height = '100vh';
        flash.style.backgroundColor = '#fff';
        flash.style.zIndex = '100';
        flash.style.opacity = '0.8';
        flash.style.pointerEvents = 'none';
        flash.style.transition = 'opacity 0.8s ease-out';
        document.getElementById('app-container').appendChild(flash);

        // Next frame, fade out
        requestAnimationFrame(() => {
            requestAnimationFrame(() => {
                flash.style.opacity = '0';
                setTimeout(() => flash.remove(), 800);
            });
        });

        // Capture frame to create clones
        const w = this.canvas.width;
        const h = this.canvas.height;
        this.clones = [];
        this.particles = [];

        // 1. Spawn big central smoke poof around the user IMMEDIATELY
        for (let i = 0; i < 150; i++) {
            this.particles.push(new SmokeParticle(w / 2, h / 2));
        }

        // 2. Delay the snapshot and clone placement
        setTimeout(() => {
            // Generate well-placed clones framing the user (ordered back-to-front)
            // Note: y is now mapped relative to the bottom of the screen to fix cuts.
            const positions = [
                // Farthest Background row (Smallest, most dense)
                { x: -0.40, y: -0.80, s: 0.30, d: 350 }, { x: -0.20, y: -0.83, s: 0.32, d: 350 },
                { x: 0.0, y: -0.85, s: 0.31, d: 400 },
                { x: 0.20, y: -0.83, s: 0.32, d: 350 }, { x: 0.40, y: -0.80, s: 0.30, d: 350 },

                // Background row 2
                { x: -0.45, y: -0.55, s: 0.38, d: 270 }, { x: -0.15, y: -0.58, s: 0.40, d: 270 },
                { x: 0.15, y: -0.58, s: 0.40, d: 270 }, { x: 0.45, y: -0.55, s: 0.38, d: 270 },

                // Mid-Background row
                { x: -0.35, y: -0.30, s: 0.48, d: 200 }, { x: -0.10, y: -0.35, s: 0.50, d: 200 },
                { x: 0.10, y: -0.35, s: 0.50, d: 200 }, { x: 0.35, y: -0.30, s: 0.48, d: 200 },

                // Middle row
                { x: -0.42, y: -0.05, s: 0.58, d: 140 }, { x: -0.22, y: -0.10, s: 0.60, d: 140 },
                { x: 0.22, y: -0.10, s: 0.60, d: 140 }, { x: 0.42, y: -0.05, s: 0.58, d: 140 },

                // Front row 
                { x: -0.32, y: 0.20, s: 0.70, d: 70 }, { x: 0.32, y: 0.20, s: 0.70, d: 70 },

                // Foreground row (Closest, partially off-screen edges)
                { x: -0.48, y: 0.50, s: 0.85, d: 0 }, { x: -0.25, y: 0.45, s: 0.80, d: 0 },
                { x: 0.25, y: 0.45, s: 0.80, d: 0 }, { x: 0.48, y: 0.50, s: 0.85, d: 0 }
            ];

            const numClones = positions.length;

            this.clones = [];
            for (let i = 0; i < numClones; i++) {
                const pos = positions[i];
                // Add stronger randomness for natural feel now that there are more
                const randomX = (pos.x * w) + (Math.random() - 0.5) * (w * 0.08);
                const randomY = (pos.y * h) + (Math.random() - 0.5) * (h * 0.08);
                let scaleAmount = pos.s + (Math.random() * 0.06);
                let delay = pos.d + (Math.random() * 40);

                this.clones.push(new Clone(null, randomX, randomY, scaleAmount, delay));
            }

            // Ensure drawn back to front
            this.clones.sort((a, b) => a.targetScale - b.targetScale);

            // Spawn smoke particles at clone spawn locations with delay
            this.clones.forEach(c => {
                setTimeout(() => {
                    const cx = (w / 2) + c.xOffset;
                    // Center the smoke roughly in the middle of the clone body
                    const cy = h + c.yOffset - (h * c.targetScale * 0.4);
                    for (let i = 0; i < 60; i++) {
                        this.particles.push(new SmokeParticle(cx, cy));
                    }
                }, c.delay);
            });
        }, 400); // 400ms delay for initial smoke

        // Reset jutsu state after duration to allow re-triggering, 
        // but DO NOT clear clones so they remain on screen.
        setTimeout(() => {
            this.isJutsuActive = false;
            this.resetGestureState();
            this.ui.guide.classList.remove('hidden'); // Bring back guide
        }, this.jutsuCooldown - 200);
    }

    renderLoop() {
        this.render();
        requestAnimationFrame(() => this.renderLoop());
    }

    render() {
        const ctx = this.ctx;
        const w = this.canvas.width;
        const h = this.canvas.height;

        if (w === 0 || h === 0) return;

        // Clear canvas
        ctx.clearRect(0, 0, w, h);

        // 1. Draw Live Feed (Background)
        ctx.drawImage(this.video, 0, 0, w, h);

        // 2. Draw Clones (Foreground layer)
        if (this.clones.length > 0) {
            // Cut out the live person for the clones using the segmentation mask
            this.frameCtx.clearRect(0, 0, w, h);
            if (this.segmentationMask) {
                // Draw mask first
                this.frameCtx.globalCompositeOperation = 'source-over';
                this.frameCtx.drawImage(this.segmentationMask, 0, 0, w, h);
                // Keep only parts of video overlapping the mask
                this.frameCtx.globalCompositeOperation = 'source-in';
                this.frameCtx.drawImage(this.video, 0, 0, w, h);

                // Add fades to edges so clones don't look "cut in half" at screen bounds
                this.frameCtx.globalCompositeOperation = 'destination-out';

                // Bottom fade 
                const bottomGrad = this.frameCtx.createLinearGradient(0, h * 0.85, 0, h);
                bottomGrad.addColorStop(0, 'rgba(0,0,0,0)');
                bottomGrad.addColorStop(1, 'rgba(0,0,0,1)');
                this.frameCtx.fillStyle = bottomGrad;
                this.frameCtx.fillRect(0, 0, w, h);

                // Left fade
                const leftGrad = this.frameCtx.createLinearGradient(0, 0, w * 0.08, 0);
                leftGrad.addColorStop(0, 'rgba(0,0,0,1)');
                leftGrad.addColorStop(1, 'rgba(0,0,0,0)');
                this.frameCtx.fillStyle = leftGrad;
                this.frameCtx.fillRect(0, 0, w, h);

                // Right fade
                const rightGrad = this.frameCtx.createLinearGradient(w * 0.92, 0, w, 0);
                rightGrad.addColorStop(0, 'rgba(0,0,0,0)');
                rightGrad.addColorStop(1, 'rgba(0,0,0,1)');
                this.frameCtx.fillStyle = rightGrad;
                this.frameCtx.fillRect(0, 0, w, h);

                // Reset blend mode
                this.frameCtx.globalCompositeOperation = 'source-over';
            } else {
                this.frameCtx.drawImage(this.video, 0, 0, w, h);
            }

            this.clones.forEach(clone => {
                clone.update();
                clone.draw(ctx, w, h, this.frameBuffer);
            });

            // Draw the isolated main person ON TOP of the clones so they appear to be in the center/front
            if (this.segmentationMask) {
                ctx.save();
                // We add a tiny bit of shadow to the real person so they pop out from the clones
                ctx.shadowColor = 'rgba(0,0,0,0.5)';
                ctx.shadowBlur = 10;
                ctx.drawImage(this.frameBuffer, 0, 0, w, h);
                ctx.restore();
            }
        }

        // 3. Draw Smoke Particles on top of everything to mask generation
        if (this.particles.length > 0) {
            this.particles.forEach(p => {
                p.update();
                p.draw(ctx);
            });
            // remove dead particles
            this.particles = this.particles.filter(p => p.life > 0);
        }

        // 4. Hand Tracking Layer (Themed Colors)
        if (this.results && this.results.multiHandLandmarks) {
            ctx.save();
            const HAND_CONNECTIONS = [
                [0, 1], [1, 2], [2, 3], [3, 4], // Thumb
                [0, 5], [5, 6], [6, 7], [7, 8], // Index
                [5, 9], [9, 10], [10, 11], [11, 12], // Middle
                [9, 13], [13, 14], [14, 15], [15, 16], // Ring
                [13, 17], [0, 17], [17, 18], [18, 19], [19, 20] // Pinky & Palm
            ];

            this.results.multiHandLandmarks.forEach((landmarks) => {
                try {
                    if (typeof drawConnectors !== 'undefined') {
                        // Naruto Orange Chakra Threads
                        drawConnectors(ctx, landmarks, HAND_CONNECTIONS, { color: '#ff8c00', lineWidth: 2.5 });
                    }
                    if (typeof drawLandmarks !== 'undefined') {
                        // Yellow Chakra Contact Points
                        drawLandmarks(ctx, landmarks, { color: '#ffd700', lineWidth: 1, radius: 2 });
                    }
                } catch (e) {
                    console.error("Drawing error:", e);
                }
            });
            ctx.restore();
        }
    }
}

// Bootstrap
window.addEventListener('DOMContentLoaded', () => {
    new JutsuApp();
});
