// 1. Check initial state on new tab load
chrome.storage.local.get(['showWidget', 'widgetShape', 'widgetPhotos'], (data) => {
    if (data.showWidget && data.widgetPhotos) {
        initGlobalWidget(data.widgetShape, data.widgetPhotos);
    }
});

// 2. Listen for real-time changes (Instantly pop up on all open tabs when clicked)
chrome.storage.onChanged.addListener((changes, namespace) => {
    if (namespace === 'local') {
        if (changes.showWidget && changes.showWidget.newValue === true) {
            chrome.storage.local.get(['widgetShape', 'widgetPhotos'], (data) => {
                initGlobalWidget(data.widgetShape, data.widgetPhotos);
            });
        } else if (changes.showWidget && changes.showWidget.newValue === false) {
            const widget = document.getElementById('global-3d-widget');
            if (widget) document.body.removeChild(widget);
        }
    }
});

// Listen for messages from the Live Server webpage (Untitled-2.js)
window.addEventListener('message', (event) => {
    if (event.data && event.data.type === 'START_3D_WIDGET') {
        console.log("Widget data received! Saving to Chrome Storage...");
        chrome.storage.local.set({
            showWidget: true,
            widgetShape: event.data.shape,
            widgetPhotos: event.data.photos
        }, () => {
            if (chrome.runtime.lastError) {
                console.error("Chrome Storage Error:", chrome.runtime.lastError);
            } else {
                console.log("Successfully saved to Chrome! Open a real website like Wikipedia to see it.");
            }
        });
    }
});

// 3. The Injection Logic
function initGlobalWidget(shape, photos) {
    // Avoid injecting multiple times on the same page
    if (document.getElementById('global-3d-widget')) return;

    // Create the widget container
    const widget = document.createElement('div');
    widget.id = 'global-3d-widget';
    widget.style.position = 'fixed';
    widget.style.bottom = '20px';
    widget.style.right = '20px';
    widget.style.width = '300px';
    widget.style.height = '300px';
    widget.style.zIndex = '2147483647'; // Maximum possible z-index to stay on top

    // Drag Handle
    const dragHandle = document.createElement('div');
    dragHandle.innerHTML = '☩';
    dragHandle.style.position = 'absolute';
    dragHandle.style.top = '10px';
    dragHandle.style.left = '10px';
    dragHandle.style.width = '24px';
    dragHandle.style.height = '24px';
    dragHandle.style.background = 'rgba(0,0,0,0.5)';
    dragHandle.style.color = 'white';
    dragHandle.style.borderRadius = '50%';
    dragHandle.style.display = 'flex';
    dragHandle.style.alignItems = 'center';
    dragHandle.style.justifyContent = 'center';
    dragHandle.style.cursor = 'grab';
    dragHandle.style.zIndex = '10000';
    dragHandle.style.userSelect = 'none';

    // Close Button
    const closeBtn = document.createElement('button');
    closeBtn.innerText = '✖';
    closeBtn.style.position = 'absolute';
    closeBtn.style.top = '10px';
    closeBtn.style.right = '10px';
    closeBtn.style.zIndex = '10000';
    closeBtn.style.background = 'rgba(255,0,0,0.8)';
    closeBtn.style.color = 'white';
    closeBtn.style.border = 'none';
    closeBtn.style.borderRadius = '50%';
    closeBtn.style.width = '24px';
    closeBtn.style.height = '24px';
    closeBtn.style.cursor = 'pointer';

    closeBtn.addEventListener('click', () => {
        // Turn it off everywhere
        chrome.storage.local.set({ showWidget: false });
    });

    widget.appendChild(dragHandle);
    widget.appendChild(closeBtn);
    document.body.appendChild(widget);

    // Initialize Three.js directly inside the foreign webpage
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(75, 1, 0.1, 1000);
    camera.position.z = 3;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(300, 300);
    widget.appendChild(renderer.domElement);

    const controls = new THREE.OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.autoRotate = true;

    const textureLoader = new THREE.TextureLoader();
    const materials = photos.map(url => new THREE.MeshBasicMaterial({ map: textureLoader.load(url) }));

    let geometry, mesh;
    if (shape === 'cube') {
        geometry = new THREE.BoxGeometry(2, 2, 2);
        mesh = new THREE.Mesh(geometry, materials);
    } else if (shape === 'pyramid') {
        geometry = new THREE.BufferGeometry();
        const vertices = new Float32Array([
            -1, -1, 1, 1, -1, 1, 0, 1, 0, 1, -1, 1, 1, -1, -1, 0, 1, 0,
            1, -1, -1, -1, -1, -1, 0, 1, 0, -1, -1, -1, -1, -1, 1, 0, 1, 0
        ]);
        const uvs = new Float32Array([0, 0, 1, 0, 0.5, 1, 0, 0, 1, 0, 0.5, 1, 0, 0, 1, 0, 0.5, 1, 0, 0, 1, 0, 0.5, 1]);
        geometry.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
        geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
        geometry.computeVertexNormals();
        geometry.addGroup(0, 3, 0); geometry.addGroup(3, 3, 1); geometry.addGroup(6, 3, 2); geometry.addGroup(9, 3, 3);
        materials.forEach(mat => mat.side = THREE.DoubleSide);
        mesh = new THREE.Mesh(geometry, materials);
    } else if (shape === 'head') {
        geometry = new THREE.SphereGeometry(1.5, 32, 32);
        mesh = new THREE.Mesh(geometry, materials[0]);
        let currentIndex = 0;
        renderer.domElement.addEventListener('click', (e) => {
            if (e.button === 0) {
                currentIndex = (currentIndex + 1) % photos.length;
                mesh.material = materials[currentIndex];
            }
        });
    }

    scene.add(mesh);

    function animate() {
        requestAnimationFrame(animate);
        controls.update();
        renderer.render(scene, camera);
    }
    animate();

    // Dragging Logic
    let isDragging = false, offsetX = 0, offsetY = 0;
    dragHandle.addEventListener('mousedown', (e) => {
        isDragging = true; dragHandle.style.cursor = 'grabbing';
        offsetX = e.clientX - widget.getBoundingClientRect().left;
        offsetY = e.clientY - widget.getBoundingClientRect().top;
    });
    document.addEventListener('mousemove', (e) => {
        if (isDragging) { widget.style.left = `${e.clientX - offsetX}px`; widget.style.top = `${e.clientY - offsetY}px`; widget.style.right = 'auto'; widget.style.bottom = 'auto'; }
    });
    document.addEventListener('mouseup', () => { isDragging = false; dragHandle.style.cursor = 'grab'; });
}