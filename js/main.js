// ============================================================
// ALTAIR — Canvas Stellar Renderer
// ============================================================

const canvas = document.getElementById("starCanvas");
const ctx = canvas?.getContext("2d", {
    alpha: false,
    desynchronized: true
});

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

if (
    !canvas || !ctx || !textInput || !representationMode ||
    !generateButton || !resetButton || !generationStatus ||
    !sizeControl || !densityControl || !brightnessControl ||
    !particleSizeControl || !rotationControl
) {
    throw new Error("ALTAIR: required interface elements were not found.");
}

const TAU = Math.PI * 2;

const CONFIG = {
    maxDpr: 2,
    minParticles: 150,
    maxParticles: 5000,
    colorBins: 24,
    glyphSize: 24,
    backgroundStars: 190,
    bloomScale: 0.48,
    generationDuration: 2500,
    depthBuckets: 22,
    backgroundTwinkleCount: 28,
    surfaceTextureSize: 720,
    surfaceGranules: 260,
    prominenceCount: 12,
    interactionSmoothing: 0.075,
    maxDeltaTime: 0.05
};

const backgroundCanvas = document.createElement("canvas");
const backgroundCtx = backgroundCanvas.getContext("2d");
const bloomCanvas = document.createElement("canvas");
const bloomCtx = bloomCanvas.getContext("2d");
const surfaceCanvas = document.createElement("canvas");
const surfaceCtx = surfaceCanvas.getContext("2d");

const particles = [];
const depthBuckets = Array.from(
    { length: CONFIG.depthBuckets },
    () => []
);

const glyphCache = new Map();
const glyphPalette = new Map();
const backgroundStars = [];
const prominences = [];
const projectedPosition = { x: 0, y: 0, z: 0 };

let viewWidth = 1;
let viewHeight = 1;
let dpr = 1;
let elapsed = 0;
let lastTime = performance.now();

let currentText = "ALTAIR";
let currentMode = "hybrid";
let currentSeed = 0;
let currentSpectrum = null;
let colorTable = [];

let paused = false;
let generating = false;
let generationProgress = 1;
let generationStart = 0;
let automaticRotation = 0;
let isPageVisible = !document.hidden;

const reducedMotionQuery = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
);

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
            { r: 54, g: 95, b: 255 },
            { r: 105, g: 165, b: 255 },
            { r: 192, g: 225, b: 255 },
            { r: 255, g: 255, b: 255 }
        ]
    },
    {
        name: "WARM",
        colors: [
            { r: 255, g: 69, b: 28 },
            { r: 255, g: 130, b: 48 },
            { r: 255, g: 208, b: 112 },
            { r: 255, g: 255, b: 240 }
        ]
    },
    {
        name: "HOT",
        colors: [
            { r: 92, g: 89, b: 255 },
            { r: 148, g: 154, b: 255 },
            { r: 221, g: 228, b: 255 },
            { r: 255, g: 255, b: 255 }
        ]
    },
    {
        name: "VIOLET",
        colors: [
            { r: 112, g: 48, b: 255 },
            { r: 180, g: 95, b: 255 },
            { r: 230, g: 194, b: 255 },
            { r: 255, g: 255, b: 255 }
        ]
    },
    {
        name: "GOLD",
        colors: [
            { r: 255, g: 105, b: 30 },
            { r: 255, g: 170, b: 56 },
            { r: 255, g: 224, b: 132 },
            { r: 255, g: 255, b: 244 }
        ]
    }
];

function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
}

function lerp(a, b, amount) {
    return a + (b - a) * amount;
}

