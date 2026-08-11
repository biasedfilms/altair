// ==========================================
// ALTAIR
// Generative Stellar Visualization
// v0.9.3 — Pre-release Renderer
// ==========================================

const canvas = document.getElementById("starCanvas");
const ctx = canvas.getContext("2d", { alpha: false });

const textInput = document.getElementById("textInput");
const representationMode = document.getElementById("representationMode");
const generateButton = document.getElementById("generateButton");
const resetButton = document.getElementById("resetButton");
const generationStatus = document.getElementById("generationStatus");

const sizeControl = document.getElementById("sizeControl");
const densityControl = document.getElementById("densityControl");
const brightnessControl = document.getElementById("brightnessControl");
const particleSizeControl = document.getElementById("particleSizeControl");
const rotationControl = document.getElementById("rotationControl");

const backgroundCanvas = document.createElement("canvas");
const backgroundCtx = backgroundCanvas.getContext("2d");

const particles = [];
const glyphCache = new Map();

const GLYPH_SIZE = 28;
const COLOR_BINS = 12;
const BACKGROUND_STAR_COUNT = 120;
const GENERATION_DURATION = 2400;

let currentText = "ALTAIR";
let currentSeed = 0;
let currentSpectrum = null;
let currentMode = "hybrid";
let colorTable = [];

let paused = false;
let generating = false;
let generationProgress = 1;
let generationStart = 0;
let time = 0;
let automaticRotation = 0;

const interaction = {
    mouseX: 0,
    mouseY: 0,
    targetMouseX: 0,
    targetMouseY: 0,
    rotationX: 0,
    rotationY: 0,
    targetRotationX: 0,
    targetRotationY: 0,
    zoom: 1,
    targetZoom: 1,
    dragging: false,
    lastX: 0,
    lastY: 0
};

const SPECTRA = [
    {
        name: "COOL",
        colors: [
            { r: 120, g: 170, b: 255 },
            { r: 170, g: 205, b: 255 },
            { r: 220, g: 235, b: 255 },
            { r: 255, g: 255, b: 255 }
        ]
    },
    {
        name: "WARM",
        colors: [
            { r: 255, g: 170, b: 80 },
            { r: 255, g: 205, b: 120 },
            { r: 255, g: 235, b: 180 },
            { r: 255, g: 255, b: 240 }
        ]
    },
    {
        name: "HOT",
        colors: [
            { r: 100, g: 140, b: 255 },
            { r: 150, g: 180, b: 255 },
            { r: 210, g: 220, b: 255 },
            { r: 255, g: 255, b: 255 }
        ]
    }
];

function hashText(text) {
    let hash = 2166136261;
    for (let i = 0; i < text.length; i++) {
        hash ^= text.charCodeAt(i);
        hash +=
            (hash << 1) +
            (hash << 4) +
            (hash << 7) +
            (hash << 8) +
            (hash << 24);
    }
    return hash >>> 0;
}

function createRandom(seed) {
    let value = seed;
    return function () {
        value += 0x6D2B79F5;
        let result = value;
        result = Math.imul(result ^ (result >>> 15), result | 1);
        result ^= result + Math.imul(result ^ (result >>> 7), result | 61);
        return ((result ^ (result >>> 14)) >>> 0) / 4294967296;
    };
}

function analyzeText(text) {
    const characters = Array.from(text);
    const frequency = {};
    for (const char of characters) {
        frequency[char] = (frequency[char] || 0) + 1;
    }
    return characters.map((char) => {
        const code = char.codePointAt(0);
        return {
            character: char,
            code,
            binary: code.toString(2).padStart(8, "0"),
            frequency: frequency[char]
        };
    });
}

function selectSpectrum(seed) {
    return SPECTRA[seed % SPECTRA.length];
}

function interpolateColor(a, b, amount) {
    return {
        r: Math.round(a.r + (b.r - a.r) * amount),
        g: Math.round(a.g + (b.g - a.g) * amount),
        b: Math.round(a.b + (b.b - a.b) * amount)
    };
}

function getSpectrumColor(spectrum, value) {
    const colors = spectrum.colors;
    const scaled = value * (colors.length - 1);
    const index = Math.min(Math.floor(scaled), colors.length - 2);
    return interpolateColor(colors[index], colors[index + 1], scaled - index);
}

