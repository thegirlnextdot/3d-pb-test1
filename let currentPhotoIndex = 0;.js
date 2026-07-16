let currentPhotoIndex = 0;
let clock = new THREE.Clock();

function animateHeadMesh() {
    requestAnimationFrame(animateHeadMesh);
    
    const elapsedTime = clock.getElapsedTime();
    
    // Rotate the head mesh continuously
    headMesh.rotation.y += 0.01;
    
    // Swap expression (texture) every 3 seconds
    if (elapsedTime > 3) {
        currentPhotoIndex = (currentPhotoIndex + 1) % headPhotos.length;
        
        // Update the material texture
        headMesh.material.map = textureLoader.load(headPhotos[currentPhotoIndex]);
        headMesh.material.needsUpdate = true;
        
        clock.start(); // reset the timer
    }
    
    renderer.render(scene, camera);
}