function smoothstep(edge0, edge1, value) {
    const t = clamp((value - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
}

function easeInOutCubic(value) {
    return value < 0.5
        ? 4 * value * value * value
        : 1 - Math.pow(-2 * value + 2, 3) / 2;
}

function hashText(text) {
    let hash = 2166136261;

    for (let index = 0; index < text.length; index++) {
        hash ^= text.charCodeAt(index);
        hash = Math.imul(hash, 16777619);
    }

    return hash >>> 0;
}

function createRandom(seed) {
    let value = seed >>> 0;

    return function random() {
        value += 0x6D2B79F5;

        let result = value;
        result = Math.imul(result ^ (result >>> 15), result | 1);
        result ^= result + Math.imul(result ^ (result >>> 7), result | 61);

        return ((result ^ (result >>> 14)) >>> 0) / 4294967296;
    };
}

function analyzeText(text) {
    const characters = Array.from(text);
    const frequency = new Map();

    for (const character of characters) {
        frequency.set(character, (frequency.get(character) || 0) + 1);
    }

    return characters.map((character, index) => {
        const code = character.codePointAt(0);

        return {
            character,
            index,
            code,
            binary: code.toString(2).padStart(8, "0"),
            binaryValue: clamp(code / 65535, 0, 1),
            frequency: frequency.get(character)
        };
    });
}

function selectSpectrum(seed) {
    return SPECTRA[seed % SPECTRA.length];
}

function interpolateColor(first, second, amount) {
    return {
        r: Math.round(lerp(first.r, second.r, amount)),
        g: Math.round(lerp(first.g, second.g, amount)),
        b: Math.round(lerp(first.b, second.b, amount))
    };
}

function getSpectrumColor(spectrum, value) {
    const colors = spectrum.colors;
    const scaled = clamp(value, 0, 1) * (colors.length - 1);
    const index = Math.min(Math.floor(scaled), colors.length - 2);

    return interpolateColor(
        colors[index],
        colors[index + 1],
        scaled - index
    );
}

function buildColorTable() {
    return Array.from({ length: CONFIG.colorBins }, (_, index) => {
        const color = getSpectrumColor(
            currentSpectrum,
            index / (CONFIG.colorBins - 1)
        );

        return {
            ...color,
            css: `rgb(${color.r}, ${color.g}, ${color.b})`
        };
    });
}

function glyphKey(character, colorIndex) {
    return `${character}|${colorIndex}`;
}

function getGlyph(character, colorIndex) {
    const key = glyphKey(character, colorIndex);
    const cached = glyphCache.get(key);

    if (cached) {
        return cached;
    }

    const color = colorTable[colorIndex] ||
        colorTable[colorTable.length - 1];

    const padding = 6;
    const glyph = document.createElement("canvas");
    glyph.width = CONFIG.glyphSize + padding * 2;
    glyph.height = CONFIG.glyphSize + padding * 2;

    const glyphCtx = glyph.getContext("2d");
    glyphCtx.textAlign = "center";
    glyphCtx.textBaseline = "middle";
    glyphCtx.font =
        `${CONFIG.glyphSize}px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`;
    glyphCtx.fillStyle = color.css;
    glyphCtx.fillText(
        character,
        glyph.width / 2,
        glyph.height / 2 + 0.5
    );

    glyphCache.set(key, glyph);
    return glyph;
}

function getPaletteGlyph(character, colorIndex) {
    const palette = glyphPalette.get(character);

    return palette?.[colorIndex] || getGlyph(character, colorIndex);
}

function getControlValue(control, fallback) {
    const value = Number(control.value);
    return Number.isFinite(value) ? value : fallback;
}

function getParticleCount() {
    return clamp(
        Math.round(getControlValue(densityControl, 500)),
        CONFIG.minParticles,
        CONFIG.maxParticles
    );
}

function setCanvasTransform(targetCtx) {
    targetCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function resizeCanvas() {
    dpr = Math.min(window.devicePixelRatio || 1, CONFIG.maxDpr);
    viewWidth = Math.max(1, window.innerWidth);
    viewHeight = Math.max(1, window.innerHeight);

    canvas.width = Math.floor(viewWidth * dpr);
    canvas.height = Math.floor(viewHeight * dpr);
    canvas.style.width = `${viewWidth}px`;
    canvas.style.height = `${viewHeight}px`;

    backgroundCanvas.width = canvas.width;
    backgroundCanvas.height = canvas.height;

    bloomCanvas.width = Math.max(
        1,
        Math.floor(viewWidth * CONFIG.bloomScale * dpr)
    );
    bloomCanvas.height = Math.max(
        1,
        Math.floor(viewHeight * CONFIG.bloomScale * dpr)
    );

    createBackgroundCache();
}

function createBackgroundCache() {
    setCanvasTransform(backgroundCtx);
    backgroundCtx.clearRect(0, 0, viewWidth, viewHeight);

    const background = backgroundCtx.createRadialGradient(
        viewWidth * 0.5,
        viewHeight * 0.46,
        0,
        viewWidth * 0.5,
        viewHeight * 0.5,
        Math.max(viewWidth, viewHeight) * 0.82
    );

    background.addColorStop(0, "#080a1c");
    background.addColorStop(0.38, "#040615");
    background.addColorStop(0.76, "#01030a");
    background.addColorStop(1, "#000105");

    backgroundCtx.fillStyle = background;
    backgroundCtx.fillRect(0, 0, viewWidth, viewHeight);

    const random = createRandom(currentSeed ^ 0xA17A17);
    const spectrum = currentSpectrum || SPECTRA[0];

    for (let index = 0; index < 6; index++) {
        const radius = Math.min(viewWidth, viewHeight) *
            (0.14 + random() * 0.2);
        const x = random() * viewWidth;
        const y = random() * viewHeight;
        const color = getSpectrumColor(spectrum, 0.12 + random() * 0.35);
        const haze = backgroundCtx.createRadialGradient(x, y, 0, x, y, radius);

        haze.addColorStop(
            0,
            `rgba(${color.r}, ${color.g}, ${color.b}, ${0.018 + random() * 0.022})`
        );
        haze.addColorStop(1, "rgba(0,0,0,0)");

        backgroundCtx.fillStyle = haze;
        backgroundCtx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    }

    backgroundStars.length = 0;
    backgroundCtx.save();
    backgroundCtx.globalCompositeOperation = "lighter";

    for (let index = 0; index < CONFIG.backgroundStars; index++) {
        const star = {
            x: random() * viewWidth,
            y: random() * viewHeight,
            size: 0.25 + random() * 1.18,
            alpha: 0.08 + random() * 0.52,
            phase: random() * TAU,
            speed: 0.15 + random() * 0.65
        };

        backgroundStars.push(star);
        backgroundCtx.globalAlpha = star.alpha;
        backgroundCtx.fillStyle = "#ffffff";
        backgroundCtx.beginPath();
        backgroundCtx.arc(star.x, star.y, star.size, 0, TAU);
        backgroundCtx.fill();
    }

    backgroundCtx.restore();
}

function createSurfaceCache() {
    const size = CONFIG.surfaceTextureSize;
    const center = size * 0.5;
    const radius = center - 3;
    const random = createRandom(currentSeed ^ 0x5F3759DF);
    const deepColor = getSpectrumColor(currentSpectrum, 0.18);
    const midColor = getSpectrumColor(currentSpectrum, 0.56);
    const hotColor = getSpectrumColor(currentSpectrum, 0.91);

    surfaceCanvas.width = size;
    surfaceCanvas.height = size;
    surfaceCtx.clearRect(0, 0, size, size);

    surfaceCtx.save();
    surfaceCtx.beginPath();
    surfaceCtx.arc(center, center, radius, 0, TAU);
    surfaceCtx.clip();

    const photosphere = surfaceCtx.createRadialGradient(
        center - radius * 0.23,
        center - radius * 0.27,
        radius * 0.03,
        center,
        center,
        radius
    );

    photosphere.addColorStop(0, "rgba(255,255,255,0.96)");
    photosphere.addColorStop(
        0.16,
        `rgba(${hotColor.r},${hotColor.g},${hotColor.b},0.93)`
    );
    photosphere.addColorStop(
        0.57,
        `rgba(${midColor.r},${midColor.g},${midColor.b},0.84)`
    );
    photosphere.addColorStop(
        0.9,
        `rgba(${deepColor.r},${deepColor.g},${deepColor.b},0.54)`
    );
    photosphere.addColorStop(1, "rgba(0,0,0,0)");

    surfaceCtx.fillStyle = photosphere;
    surfaceCtx.fillRect(0, 0, size, size);
    surfaceCtx.globalCompositeOperation = "screen";

    for (let index = 0; index < CONFIG.surfaceGranules; index++) {
        const angle = random() * TAU;
        const distance = Math.sqrt(random()) * radius * 0.94;
        const x = center + Math.cos(angle) * distance;
        const y = center + Math.sin(angle) * distance;
        const granuleSize = radius * (0.018 + random() * 0.07);
        const color = random() > 0.68 ? hotColor : midColor;
        const opacity = 0.018 + random() * 0.065;

        const granule = surfaceCtx.createRadialGradient(
            x - granuleSize * 0.22,
            y - granuleSize * 0.22,
            0,
            x,
            y,
            granuleSize
        );

        granule.addColorStop(
            0,
            `rgba(${color.r},${color.g},${color.b},${opacity})`
        );
        granule.addColorStop(0.55, `rgba(255,255,255,${opacity * 0.35})`);
        granule.addColorStop(1, "rgba(0,0,0,0)");

        surfaceCtx.fillStyle = granule;
        surfaceCtx.beginPath();
        surfaceCtx.ellipse(
            x,
            y,
            granuleSize,
            granuleSize * (0.45 + random() * 0.35),
            angle,
            0,
            TAU
        );
        surfaceCtx.fill();
    }

    surfaceCtx.globalCompositeOperation = "multiply";

    for (let index = 0; index < 38; index++) {
        const angle = random() * TAU;
        const distance = Math.sqrt(random()) * radius * 0.82;
        const x = center + Math.cos(angle) * distance;
        const y = center + Math.sin(angle) * distance;
        const spotRadius = radius * (0.018 + random() * 0.052);

        const spot = surfaceCtx.createRadialGradient(x, y, 0, x, y, spotRadius);
        spot.addColorStop(0, `rgba(24, 7, 4,${0.08 + random() * 0.12})`);
        spot.addColorStop(1, "rgba(0,0,0,0)");
        surfaceCtx.fillStyle = spot;
        surfaceCtx.beginPath();
        surfaceCtx.arc(x, y, spotRadius, 0, TAU);
        surfaceCtx.fill();
    }

    surfaceCtx.restore();

    prominences.length = 0;

    for (let index = 0; index < CONFIG.prominenceCount; index++) {
        prominences.push({
            angle: random() * TAU,
            width: 0.025 + random() * 0.08,
            height: 0.05 + random() * 0.18,
            phase: random() * TAU,
            speed: 0.2 + random() * 0.45,
            alpha: 0.15 + random() * 0.34
        });
    }
}

function createParticles() {
    const analyzed = analyzeText(currentText);

    if (!analyzed.length) {
        return;
    }

    currentSeed = hashText(currentText);
    currentSpectrum = selectSpectrum(currentSeed);
    colorTable = buildColorTable();
    glyphCache.clear();
    glyphPalette.clear();
    particles.length = 0;

    const random = createRandom(currentSeed);
    const count = getParticleCount();

    for (let index = 0; index < count; index++) {
        const theta = random() * TAU;
        const phi = Math.acos(2 * random() - 1);
        // A star is a luminous surface with depth, not a uniformly filled orb.
        // Most glyphs therefore live in a thin photospheric shell, while the
        // remaining particles preserve a visible, glowing interior.
        const isSurfaceParticle = random() < 0.78;
        const radial = isSurfaceParticle
            ? Math.pow(random(), 0.55)
            : Math.cbrt(random());
        const distance = isSurfaceParticle
            ? 0.76 + radial * 0.24
            : 0.13 + radial * 0.67;
        const sinPhi = Math.sin(phi);

        const targetX = distance * sinPhi * Math.cos(theta);
        const targetY = distance * Math.cos(phi);
        const targetZ = distance * sinPhi * Math.sin(theta);

        const scatterAngle = random() * TAU;
        const scatterDistance = 1.35 + random() * 2.15;
        const data = analyzed[Math.floor(random() * analyzed.length)];

        particles.push({
            char: data.character,
            binary: data.binary,
            binaryValue: data.binaryValue,

            targetX,
            targetY,
            targetZ,

            startX: Math.cos(scatterAngle) * scatterDistance,
            startY: (random() - 0.5) * 2.8,
            startZ: Math.sin(scatterAngle) * scatterDistance,

            phaseA: random() * TAU,
            phaseB: random() * TAU,
            phaseC: random() * TAU,
            motionSpeed: 0.3 + random() * 0.65,
            turbulence: 0.008 + random() * 0.032,
            brightnessPhase: random() * TAU,
            binaryMix: random(),

            x: 0,
            y: 0,
            depth: 0,
            colorIndex: 0,
            renderSize: 1,
            renderOpacity: 0,
            glyph: null
        });
    }

    const characters = new Set(analyzed.map(item => item.character));
    characters.add("0");
    characters.add("1");

    for (const character of characters) {
        const palette = [];

        for (let index = 0; index < CONFIG.colorBins; index++) {
            palette.push(getGlyph(character, index));
        }

        glyphPalette.set(character, palette);
    }

    createBackgroundCache();
    createSurfaceCache();
}

function startGeneration() {
    generationProgress = 0;
    generationStart = performance.now();
    generating = true;
    generateButton.classList.add("is-generating");
    generateButton.disabled = true;
    generationStatus.textContent = "ANALYZING INPUT";
}

function updateGeneration(now) {
    if (!generating) {
        return;
    }

    generationProgress = clamp(
        (now - generationStart) / CONFIG.generationDuration,
        0,
        1
    );

    if (generationProgress < 0.12) {
        generationStatus.textContent = "ANALYZING INPUT";
    } else if (generationProgress < 0.33) {
        generationStatus.textContent = "GENERATING PARTICLES";
    } else if (generationProgress < 0.73) {
        generationStatus.textContent = "CONSTRUCTING STELLAR FIELD";
    } else if (generationProgress < 0.93) {
        generationStatus.textContent = "IGNITING SPECTRUM";
    } else {
        generationStatus.textContent = "STABILIZING STAR";
    }

    if (generationProgress >= 1) {
        generating = false;
        generateButton.classList.remove("is-generating");
        generateButton.disabled = false;
        generationStatus.textContent = `READY — ${currentText}`;
    }
}

function updateInteraction() {
    const smoothing = CONFIG.interactionSmoothing;

    interaction.mouseX +=
        (interaction.targetMouseX - interaction.mouseX) * smoothing;
    interaction.mouseY +=
        (interaction.targetMouseY - interaction.mouseY) * smoothing;
    interaction.rotationX +=
        (interaction.targetRotationX - interaction.rotationX) * smoothing;
    interaction.rotationY +=
        (interaction.targetRotationY - interaction.rotationY) * smoothing;
    interaction.zoom +=
        (interaction.targetZoom - interaction.zoom) * smoothing;

    interaction.rotationX = clamp(interaction.rotationX, -1.15, 1.15);
}

function getParticlePosition(particle) {
    const assembling = easeInOutCubic(generationProgress);

    let x = lerp(particle.startX, particle.targetX, assembling);
    let y = lerp(particle.startY, particle.targetY, assembling);
    let z = lerp(particle.startZ, particle.targetZ, assembling);

    if (!generating && !paused) {
        const motion = elapsed * particle.motionSpeed;
        const turbulence = particle.turbulence *
            (currentMode === "hybrid"
                ? 0.72 + particle.binaryValue * 0.82
                : 1);

        const waveX =
            Math.sin(motion + particle.phaseA) * 0.72 +
            Math.sin(motion * 2.17 + particle.phaseB) * 0.28;

        const waveY =
            Math.cos(motion * 0.84 + particle.phaseB) * 0.68 +
            Math.sin(motion * 1.63 - particle.phaseC) * 0.25;

        const waveZ =
            Math.sin(motion * 0.61 + particle.phaseC) * 0.68 +
            Math.cos(motion * 1.91 + particle.phaseA) * 0.24;

        x += waveX * turbulence;
        y += waveY * turbulence;
        z += waveZ * turbulence;
    }

    projectedPosition.x = x;
    projectedPosition.y = y;
    projectedPosition.z = z;

    return projectedPosition;
}

function projectParticles() {
    for (const bucket of depthBuckets) {
        bucket.length = 0;
    }

    const baseRadius = Math.min(viewWidth, viewHeight) * 0.285;
    const centerX = viewWidth * 0.5 + interaction.mouseX * 11;
    const centerY = viewHeight * 0.5 + interaction.mouseY * 8;

    const visualSize = getControlValue(sizeControl, 1);
    const brightness = getControlValue(brightnessControl, 1);
    const particleScale = getControlValue(particleSizeControl, 1);

    const rotationY = interaction.rotationY + automaticRotation;
    const cosY = Math.cos(rotationY);
    const sinY = Math.sin(rotationY);
    const cosX = Math.cos(interaction.rotationX);
    const sinX = Math.sin(interaction.rotationX);

    for (const particle of particles) {
        const position = getParticlePosition(particle);

        const rotatedX = position.x * cosY - position.z * sinY;
        const rotatedZ = position.x * sinY + position.z * cosY;

        const rotatedY = position.y * cosX - rotatedZ * sinX;
        const finalZ = position.y * sinX + rotatedZ * cosX;

        const depth = clamp((finalZ + 1) * 0.5, 0, 1);
        const distanceFromCenter = Math.max(
            0.001,
            Math.sqrt(
                rotatedX * rotatedX +
                rotatedY * rotatedY +
                finalZ * finalZ
            )
        );
        const limbPosition = clamp(
            Math.sqrt(rotatedX * rotatedX + rotatedY * rotatedY) /
            distanceFromCenter,
            0,
            1
        );
        const limbDarkening = 1 -
            smoothstep(0.58, 1, limbPosition) * 0.58;
        const perspective = (0.62 + depth * 0.58) *
            interaction.zoom *
            visualSize;

        particle.depth = depth;
        particle.x = centerX + rotatedX * baseRadius * perspective;
        particle.y = centerY + rotatedY * baseRadius * perspective;

        const shimmer = 0.88 +
            (Math.sin(elapsed * 0.82 + particle.brightnessPhase) + 1) * 0.06;

        particle.renderSize = Math.max(
            2,
            CONFIG.glyphSize *
            particleScale *
            perspective *
            (0.79 + depth * 0.29)
        );

        particle.renderOpacity = clamp(
            (0.13 + depth * 0.83) *
            limbDarkening *
            brightness *
            shimmer *
            (generating ? 0.15 + generationProgress * 0.85 : 1),
            0,
            1
        );

        const colorValue = clamp(
            depth * 0.72 +
            (1 - limbPosition) * 0.14 +
            (currentMode === "hybrid" ? particle.binaryValue * 0.14 : 0),
            0,
            1
        );

        const colorIndex = Math.floor(
            colorValue * (CONFIG.colorBins - 1)
        );

        particle.colorIndex = colorIndex;
        const bitIndex = Math.min(
            7,
            Math.floor(depth * 7.999)
        );

        const useBinary =
            currentMode === "binary" ||
            (currentMode === "hybrid" &&
                particle.binaryMix < 0.18 + particle.binaryValue * 0.24);

        particle.glyph = getPaletteGlyph(
            useBinary ? particle.binary[bitIndex] : particle.char,
            colorIndex
        );

        depthBuckets[
            Math.min(
                CONFIG.depthBuckets - 1,
                Math.floor(depth * CONFIG.depthBuckets)
            )
        ].push(particle);
    }
}

function drawBackground() {
    setCanvasTransform(ctx);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    ctx.drawImage(backgroundCanvas, 0, 0, viewWidth, viewHeight);

    ctx.globalCompositeOperation = "lighter";

    for (let index = 0; index < CONFIG.backgroundTwinkleCount; index++) {
        const star = backgroundStars[index];

        if (!star) {
            break;
        }

        const alpha = star.alpha *
            (0.55 + (Math.sin(elapsed * star.speed + star.phase) + 1) * 0.23);

        ctx.globalAlpha = alpha;
        ctx.fillStyle = "#dbe7ff";
        ctx.fillRect(star.x, star.y, star.size, star.size);
    }

    ctx.globalAlpha = 1;
}

function drawPhotosphere(centerX, centerY, radius, brightness) {
    const deepColor = getSpectrumColor(currentSpectrum, 0.2);
    const midColor = getSpectrumColor(currentSpectrum, 0.58);
    const hotColor = getSpectrumColor(currentSpectrum, 0.96);
    const pulse = 1 + Math.sin(elapsed * 0.56) * 0.012;
    const renderedRadius = radius * pulse;

    ctx.save();
    ctx.beginPath();
    ctx.arc(centerX, centerY, renderedRadius, 0, TAU);
    ctx.clip();

    const base = ctx.createRadialGradient(
        centerX - renderedRadius * 0.2,
        centerY - renderedRadius * 0.24,
        renderedRadius * 0.02,
        centerX,
        centerY,
        renderedRadius
    );

    base.addColorStop(0, `rgba(255,255,255,${0.28 * brightness})`);
    base.addColorStop(
        0.22,
        `rgba(${hotColor.r},${hotColor.g},${hotColor.b},${0.2 * brightness})`
    );
    base.addColorStop(
        0.64,
        `rgba(${midColor.r},${midColor.g},${midColor.b},${0.13 * brightness})`
    );
    base.addColorStop(
        1,
        `rgba(${deepColor.r},${deepColor.g},${deepColor.b},${0.035 * brightness})`
    );

    ctx.globalCompositeOperation = "lighter";
    ctx.fillStyle = base;
    ctx.fillRect(
        centerX - renderedRadius,
        centerY - renderedRadius,
        renderedRadius * 2,
        renderedRadius * 2
    );

    // The cached granular texture gives the particle field a physical surface
    // to sit on. Its barely perceptible drift suggests differential rotation.
    const driftX = Math.sin(elapsed * 0.045) * renderedRadius * 0.025;
    const driftY = Math.cos(elapsed * 0.038) * renderedRadius * 0.012;

    ctx.globalAlpha = 0.62 * brightness;
    ctx.drawImage(
        surfaceCanvas,
        centerX - renderedRadius + driftX,
        centerY - renderedRadius + driftY,
        renderedRadius * 2,
        renderedRadius * 2
    );

    ctx.restore();

    // A dark outer ring supplies the limb darkening that makes the form read
    // as a sphere rather than a flat, glowing circular graphic.
    const limb = ctx.createRadialGradient(
        centerX,
        centerY,
        renderedRadius * 0.56,
        centerX,
        centerY,
        renderedRadius * 1.04
    );

    limb.addColorStop(0, "rgba(0,0,0,0)");
    limb.addColorStop(0.67, "rgba(0,0,0,0.015)");
    limb.addColorStop(0.93, "rgba(0,0,0,0.24)");
    limb.addColorStop(1, "rgba(0,0,0,0)");

    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = limb;
    ctx.beginPath();
    ctx.arc(centerX, centerY, renderedRadius * 1.04, 0, TAU);
    ctx.fill();
}

function drawProminences(centerX, centerY, radius, color, brightness) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.lineCap = "round";

    for (const prominence of prominences) {
        const angle = prominence.angle + automaticRotation * 0.55;
        const normalX = Math.cos(angle);
        const normalY = Math.sin(angle);
        const tangentX = -normalY;
        const tangentY = normalX;
        const animation = 0.84 +
            (Math.sin(elapsed * prominence.speed + prominence.phase) + 1) * 0.1;
        const height = radius * prominence.height * animation;
        const width = radius * prominence.width;
        const startX = centerX + normalX * radius * 0.93;
        const startY = centerY + normalY * radius * 0.93;
        const endX = centerX + normalX * (radius + height);
        const endY = centerY + normalY * (radius + height);
        const curveX = centerX + normalX * (radius + height * 0.72) + tangentX * width;
        const curveY = centerY + normalY * (radius + height * 0.72) + tangentY * width;

        ctx.globalAlpha = prominence.alpha * brightness;
        ctx.strokeStyle = `rgb(${color.r},${color.g},${color.b})`;
        ctx.lineWidth = Math.max(0.7, radius * 0.006);
        ctx.beginPath();
        ctx.moveTo(startX, startY);
        ctx.quadraticCurveTo(curveX, curveY, endX, endY);
        ctx.stroke();
    }

    ctx.restore();
}

function drawBloom(centerX, centerY, radius, color, brightness) {
    const scale = CONFIG.bloomScale;
    const bloomDpr = dpr * scale;

    bloomCtx.setTransform(bloomDpr, 0, 0, bloomDpr, 0, 0);
    bloomCtx.clearRect(0, 0, viewWidth, viewHeight);
    bloomCtx.globalCompositeOperation = "lighter";

    const pulse = 1 + Math.sin(elapsed * 0.55) * 0.015;
    const glowRadius = radius * 1.72 * pulse;
    const glow = bloomCtx.createRadialGradient(
        centerX,
        centerY,
        radius * 0.22,
        centerX,
        centerY,
        glowRadius
    );

    glow.addColorStop(
        0,
        `rgba(${color.r},${color.g},${color.b},${0.15 * brightness})`
    );
    glow.addColorStop(
        0.38,
        `rgba(${color.r},${color.g},${color.b},${0.06 * brightness})`
    );
    glow.addColorStop(
        0.72,
        `rgba(${color.r},${color.g},${color.b},${0.018 * brightness})`
    );
    glow.addColorStop(1, "rgba(0,0,0,0)");

    bloomCtx.fillStyle = glow;
    bloomCtx.beginPath();
    bloomCtx.arc(centerX, centerY, glowRadius, 0, TAU);
    bloomCtx.fill();

    bloomCtx.globalAlpha = 1;
    ctx.globalCompositeOperation = "screen";
    ctx.globalAlpha = 0.88;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(bloomCanvas, 0, 0, viewWidth, viewHeight);
    ctx.globalAlpha = 1;
}

function drawStarLighting() {
    const radius = Math.min(viewWidth, viewHeight) *
        0.285 *
        getControlValue(sizeControl, 1) *
        interaction.zoom;

    const centerX = viewWidth * 0.5 + interaction.mouseX * 11;
    const centerY = viewHeight * 0.5 + interaction.mouseY * 8;
    const brightness = getControlValue(brightnessControl, 1);
    const midColor = getSpectrumColor(currentSpectrum, 0.62);
    const hotColor = getSpectrumColor(currentSpectrum, 0.97);

    drawBloom(centerX, centerY, radius, midColor, brightness);

    ctx.globalCompositeOperation = "lighter";

    const corona = ctx.createRadialGradient(
        centerX,
        centerY,
        radius * 0.72,
        centerX,
        centerY,
        radius * 1.37
    );

    corona.addColorStop(
        0,
        `rgba(${midColor.r},${midColor.g},${midColor.b},${0.055 * brightness})`
    );
    corona.addColorStop(
        0.5,
        `rgba(${midColor.r},${midColor.g},${midColor.b},${0.022 * brightness})`
    );
    corona.addColorStop(1, "rgba(0,0,0,0)");

    ctx.fillStyle = corona;
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius * 1.37, 0, TAU);
    ctx.fill();

    drawPhotosphere(centerX, centerY, radius, brightness);
    ctx.globalCompositeOperation = "lighter";

    const core = ctx.createRadialGradient(
        centerX - radius * 0.12,
        centerY - radius * 0.14,
        0,
        centerX,
        centerY,
        radius * 0.52
    );

    core.addColorStop(0, `rgba(255,255,255,${0.15 * brightness})`);
    core.addColorStop(
        0.32,
        `rgba(${hotColor.r},${hotColor.g},${hotColor.b},${0.075 * brightness})`
    );
    core.addColorStop(1, "rgba(0,0,0,0)");

    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius * 0.54, 0, TAU);
    ctx.fill();

    ctx.globalCompositeOperation = "source-over";
    drawProminences(centerX, centerY, radius, midColor, brightness);
}

