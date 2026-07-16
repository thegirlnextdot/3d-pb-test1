// JavaScript to initialize camera
async function startCamera() {
    const video = document.getElementById('webcam');
    try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true });
        video.srcObject = stream;
    } catch (err) {
        console.error("Error accessing webcam:", err);
    }
}

// Photobooth Logic Variables
const modeBtns = document.querySelectorAll('.mode-btn');
const modeTextIndicator = document.getElementById('mode-text-indicator');

const captureBtn = document.getElementById('capture-btn');
const resetBtn = document.getElementById('reset-btn');
const bgUploadInput = document.getElementById('bg-upload-input');
const uploadBgBtn = document.getElementById('upload-bg-btn');

const generateBtn = document.getElementById('generate-btn');

const thumbnailsDiv = document.getElementById('thumbnails');
const videoElement = document.getElementById('webcam');
const captureCanvas = document.getElementById('capture-canvas');
const ctx = captureCanvas.getContext('2d');

const page1 = document.getElementById('page-1');
const page2 = document.getElementById('page-2');
const downloadVideoBtn = document.getElementById('download-mp4-btn');
const shareSocialBtn = document.getElementById('share-social-btn');
const downloadGifBtn = document.getElementById('download-gif-btn');
const downloadJsonBtn = document.getElementById('download-json-btn');
const speedBtn = document.getElementById('speed-btn');
const formatSelect = document.getElementById('format-select');
const floatingBtn = document.getElementById('floating-btn');
const miniSphereBtn = document.getElementById('mini-sphere-btn');
const miniSphereUpload = document.getElementById('mini-sphere-upload');
const backBtn = document.getElementById('back-btn');

let capturedPhotos = [];
let maxPhotos = 6; // Default to 6 for Cube
let currentShape = 'cube';
let panoramicBgUrl = 'bryan-goff-IuyhXAia8EA-unsplash.jpg'; // Default background

// Speed controls
const speedMultipliers = [1, -1, -0.5, 0, 0.5];
let currentSpeedIndex = 0; // Default to 1x speed
let isFloatingPhotosEnabled = false;
let isMiniSphereEnabled = false;
let miniSphereGroup = null;
let miniSphereUrl = null;

// Helper for dynamic resolutions
function getFormatResolution(isVideo = true) {
    const format = formatSelect ? formatSelect.value : '16:9';
    if (isVideo) {
        if (format === '16:9') return { width: 1280, height: 720 };
        if (format === '9:16') return { width: 720, height: 1280 };
        if (format === '16:16' || format === '1:1') return { width: 1080, height: 1080 };
        if (format === '3:4') return { width: 960, height: 1280 };
    } else {
        if (format === '16:9') return { width: 720, height: 405 };
        if (format === '9:16') return { width: 405, height: 720 };
        if (format === '16:16' || format === '1:1') return { width: 500, height: 500 };
        if (format === '3:4') return { width: 480, height: 640 };
    }
    return isVideo ? { width: 1280, height: 720 } : { width: 720, height: 405 };
}

// Handle BG Upload
bgUploadInput.addEventListener('change', (event) => {
    const file = event.target.files[0];
    if (file && (file.type === 'image/png' || file.type === 'image/jpeg')) {
        if (panoramicBgUrl && panoramicBgUrl.startsWith('blob:')) {
            URL.revokeObjectURL(panoramicBgUrl); // Clean up previous blob
        }
        panoramicBgUrl = URL.createObjectURL(file);
        uploadBgBtn.innerHTML = 'BG Uploaded ✓';
        uploadBgBtn.style.color = '#00A300';

        // Instantly update the 3D scene background if it exists
        if (scene) {
            const textureLoader = new THREE.TextureLoader();
            const bgTexture = textureLoader.load(panoramicBgUrl);
            bgTexture.mapping = THREE.EquirectangularReflectionMapping;
            scene.background = bgTexture;
        }
    }
});