function getBinaryValue(binary) {
    return parseInt(binary, 2) / 255;
}

function buildColorTable() {
    const table = new Array(COLOR_BINS);
    for (let i = 0; i < COLOR_BINS; i++) {
        const color = getSpectrumColor(currentSpectrum, i / (COLOR_BINS - 1));
        table[i] = {
            r: color.r,
            g: color.g,
            b: color.b,
            css: `rgb(${color.r}, ${color.g}, ${color.b})`
        };
    }
    return table;
}

function createGlyph(character, colorIndex) {
    const color = colorTable[colorIndex];
    const canvasGlyph = document.createElement("canvas");
    const padding = 6;
    canvasGlyph.width = GLYPH_SIZE + padding * 2;
    canvasGlyph.height = GLYPH_SIZE + padding * 2;

    const glyphCtx = canvasGlyph.getContext("2d");
    glyphCtx.textAlign = "center";
    glyphCtx.textBaseline = "middle";
    glyphCtx.font = `${GLYPH_SIZE}px monospace`;
    glyphCtx.fillStyle = color.css;
    glyphCtx.fillText(character, canvasGlyph.width / 2, canvasGlyph.height / 2);

    return canvasGlyph;
}

function getGlyph(character, colorIndex) {
    const key = `${currentMode}|${character}|${colorIndex}`;
    let glyph = glyphCache.get(key);
    if (!glyph) {
        glyph = createGlyph(character, colorIndex);
        glyphCache.set(key, glyph);
    }
    return glyph;
}

function createBackgroundCache() {
    backgroundCanvas.width = canvas.width;
    backgroundCanvas.height = canvas.height;

    backgroundCtx.fillStyle = "#050505";
    backgroundCtx.fillRect(0, 0, backgroundCanvas.width, backgroundCanvas.height);

    const random = createRandom(currentSeed ^ 0xA17A17);

    backgroundCtx.fillStyle = "#ffffff";

    for (let i = 0; i < BACKGROUND_STAR_COUNT; i++) {
        const x = random() * backgroundCanvas.width;
        const y = random() * backgroundCanvas.height;
        const size = 0.4 + random() * 1.4;
        const opacity = 0.15 + random() * 0.65;

        backgroundCtx.globalAlpha = opacity;
        backgroundCtx.beginPath();
        backgroundCtx.arc(x, y, size, 0, Math.PI * 2);
        backgroundCtx.fill();
    }

    backgroundCtx.globalAlpha = 1;
}

function clearParticles() {
    particles.length = 0;
}

function createParticles() {
    const analyzed = analyzeText(currentText);
    if (analyzed.length === 0) return;

    clearParticles();

    currentSeed = hashText(currentText);
    currentSpectrum = selectSpectrum(currentSeed);
    colorTable = buildColorTable();

    const random = createRandom(currentSeed);
    const radius = Math.min(canvas.width, canvas.height) * 0.28;
    const count = Number(densityControl.value);

    for (let i = 0; i < count; i++) {
        const theta = random() * Math.PI * 2;
        const phi = Math.acos(2 * random() - 1);
        const distance = radius * Math.cbrt(random());
        const sinPhi = Math.sin(phi);

        const targetX = distance * sinPhi * Math.cos(theta);
        const targetY = distance * sinPhi * Math.sin(theta);
        const targetZ = distance * Math.cos(phi);

        const scatterAngle = random() * Math.PI * 2;
        const scatterDistance = radius * (1.2 + random() * 1.8);

        const startX = Math.cos(scatterAngle) * scatterDistance;
        const startY = (random() - 0.5) * radius * 3;
        const startZ = Math.sin(scatterAngle) * scatterDistance;

        const data = analyzed[Math.floor(random() * analyzed.length)];

        particles.push({
            char: data.character,
            binary: data.binary,
            binaryInfluence: getBinaryValue(data.binary),
            targetX,
            targetY,
            targetZ,
            startX,
            startY,
            startZ,
            x3d: startX,
            y3d: startY,
            z3d: startZ,
            x: 0,
            y: 0,
            depth: 0,
            motionSeed: random() * Math.PI * 2,
            motionSpeed: 0.15 + random() * 0.35,
            turbulence: 2 + random() * 8,
            brightnessOffset: random() * Math.PI * 2,
            brightnessPulse: 1,
            colorIndex: Math.floor(COLOR_BINS / 2),
            glyph: null,
            renderSize: GLYPH_SIZE,
            renderOpacity: 1
        });
    }

    createBackgroundCache();

    const uniqueCharacters = new Set(analyzed.map((item) => item.character));
    for (const character of uniqueCharacters) {
        for (let i = 0; i < COLOR_BINS; i++) {
            getGlyph(character, i);
        }
    }

    for (const particle of particles) {
        particle.glyph = getGlyph(particle.char, particle.colorIndex);
    }
}