function drawParticles() {
    ctx.globalCompositeOperation = "source-over";

    for (const bucket of depthBuckets) {
        for (const particle of bucket) {
            if (!particle.glyph || particle.renderOpacity <= 0.01) {
                continue;
            }

            const size = particle.renderSize;

            ctx.globalAlpha = particle.renderOpacity;
            ctx.drawImage(
                particle.glyph,
                particle.x - size * 0.5,
                particle.y - size * 0.5,
                size,
                size
            );
        }
    }

    ctx.globalAlpha = 1;
}

function render() {
    drawBackground();
    projectParticles();
    drawStarLighting();
    drawParticles();
}

function generateStar() {
    const input = textInput.value.trim();

    if (!input) {
        generationStatus.textContent = "ENTER TEXT TO GENERATE";
        return;
    }

    currentText = input;
    currentMode = representationMode.value;
    createParticles();
    startGeneration();
}

function resetStar() {
    currentText = "ALTAIR";
    currentMode = "hybrid";

    textInput.value = currentText;
    representationMode.value = currentMode;
    sizeControl.value = "1";
    densityControl.value = "500";
    brightnessControl.value = "1";
    particleSizeControl.value = "1";
    rotationControl.value = "0.25";

    paused = false;
    generating = false;
    generationProgress = 1;
    automaticRotation = 0;
    elapsed = 0;

    Object.assign(interaction, {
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
        dragging: false
    });

    createParticles();
    generateButton.classList.remove("is-generating");
    generateButton.disabled = false;
    syncControlUI();
    generationStatus.textContent = "READY — ALTAIR";
}