// Handle Shape Selection Change
modeBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        // Update highlights visually
        modeBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');

        const shape = btn.getAttribute('data-shape');
        currentShape = shape;

        // Set limits based on selection
        if (shape === 'cube') { maxPhotos = 6; modeTextIndicator.innerText = 'Cube'; }
        else if (shape === 'pyramid') { maxPhotos = 5; modeTextIndicator.innerText = 'Prism'; }
        else if (shape === 'sphere') { maxPhotos = 8; modeTextIndicator.innerText = 'Sphere'; }
        else if (shape === 'hemisphere') { maxPhotos = 8; modeTextIndicator.innerText = 'Hemisphere'; }
        else if (shape === 'ellipsoid') { maxPhotos = 8; modeTextIndicator.innerText = 'Ellipsoid'; }
        else if (shape === 'icosahedron') { maxPhotos = 8; modeTextIndicator.innerText = 'Icosahedron'; }

        // Reset the photobooth session when changing shapes
        capturedPhotos = [];
        updateUI();
    });
});

// Capture Photo Button Click
captureBtn.addEventListener('click', () => {
    if (capturedPhotos.length < maxPhotos) {
        // Flip horizontally to match the mirrored webcam view
        ctx.save();
        ctx.translate(captureCanvas.width, 0);
        ctx.scale(-1, 1);
        ctx.drawImage(videoElement, 0, 0, captureCanvas.width, captureCanvas.height);
        ctx.restore();

        // Convert canvas data to a compressed JPEG Base64 URL (saves memory so Chrome Extension storage doesn't crash)
        const photoDataUrl = captureCanvas.toDataURL('image/jpeg', 0.5);
        capturedPhotos.push(photoDataUrl);

        updateUI();
    }
});

// Reset Button Click
resetBtn.addEventListener('click', () => {
    capturedPhotos = [];
    updateUI();
});

// Back Button from 3D View
backBtn.addEventListener('click', () => {
    page2.style.display = 'none';
    page1.style.visibility = 'visible';
    startCamera(); // Restart webcam
});

// Handle Speed Button Click
speedBtn.addEventListener('click', () => {
    currentSpeedIndex = (currentSpeedIndex + 1) % speedMultipliers.length;
    const multiplier = speedMultipliers[currentSpeedIndex];

    if (controls) {
        controls.autoRotate = multiplier !== 0;
        controls.autoRotateSpeed = 2.0 * multiplier;
    }

    speedBtn.innerText = `Speed ${multiplier}x`;
});

// Handle Floating Photos Toggle
floatingBtn.addEventListener('click', () => {
    isFloatingPhotosEnabled = !isFloatingPhotosEnabled;
    floatingBtn.innerText = `Floating: ${isFloatingPhotosEnabled ? 'ON' : 'OFF'}`;
    if (isFloatingPhotosEnabled) createFloatingPhotos();
    else if (floatingPhotosGroup && scene) { scene.remove(floatingPhotosGroup); floatingPhotosGroup = null; }
});

// Create Floating Photos Helper
function createFloatingPhotos() {
    if (floatingPhotosGroup || !scene || capturedPhotos.length === 0) return;

    floatingPhotosGroup = new THREE.Group();
    const textureLoader = new THREE.TextureLoader();
    const planeGeo = new THREE.PlaneGeometry(3, 2); // Approximate 3:2 camera aspect ratio
    const floatMaterials = capturedPhotos.map(photoUrl => {
        return new THREE.MeshBasicMaterial({
            map: textureLoader.load(photoUrl),
            transparent: true,
            opacity: 0.85,
            side: THREE.DoubleSide
        });
    });

    for (let i = 0; i < 40; i++) {
        const mat = floatMaterials[Math.floor(Math.random() * floatMaterials.length)];
        const mesh = new THREE.Mesh(planeGeo, mat);
        const angle = Math.random() * Math.PI * 2;
        const radius = 8 + Math.random() * 15; // Float randomly outside the main shape
        mesh.position.set(Math.cos(angle) * radius, (Math.random() - 0.5) * 40, Math.sin(angle) * radius);
        mesh.rotation.set(Math.random() * Math.PI * 2, Math.random() * Math.PI * 2, Math.random() * Math.PI * 2);
        const scale = 0.5 + Math.random() * 1.5;
        mesh.scale.set(scale, scale, scale);
        mesh.userData = {
            speedY: 0.05 + Math.random() * 0.15,
            rotX: (Math.random() - 0.5) * 0.05,
            rotY: (Math.random() - 0.5) * 0.05,
            rotZ: (Math.random() - 0.5) * 0.05
        };
        floatingPhotosGroup.add(mesh);
    }
    scene.add(floatingPhotosGroup);
}