function startGeneration() {
    generationProgress = 0;
    generationStart = performance.now();
    generating = true;
    generationStatus.textContent = "ANALYZING INPUT";
}

function updateGeneration(now) {
    if (!generating) return;

    generationProgress = Math.min(
        (now - generationStart) / GENERATION_DURATION,
        1
    );

    if (generationProgress < 0.15) {
        generationStatus.textContent = "ANALYZING INPUT";
    } else if (generationProgress < 0.35) {
        generationStatus.textContent = "GENERATING PARTICLES";
    } else if (generationProgress < 0.78) {
        generationStatus.textContent = "CONSTRUCTING STELLAR FIELD";
    } else {
        generationStatus.textContent = "APPLYING SPECTRUM";
    }

    const t = generationProgress;
    const eased = t < 0.5
        ? 4 * t * t * t
        : 1 - Math.pow(-2 * t + 2, 3) / 2;

    for (const particle of particles) {
        particle.x3d = particle.startX + (particle.targetX - particle.startX) * eased;
        particle.y3d = particle.startY + (particle.targetY - particle.startY) * eased;
        particle.z3d = particle.startZ + (particle.targetZ - particle.startZ) * eased;
    }

    if (generationProgress >= 1) {
        generating = false;
        generationStatus.textContent = `READY — ${currentText}`;
    }
}

function updateSurface(deltaTime) {
    if (paused || generating) return;

    time += deltaTime;

    for (const particle of particles) {
        const motionTime = time * particle.motionSpeed;
        const seed = particle.motionSeed;

        const waveX = Math.sin(motionTime + seed);
        const waveY = Math.cos(motionTime * 0.8 + seed * 1.7);
        const waveZ = Math.sin(motionTime * 0.6 + seed * 2.1);

        let turbulence = particle.turbulence;
        if (currentMode === "hybrid") {
            turbulence *= 0.8 + particle.binaryInfluence * 0.8;
        }

        particle.x3d = particle.targetX + waveX * turbulence;
        particle.y3d = particle.targetY + waveY * turbulence;
        particle.z3d = particle.targetZ + waveZ * turbulence * 0.7;

        const pulse = Math.sin(time * 0.7 + particle.brightnessOffset);
        particle.brightnessPulse = 0.85 + (pulse + 1) * 0.075;
    }
}

function updateInteraction() {
    const smooth = 0.08;

    interaction.mouseX += (interaction.targetMouseX - interaction.mouseX) * smooth;
    interaction.mouseY += (interaction.targetMouseY - interaction.mouseY) * smooth;
    interaction.rotationX += (interaction.targetRotationX - interaction.rotationX) * smooth;
    interaction.rotationY += (interaction.targetRotationY - interaction.rotationY) * smooth;
    interaction.zoom += (interaction.targetZoom - interaction.zoom) * smooth;
}