function refreshStar() {
    currentMode = representationMode.value;
    createParticles();
    generating = false;
    generationProgress = 1;
    generationStatus.textContent = `READY — ${currentText}`;
}

function getReadout(control) {
    const value = Number(control.value);

    if (control === densityControl) {
        return Math.round(value).toLocaleString();
    }

    if (control === rotationControl) {
        return `${Math.round(value * 100)}%`;
    }

    return `${value.toFixed(2)}×`;
}

function syncControlUI() {
    const controls = [
        sizeControl,
        densityControl,
        brightnessControl,
        particleSizeControl,
        rotationControl
    ];

    for (const control of controls) {
        const min = Number(control.min);
        const max = Number(control.max);
        const value = Number(control.value);
        const fill = ((value - min) / (max - min)) * 100;
        const readout = document.querySelector(
            `[data-readout="${control.id}"]`
        );

        control.style.setProperty("--fill", `${clamp(fill, 0, 100)}%`);

        if (readout) {
            readout.textContent = getReadout(control);
        }
    }
}

window.addEventListener("resize", resizeCanvas);

generateButton.addEventListener("click", generateStar);
resetButton.addEventListener("click", resetStar);

representationMode.addEventListener("change", refreshStar);

densityControl.addEventListener("change", refreshStar);

