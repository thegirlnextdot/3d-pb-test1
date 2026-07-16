function record3DCanvas(canvasElement) {
    // Capture the canvas stream at 30 FPS
    const stream = canvasElement.captureStream(30);
    const options = { mimeType: 'video/webm; codecs=vp9' };
    const mediaRecorder = new MediaRecorder(stream, options);
    
    const recordedChunks = [];
    
    mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
            recordedChunks.push(event.data);
        }
    };
    
    mediaRecorder.onstop = () => {
        const blob = new Blob(recordedChunks, { type: 'video/webm' });
        // Optional: Send this webm blob to FFmpeg.wasm here to convert to MP4
        downloadVideo(blob); 
    };
    
    mediaRecorder.start();
    
    // Stop recording after 30 seconds
    setTimeout(() => {
        mediaRecorder.stop();
    }, 30000);
}

function downloadVideo(blob) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'my-3d-photobooth.webm';
    document.body.appendChild(a);
    a.click();
    URL.revokeObjectURL(url);
}