// Handle Mini Sphere Toggle & Upload
miniSphereBtn.addEventListener('click', () => {
    if (isMiniSphereEnabled) {
        isMiniSphereEnabled = false;
        miniSphereBtn.innerText = 'Mini Sphere: OFF';
        if (miniSphereGroup && scene) {
            scene.remove(miniSphereGroup);
            miniSphereGroup = null;
        }
    } else {
        miniSphereUpload.click(); // Trigger the hidden file input
    }
});

miniSphereUpload.addEventListener('change', (event) => {
    const file = event.target.files[0];
    if (file && (file.type === 'image/png' || file.type === 'image/jpeg')) {
        if (miniSphereUrl && miniSphereUrl.startsWith('blob:')) {
            URL.revokeObjectURL(miniSphereUrl);
        }
        miniSphereUrl = URL.createObjectURL(file);
        isMiniSphereEnabled = true;
        miniSphereBtn.innerText = 'Mini Sphere: ON';
        createMiniSpheres();
    }
    event.target.value = ''; // Reset so the exact same file can be uploaded again if needed
});

// Create Mini Spheres Helper
function createMiniSpheres() {
    if (miniSphereGroup || !scene || !miniSphereUrl) return;

    miniSphereGroup = new THREE.Group();
    const textureLoader = new THREE.TextureLoader();
    const sphereGeo = new THREE.SphereGeometry(0.8, 32, 32);
    const material = new THREE.MeshBasicMaterial({
        map: textureLoader.load(miniSphereUrl),
        side: THREE.DoubleSide
    });

    // Create 15 floating mini-spheres
    for (let i = 0; i < 15; i++) {
        const mesh = new THREE.Mesh(sphereGeo, material);
        const angle = Math.random() * Math.PI * 2;
        const radius = 6 + Math.random() * 10;
        mesh.position.set(Math.cos(angle) * radius, (Math.random() - 0.5) * 40, Math.sin(angle) * radius);
        mesh.rotation.set(Math.random() * Math.PI * 2, Math.random() * Math.PI * 2, Math.random() * Math.PI * 2);
        const scale = 0.5 + Math.random() * 1.0;
        mesh.scale.set(scale, scale, scale);
        mesh.userData = {
            speedY: 0.04 + Math.random() * 0.1,
            rotX: (Math.random() - 0.5) * 0.05,
            rotY: (Math.random() - 0.5) * 0.05,
            rotZ: (Math.random() - 0.5) * 0.05
        };
        miniSphereGroup.add(mesh);
    }
    scene.add(miniSphereGroup);
}

// Generate 3D Output
generateBtn.addEventListener('click', async () => {
    // Hide the 2D elements and show the 3D container
    page1.style.visibility = 'hidden';
    page2.style.display = 'block';

    // Stop the webcam to save resources
    const stream = videoElement.srcObject;
    if (stream) stream.getTracks().forEach(track => track.stop());

    let finalPhotos = capturedPhotos;

    // Initialize the 3D scene
    initThreeJS(currentShape, finalPhotos);

    // Reveal Share button if the browser/device supports it
    if (navigator.share) {
        shareSocialBtn.style.display = '';
    }
});

// Handle Window Resize for 3D Viewer
window.addEventListener('resize', () => {
    if (camera && renderer && page2.style.display === 'block') {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
    }
});

let camera;
let renderer;
let scene;
let currentMesh;
let isRecordingVideo = false;
let recordingStartTime = 0;
let controls;
let floatingPhotosGroup = null;

