const videoElement = document.getElementsByClassName('input_video')[0];
const canvasElement = document.getElementsByClassName('output_canvas')[0];
const ctx = canvasElement.getContext('2d');

// Canvas persistente (donde se guarda la pintura)
const paintCanvas = document.createElement('canvas');
const pCtx = paintCanvas.getContext('2d');

let hue = 0;

function onResults(results) {
    if (!results.segmentationMask) return;

    // Configurar tamaños por primera vez
    if (paintCanvas.width !== videoElement.videoWidth) {
        paintCanvas.width = canvasElement.width = videoElement.videoWidth;
        paintCanvas.height = canvasElement.height = videoElement.videoHeight;
        pCtx.fillStyle = 'black';
        pCtx.fillRect(0, 0, paintCanvas.width, paintCanvas.height);
    }

    // 1. Dibujar la máscara en un canvas temporal para analizarla
    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = canvasElement.width;
    tempCanvas.height = canvasElement.height;
    const tCtx = tempCanvas.getContext('2d');
    tCtx.drawImage(results.segmentationMask, 0, 0);
    const maskData = tCtx.getImageData(0, 0, tempCanvas.width, tempCanvas.height).data;

    // 2. Lógica de pintura: Escaneamos la silueta
    const step = 8; // Grosor del pincel
    hue += 2; // El color cambia constantemente

    for (let y = 0; y < paintCanvas.height; y += step) {
        for (let x = 0; x < paintCanvas.width; x += step) {
            const index = (y * paintCanvas.width + x) * 4;
            
            // Si el píxel es parte de la persona
            if (maskData[index] > 150) {
                pCtx.beginPath();
                pCtx.fillStyle = `hsla(${hue}, 80%, 50%, 0.5)`;
                pCtx.arc(x, y, step / 2, 0, Math.PI * 2);
                pCtx.fill();
            }
        }
    }

    // 3. Renderizar resultado final (Fondo negro + Pintura + Silueta actual)
    ctx.clearRect(0, 0, canvasElement.width, canvasElement.height);
    
    // Dibujamos lo acumulado
    ctx.drawImage(paintCanvas, 0, 0);

    // Opcional: Dibujar un borde brillante a tu silueta actual para verte
    ctx.globalCompositeOperation = 'screen';
    ctx.filter = 'blur(4px)';
    ctx.drawImage(results.segmentationMask, 0, 0);
    ctx.filter = 'none';
    ctx.globalCompositeOperation = 'source-over';
}

// Configurar MediaPipe
const selfieSegmentation = new SelfieSegmentation({locateFile: (file) => {
    return `https://cdn.jsdelivr.net/npm/@mediapipe/selfie_segmentation/${file}`;
}});

selfieSegmentation.setOptions({ modelSelection: 1 });
selfieSegmentation.onResults(onResults);

// Control de teclado para borrar
window.addEventListener('keydown', (e) => {
    if (e.code === 'Space') {
        pCtx.fillStyle = 'black';
        pCtx.fillRect(0, 0, paintCanvas.width, paintCanvas.height);
    }
});

async function start() {
    const stream = await navigator.mediaDevices.getUserMedia({ video: true });
    videoElement.srcObject = stream;
    videoElement.play();

    async function loop() {
        await selfieSegmentation.send({image: videoElement});
        requestAnimationFrame(loop);
    }
    loop();
}

start();