function projectParticles() {
    const centerX = canvas.width / 2;
    const centerY = canvas.height / 2;
    const radius = Math.min(canvas.width, canvas.height) * 0.28;

    const visualSize = Number(sizeControl.value);
    const brightness = Number(brightnessControl.value);
    const particleScale = Number(particleSizeControl.value);

    const finalRotationY = interaction.rotationY + automaticRotation;
    const cosY = Math.cos(finalRotationY);
    const sinY = Math.sin(finalRotationY);
    const cosX = Math.cos(interaction.rotationX);
    const sinX = Math.sin(interaction.rotationX);
    const parallaxX = interaction.mouseX * 18;
    const parallaxY = interaction.mouseY * 18;

    for (const particle of particles) {
        const rotatedX = particle.x3d * cosY - particle.z3d * sinY;
        const rotatedZ = particle.x3d * sinY + particle.z3d * cosY;

        const rotatedY = particle.y3d * cosX - rotatedZ * sinX;
        const finalZ = particle.y3d * sinX + rotatedZ * cosX;

        const depth = Math.max(
            0,
            Math.min(1, (finalZ + radius) / (radius * 2))
        );

        particle.depth = depth;

        let scale = (0.55 + depth * 0.65) * interaction.zoom * visualSize;

        if (currentMode === "hybrid") {
            scale *= 0.92 + particle.binaryInfluence * 0.16;
        }

        particle.x = centerX + rotatedX * scale + parallaxX;
        particle.y = centerY + rotatedY * scale + parallaxY;

        let renderSize = GLYPH_SIZE * scale * particleScale;

        if (currentMode === "hybrid") {
            renderSize *= 0.85 + particle.binaryInfluence * 0.30;
        }

        particle.renderSize = Math.max(2, renderSize);

        let opacity =
            (0.15 + depth * 0.85) *
            brightness *
            particle.brightnessPulse;

        if (currentMode === "hybrid") {
            opacity *= 0.8 + particle.binaryInfluence * 0.2;
        }

        if (generating) {
            opacity *= 0.1 + generationProgress * 0.9;
        }

        particle.renderOpacity = Math.min(1, opacity);

        let colorValue = depth;
        if (currentMode === "hybrid") {
            colorValue = Math.min(
                1,
                depth * (0.85 + particle.binaryInfluence * 0.25)
            );
        }

        const colorIndex = Math.max(
            0,
            Math.min(
                COLOR_BINS - 1,
                Math.floor(colorValue * (COLOR_BINS - 1))
            )
        );

        if (colorIndex !== particle.colorIndex) {
            particle.colorIndex = colorIndex;
            particle.glyph = getGlyph(particle.char, colorIndex);
        }
    }
}

function drawBackground() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
    ctx.drawImage(backgroundCanvas, 0, 0);
}

function drawCorona() {
    const centerX = canvas.width / 2;
    const centerY = canvas.height / 2;
    const radius =
        Math.min(canvas.width, canvas.height) *
        0.28 *
        Number(sizeControl.value) *
        interaction.zoom;

    const brightness = Number(brightnessControl.value);
    const color = getSpectrumColor(currentSpectrum, 0.65);

    const gradient = ctx.createRadialGradient(
        centerX,
        centerY,
        radius * 0.65,
        centerX,
        centerY,
        radius * 1.35
    );

    gradient.addColorStop(
        0,
        `rgba(${color.r},${color.g},${color.b},${0.055 * brightness})`
    );
    gradient.addColorStop(
        0.55,
        `rgba(${color.r},${color.g},${color.b},${0.025 * brightness})`
    );
    gradient.addColorStop(1, "rgba(0,0,0,0)");

    ctx.globalCompositeOperation = "lighter";
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius * 1.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = "source-over";
}