function initThreeJS(shape, photos) {
    // Clear any existing 3D canvas before creating a new one
    document.getElementById('canvas-wrapper').innerHTML = '';

    // 1. Setup Scene, Camera, and Renderer
    scene = new THREE.Scene();
    floatingPhotosGroup = null;
    miniSphereGroup = null;

    // Output resolution dynamically scales with window
    camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
    camera.position.z = 5;

    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); // Enable transparency & canvas capturing
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(window.devicePixelRatio); // High DPI displays
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.objectFit = 'contain';
    document.getElementById('canvas-wrapper').appendChild(renderer.domElement);

    // Setup Orbit Controls for interaction and auto-rotation
    controls = new THREE.OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true; // Animate smoothly when dragging
    const multiplier = speedMultipliers[currentSpeedIndex];
    controls.autoRotate = multiplier !== 0;
    controls.autoRotateSpeed = 2.0 * multiplier; // Set initial speed

    // 2. Load Textures from Captured Photos
    const textureLoader = new THREE.TextureLoader();

    // Load panoramic background and set it as the scene background
    const bgTexture = textureLoader.load(panoramicBgUrl);
    bgTexture.mapping = THREE.EquirectangularReflectionMapping;
    scene.background = bgTexture;

    const materials = photos.map(photoDataUrl => {
        const texture = textureLoader.load(photoDataUrl);
        return new THREE.MeshBasicMaterial({ map: texture });
    });

    // 3. Create Geometry based on selection
    let geometry;
    let mesh;

    if (shape === 'cube' || shape === 'pyramid') {
        if (shape === 'cube') {
            geometry = new THREE.BoxGeometry(2, 2, 2);
        } else if (shape === 'pyramid') {
            // Triangular Prism (5 faces) mapped to 5 photos
            geometry = new THREE.CylinderGeometry(1.5, 1.5, 2, 3).toNonIndexed();

            // Fix UV mapping for the 3 side faces so they show the full image instead of a squished 1/3
            const uvs = geometry.attributes.uv.array;
            for (let i = 0; i < 3; i++) {
                const offset = i * 12; // 6 vertices per side * 2 floats (u, v)
                // Triangle 1: top-left, bottom-left, top-right
                uvs[offset + 0] = 0; uvs[offset + 1] = 1;
                uvs[offset + 2] = 0; uvs[offset + 3] = 0;
                uvs[offset + 4] = 1; uvs[offset + 5] = 1;
                // Triangle 2: bottom-left, bottom-right, top-right
                uvs[offset + 6] = 0; uvs[offset + 7] = 0;
                uvs[offset + 8] = 1; uvs[offset + 9] = 0;
                uvs[offset + 10] = 1; uvs[offset + 11] = 1;
            }

            geometry.clearGroups();
            geometry.addGroup(0, 6, 0); // Side 1
            geometry.addGroup(6, 6, 1); // Side 2
            geometry.addGroup(12, 6, 2); // Side 3
            geometry.addGroup(18, 9, 3); // Top cap
            geometry.addGroup(27, 9, 4); // Bottom cap
        }

        materials.forEach(mat => mat.side = THREE.DoubleSide);
        mesh = new THREE.Mesh(geometry, materials);

        let startX = 0, startY = 0;

        // Shuffle faces on left mouse click (ignore if the user was dragging to rotate)
        renderer.domElement.addEventListener('pointerdown', (event) => {
            startX = event.clientX;
            startY = event.clientY;
        });
        renderer.domElement.addEventListener('pointerup', (event) => {
            const diffX = Math.abs(event.clientX - startX);
            const diffY = Math.abs(event.clientY - startY);

            // If mouse moved less than 5 pixels, treat it as a deliberate click
            if (diffX < 5 && diffY < 5 && event.button === 0) {
                // Shuffle the materials array randomly so each side swaps photos
                const shuffled = [...mesh.material].sort(() => Math.random() - 0.5);
                mesh.material = shuffled;
            }
        });

    } else {
        // Sphere, Hemisphere, Ellipsoid, Icosahedron
        if (shape === 'sphere') {
            geometry = new THREE.SphereGeometry(1.5, 32, 32);
        } else if (shape === 'hemisphere') {
            geometry = new THREE.SphereGeometry(1.5, 32, 32, 0, Math.PI * 2, 0, Math.PI / 2);
        } else if (shape === 'ellipsoid') {
            geometry = new THREE.SphereGeometry(1.5, 32, 32);
        } else if (shape === 'icosahedron') {
            geometry = new THREE.IcosahedronGeometry(1.5, 0);
        }

        materials.forEach(mat => mat.side = THREE.DoubleSide);
        mesh = new THREE.Mesh(geometry, materials[0]); // Start with the first photo

        // Apply scaling for Ellipsoid
        if (shape === 'ellipsoid') {
            mesh.scale.set(1, 1.5, 1);
        }

        let currentPhotoIndex = 0;
        let startX = 0, startY = 0;

        // Swap expression on left mouse click (ignore if the user was dragging to rotate)
        renderer.domElement.addEventListener('pointerdown', (event) => {
            startX = event.clientX;
            startY = event.clientY;
        });
        renderer.domElement.addEventListener('pointerup', (event) => {
            const diffX = Math.abs(event.clientX - startX);
            const diffY = Math.abs(event.clientY - startY);

            // If mouse moved less than 5 pixels, treat it as a deliberate click
            if (diffX < 5 && diffY < 5 && event.button === 0) {
                currentPhotoIndex = (currentPhotoIndex + 1) % photos.length;
                mesh.material = materials[currentPhotoIndex];
            }
        });
    }

    scene.add(mesh);
    currentMesh = mesh;

    // Add soft fuzzy white glow outside the shape (60% opacity, ~45% spread)
    const glowCanvas = document.createElement('canvas');
    glowCanvas.width = 256;
    glowCanvas.height = 256;
    const glowCtx = glowCanvas.getContext('2d');
    const glowGradient = glowCtx.createRadialGradient(128, 128, 0, 128, 128, 128);
    glowGradient.addColorStop(0, 'rgba(255, 255, 255, 1)');
    glowGradient.addColorStop(0.3, 'rgba(255, 255, 255, 0.8)');
    glowGradient.addColorStop(0.6, 'rgba(255, 255, 255, 0.3)');
    glowGradient.addColorStop(1, 'rgba(255, 255, 255, 0)');
    glowCtx.fillStyle = glowGradient;
    glowCtx.fillRect(0, 0, 256, 256);

    const glowTexture = new THREE.CanvasTexture(glowCanvas);
    const glowSpriteMaterial = new THREE.SpriteMaterial({
        map: glowTexture,
        color: 0xffffff,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });
    const glowSprite = new THREE.Sprite(glowSpriteMaterial);
    glowSprite.scale.set(4.0, 4.0, 1); // Soft ~25% spread beyond the 2x2 shape
    glowSprite.renderOrder = -1; // Render behind the main 3D shape
    scene.add(glowSprite);

    if (isFloatingPhotosEnabled) createFloatingPhotos();
    if (isMiniSphereEnabled) createMiniSpheres();

    // 4. Animate and Render Loop
    function animate() {
        requestAnimationFrame(animate);

        // Animate floating trippy photos smoothly and loop
        if (floatingPhotosGroup) {
            floatingPhotosGroup.children.forEach(mesh => {
                mesh.position.y += mesh.userData.speedY;
                mesh.rotation.x += mesh.userData.rotX;
                mesh.rotation.y += mesh.userData.rotY;
                mesh.rotation.z += mesh.userData.rotZ;
                if (mesh.position.y > 20) mesh.position.y = -20;
            });
        }

        // Animate mini spheres smoothly and loop
        if (miniSphereGroup) {
            miniSphereGroup.children.forEach(mesh => {
                mesh.position.y += mesh.userData.speedY;
                mesh.rotation.x += mesh.userData.rotX;
                mesh.rotation.y += mesh.userData.rotY;
                mesh.rotation.z += mesh.userData.rotZ;
                if (mesh.position.y > 20) mesh.position.y = -20;
            });
        }

        if (isRecordingVideo && currentMesh) {
            // Orbit the camera smoothly around the object for exact 360 over 10s
            const elapsed = performance.now() - recordingStartTime;
            const progress = elapsed / 10000;
            const angle = progress * Math.PI * 2;
            camera.position.x = Math.sin(angle) * 5;
            camera.position.z = Math.cos(angle) * 5;
            camera.position.y = 0;
            camera.lookAt(0, 0, 0);
        } else if (controls) {
            controls.update();
        }

        renderer.render(scene, camera);
    }
    animate();
}

