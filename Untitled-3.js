import * as THREE from 'three';

// Assuming you have an array of 6 base64 image strings or Object URLs
function createPhotoCube(photoUrls) {
    const scene = new THREE.Scene();
    
    // Create the Cube Geometry
    const geometry = new THREE.BoxGeometry(2, 2, 2);
    
    // Create a texture loader
    const textureLoader = new THREE.TextureLoader();
    
    // Load each photo into a separate material
    const materials = photoUrls.map(url => {
        const texture = textureLoader.load(url);
        return new THREE.MeshBasicMaterial({ map: texture });
    });
    
    // Apply the 6 materials to the 6 faces of the cube
    const cube = new THREE.Mesh(geometry, materials);
    scene.add(cube);
    
    return { scene, cube };
}