for (const control of [
    sizeControl,
    densityControl,
    brightnessControl,
    particleSizeControl,
    rotationControl
]) {
    control.addEventListener("input", syncControlUI);
}

textInput.addEventListener("keydown", event => {
    if (event.key === "Enter") {
        generateStar();
    }
});

window.addEventListener("pointermove", event => {
    if (interaction.dragging) {
        interaction.targetRotationY +=
            (event.clientX - interaction.lastX) * 0.005;
        interaction.targetRotationX +=
            (event.clientY - interaction.lastY) * 0.005;

        interaction.lastX = event.clientX;
        interaction.lastY = event.clientY;
        return;
    }

    interaction.targetMouseX =
        (event.clientX / Math.max(1, viewWidth)) * 2 - 1;

    interaction.targetMouseY =
        (event.clientY / Math.max(1, viewHeight)) * 2 - 1;

    interaction.targetRotationY = interaction.targetMouseX * 0.18;
    interaction.targetRotationX = -interaction.targetMouseY * 0.12;
});

canvas.addEventListener("pointerdown", event => {
    interaction.dragging = true;
    interaction.lastX = event.clientX;
    interaction.lastY = event.clientY;

    canvas.setPointerCapture?.(event.pointerId);
    canvas.classList.add("dragging");
});