// --- Download Handlers ---

let videoMimeType = 'video/webm';
let videoExtension = 'webm';

// Use MP4 on iOS/Safari if supported for better Instagram compatibility
if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported('video/mp4')) {
    videoMimeType = 'video/mp4';
    videoExtension = 'mp4';
}

function capture10sVideo(onComplete, buttonElement) {
    if (isRecordingVideo) return;

    const originalText = buttonElement.innerText;
    buttonElement.innerText = "Generating 10s Video...";
    buttonElement.style.pointerEvents = "none";

    const originalAutoRotate = controls.autoRotate;
    controls.autoRotate = false;

    const res = getFormatResolution(true);
    const originalPixelRatio = renderer.getPixelRatio();

    // Temporarily apply recording aspect ratio and resolution
    renderer.setPixelRatio(1);
    renderer.setSize(res.width, res.height, false);
    camera.aspect = res.width / res.height;
    camera.updateProjectionMatrix();

    camera.position.set(0, 0, 5);
    camera.lookAt(0, 0, 0);
    currentMesh.rotation.set(0, 0, 0);
    controls.update();

    const stream = renderer.domElement.captureStream(30);
    const mediaRecorder = new MediaRecorder(stream, { mimeType: videoMimeType });
    const chunks = [];

    mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
    };

    mediaRecorder.onstop = () => {
        const blob = new Blob(chunks, { type: videoMimeType });

        buttonElement.innerText = originalText;
        buttonElement.style.pointerEvents = "auto";

        controls.autoRotate = originalAutoRotate;
        isRecordingVideo = false;

        // Restore original full screen settings
        renderer.setPixelRatio(originalPixelRatio);
        renderer.setSize(window.innerWidth, window.innerHeight);
        renderer.domElement.style.width = '100%';
        renderer.domElement.style.height = '100%';
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();

        onComplete(blob);
    };

    mediaRecorder.start();
    isRecordingVideo = true;
    recordingStartTime = performance.now();

    setTimeout(() => {
        mediaRecorder.stop();
    }, 10000);
}