function drawCore() {
    const centerX = canvas.width / 2;
    const centerY = canvas.height / 2;
    const radius =
        Math.min(canvas.width, canvas.height) *
        0.28 *
        Number(sizeControl.value) *
        interaction.zoom;

    const brightness = Number(brightnessControl.value);
    const color = getSpectrumColor(currentSpectrum, 0.98);
    const pulse = 1 + Math.sin(time * 0.8) * 0.02;
    const coreRadius = radius * 0.38 * pulse;

    const gradient = ctx.createRadialGradient(
        centerX,
        centerY,
        0,
        centerX,
        centerY,
        coreRadius
    );

    gradient.addColorStop(
        0,
        `rgba(255,255,255,${0.16 * brightness})`
    );
    gradient.addColorStop(
        0.35,
        `rgba(${color.r},${color.g},${color.b},${0.08 * brightness})`
    );
    gradient.addColorStop(1, "rgba(0,0,0,0)");

    ctx.globalCompositeOperation = "lighter";
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(centerX, centerY, coreRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = "source-over";
}

function drawParticles() {
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;

    for (const particle of particles) {
        let glyph = particle.glyph;

        if (currentMode === "binary") {
            const bitIndex = Math.floor(particle.depth * 8) % 8;
            glyph = getGlyph(particle.binary[bitIndex], particle.colorIndex);
        }

        if (!glyph) continue;

        const size = particle.renderSize;
        ctx.globalAlpha = particle.renderOpacity;

        ctx.drawImage(
            glyph,
            particle.x - size / 2,
            particle.y - size / 2,
            size,
            size
        );
    }

    ctx.globalAlpha = 1;
}

function render() {
    drawBackground();
    drawCorona();
    drawCore();
    projectParticles();
    drawParticles();
}

function generateStar() {
    const input = textInput.value.trim();
    if (!input) return;

    currentText = input;
    currentMode = representationMode.value;
    createParticles();
    startGeneration();
}

function resetStar() {
    currentText = "ALTAIR";
    currentMode = "hybrid";

    textInput.value = "ALTAIR";
    representationMode.value = "hybrid";

    sizeControl.value = "1";
    densityControl.value = "500";
    brightnessControl.value = "1";
    particleSizeControl.value = "1";
    rotationControl.value = "0.25";

    paused = false;
    generating = false;
    generationProgress = 1;
    automaticRotation = 0;

    interaction.mouseX = 0;
    interaction.mouseY = 0;
    interaction.targetMouseX = 0;
    interaction.targetMouseY = 0;
    interaction.rotationX = 0;
    interaction.rotationY = 0;
    interaction.targetRotationX = 0;
    interaction.targetRotationY = 0;
    interaction.zoom = 1;
    interaction.targetZoom = 1;

    createParticles();
    generationStatus.textContent = "READY — ALTAIR";
}

function resizeCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    backgroundCanvas.width = canvas.width;
    backgroundCanvas.height = canvas.height;
    createBackgroundCache();
}

window.addEventListener("resize", resizeCanvas);

generateButton.addEventListener("click", generateStar);
resetButton.addEventListener("click", resetStar);

representationMode.addEventListener("change", () => {
    currentMode = representationMode.value;
    createParticles();
});

textInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") generateStar();
});

densityControl.addEventListener("change", () => {
    createParticles();
    generating = false;
    generationProgress = 1;
    generationStatus.textContent = `READY — ${currentText}`;
});

window.addEventListener("pointermove", (event) => {
    if (interaction.dragging) return;

    interaction.targetMouseX =
        (event.clientX / window.innerWidth) * 2 - 1;

    interaction.targetMouseY =
        (event.clientY / window.innerHeight) * 2 - 1;

    interaction.targetRotationY = interaction.targetMouseX * 0.18;
    interaction.targetRotationX = -interaction.targetMouseY * 0.12;
});

canvas.addEventListener("pointerdown", (event) => {
    interaction.dragging = true;
    interaction.lastX = event.clientX;
    interaction.lastY = event.clientY;
    canvas.classList.add("dragging");
});

window.addEventListener("pointermove", (event) => {
    if (!interaction.dragging) return;

    interaction.targetRotationY +=
        (event.clientX - interaction.lastX) * 0.005;

    interaction.targetRotationX +=
        (event.clientY - interaction.lastY) * 0.005;

    interaction.lastX = event.clientX;
    interaction.lastY = event.clientY;
});

window.addEventListener("pointerup", () => {
    interaction.dragging = false;
    canvas.classList.remove("dragging");
});

canvas.addEventListener("wheel", (event) => {
    event.preventDefault();

    interaction.targetZoom += event.deltaY * -0.001;
    interaction.targetZoom = Math.max(
        0.65,
        Math.min(2.5, interaction.targetZoom)
    );
}, { passive: false });

window.addEventListener("keydown", (event) => {
    if (
        event.code === "Space" &&
        event.target !== textInput
    ) {
        event.preventDefault();
        paused = !paused;
        generationStatus.textContent = paused
            ? "PAUSED"
            : `READY — ${currentText}`;
    }
});

let lastTime = performance.now();

function animate(now) {
    const delta = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;

    updateGeneration(now);
    updateSurface(delta);
    updateInteraction();

    if (!paused) {
        automaticRotation +=
            Number(rotationControl.value) * delta * 0.15;
    }

    render();
    requestAnimationFrame(animate);
}

resizeCanvas();
resetStar();
requestAnimationFrame(animate);