canvas.addEventListener("pointerup", event => {
    interaction.dragging = false;
    canvas.releasePointerCapture?.(event.pointerId);
    canvas.classList.remove("dragging");
});

canvas.addEventListener("pointercancel", () => {
    interaction.dragging = false;
    canvas.classList.remove("dragging");
});

canvas.addEventListener("wheel", event => {
    event.preventDefault();

    interaction.targetZoom = clamp(
        interaction.targetZoom - event.deltaY * 0.001,
        0.65,
        2.5
    );
}, { passive: false });

window.addEventListener("keydown", event => {
    if (event.code !== "Space" || event.target === textInput) {
        return;
    }

    event.preventDefault();
    paused = !paused;

    generationStatus.textContent = paused
        ? "PAUSED"
        : `READY — ${currentText}`;
});

document.addEventListener("visibilitychange", () => {
    isPageVisible = !document.hidden;
    lastTime = performance.now();
});

reducedMotionQuery.addEventListener?.("change", () => {
    lastTime = performance.now();
});

function animate(now) {
    requestAnimationFrame(animate);

    if (!isPageVisible) {
        lastTime = now;
        return;
    }

    const deltaTime = Math.min(
        (now - lastTime) / 1000,
        CONFIG.maxDeltaTime
    );

    lastTime = now;

    if (!paused) {
        elapsed += deltaTime;
        if (!reducedMotionQuery.matches) {
            automaticRotation +=
                getControlValue(rotationControl, 0.25) *
                deltaTime *
                0.15;
        }
    }

    updateGeneration(now);
    updateInteraction();
    render();

}

resizeCanvas();
resetStar();
requestAnimationFrame(animate);