// 1. Generate & Download recorded video
downloadVideoBtn.addEventListener('click', () => {
    capture10sVideo((blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `3d-photobooth.${videoExtension}`;
        a.click();
        URL.revokeObjectURL(url);
    }, downloadVideoBtn);
});

// 2. Generate & Share recorded video to Socials (Mobile & Mac Safari)
shareSocialBtn.addEventListener('click', async () => {
    if (!navigator.share) return;
    capture10sVideo(async (blob) => {
        const file = new File([blob], `3d-photobooth.${videoExtension}`, { type: videoMimeType });
        if (navigator.canShare && !navigator.canShare({ files: [file] })) {
            alert('Your browser does not support sharing this video directly. Please download it instead.');
            return;
        }
        try {
            await navigator.share({
                title: '3D Photobooth Video',
                files: [file]
            });
        } catch (err) {
            console.error('Error sharing:', err);
        }
    }, shareSocialBtn);
});

// 2. Download JSON (Transparent)
downloadJsonBtn.addEventListener('click', () => {
    if (!currentMesh) return;
    const json = currentMesh.toJSON();
    const blob = new Blob([JSON.stringify(json)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = '3d-model.json';
    a.click();
    URL.revokeObjectURL(url);
});

// 3. Download GIF (Transparent)
downloadGifBtn.addEventListener('click', () => {
    downloadGifBtn.innerText = "Preparing GIF Worker...";
    downloadGifBtn.disabled = true;

    if (typeof GIF === 'undefined') {
        alert("gif.js is not loaded.");
        downloadGifBtn.innerText = "📥 GIF";
        downloadGifBtn.disabled = false;
        return;
    }

    // Fetch worker as blob to avoid cross-origin issues
    fetch('https://cdnjs.cloudflare.com/ajax/libs/gif.js/0.2.0/gif.worker.js')
        .then(res => res.blob())
        .then(blob => {
            const workerUrl = URL.createObjectURL(blob);
            const res = getFormatResolution(false);

            const gif = new GIF({
                workers: 2,
                quality: 10,
                width: res.width,
                height: res.height,
                transparent: '#000000',
                workerScript: workerUrl
            });

            const fps = 15;
            const duration = 5; // 5 second loop
            const totalFrames = fps * duration;
            let frame = 0;

            const originalAutoRotate = controls.autoRotate;
            controls.autoRotate = false;

            const originalPixelRatio = renderer.getPixelRatio();

            // Temporarily apply recording aspect ratio and resolution
            renderer.setPixelRatio(1);
            renderer.setSize(res.width, res.height, false);
            camera.aspect = res.width / res.height;
            camera.updateProjectionMatrix();

            camera.position.set(0, 0, 5);
            camera.lookAt(0, 0, 0);
            if (currentMesh) currentMesh.rotation.set(0, 0, 0);
            if (controls) controls.update();

            const tempCanvas = document.createElement('canvas');
            tempCanvas.width = res.width;
            tempCanvas.height = res.height;
            const tempCtx = tempCanvas.getContext('2d');

            downloadGifBtn.innerText = "Generating GIF... (may take a while)";

            function captureFrame() {
                if (frame < totalFrames) {
                    // Orbit camera to show off the 360 background for GIFs as well
                    const angle = (frame / totalFrames) * Math.PI * 2;
                    camera.position.x = Math.sin(angle) * 5;
                    camera.position.z = Math.cos(angle) * 5;
                    camera.position.y = 0;
                    camera.lookAt(0, 0, 0);
                    renderer.render(scene, camera);

                    tempCtx.clearRect(0, 0, tempCanvas.width, tempCanvas.height);
                    tempCtx.drawImage(renderer.domElement, 0, 0, tempCanvas.width, tempCanvas.height);

                    gif.addFrame(tempCanvas, { copy: true, delay: 1000 / fps });

                    frame++;
                    requestAnimationFrame(captureFrame);
                } else {
                    controls.autoRotate = originalAutoRotate;

                    // Restore original full screen settings
                    renderer.setPixelRatio(originalPixelRatio);
                    renderer.setSize(window.innerWidth, window.innerHeight);
                    renderer.domElement.style.width = '100%';
                    renderer.domElement.style.height = '100%';
                    camera.aspect = window.innerWidth / window.innerHeight;
                    camera.updateProjectionMatrix();

                    gif.on('finished', function (gifBlob) {
                        const url = URL.createObjectURL(gifBlob);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = '3d-model.gif';
                        a.click();
                        URL.revokeObjectURL(url);
                        URL.revokeObjectURL(workerUrl);

                        downloadGifBtn.innerText = "📥 GIF";
                        downloadGifBtn.disabled = false;
                    });

                    gif.render();
                }
            }
            captureFrame();
        })
        .catch(err => {
            console.error('Failed to load gif worker', err);
            downloadGifBtn.innerText = "📥 GIF";
            downloadGifBtn.disabled = false;
        });
});

// Helper function to refresh thumbnails and button states
function updateUI() {
    // Clear current thumbnails
    thumbnailsDiv.innerHTML = '';

    // Render new thumbnails
    capturedPhotos.forEach((photoUrl) => {
        const img = document.createElement('img');
        img.src = photoUrl;
        img.style.width = '125px'; // Fit perfectly inside box width
        img.style.height = 'auto';
        img.style.border = '4px solid black';
        thumbnailsDiv.appendChild(img);
    });

    // Manage Reset Button state visually
    if (capturedPhotos.length > 0) {
        resetBtn.classList.remove('disabled');
    } else {
        resetBtn.classList.add('disabled');
    }

    // Manage Capture & Generate Button states visually
    if (capturedPhotos.length >= maxPhotos) {
        captureBtn.style.pointerEvents = 'none';
        captureBtn.style.opacity = '0.5';
        generateBtn.classList.remove('disabled');
    } else {
        captureBtn.style.pointerEvents = 'auto';
        captureBtn.style.opacity = '1';
        generateBtn.classList.add('disabled');
    }
}

// Start the camera when the script loads
startCamera();
