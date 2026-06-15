// FLO Brand-Styled Haber-Bosch Process Chemical Equilibrium Simulator
// Reaction: N2 (g) + 3H2 (g) <=> 2NH3 (g)

const canvas = document.getElementById('reactor-canvas');
const ctx = canvas.getContext('2d');
const reactorWrapper = document.getElementById('reactor-wrapper');

// DOM Elements
const timerVal = document.getElementById('timer-val');
const yieldVal = document.getElementById('yield-val');
const yieldPercent = document.getElementById('yield-percent');
const yieldBar = document.getElementById('yield-bar');
const reactantsPercent = document.getElementById('reactants-percent');
const reactantsBar = document.getElementById('reactants-bar');
const qValue = document.getElementById('q-value');
const kValue = document.getElementById('k-value');
const qkStatusText = document.getElementById('qk-status-text');
const balanceBeam = document.getElementById('balance-beam');
const currentPressureText = document.getElementById('current-pressure-text');
const currentTempText = document.getElementById('current-temp-text');
const pressureSlider = document.getElementById('pressure-slider');
const tempSlider = document.getElementById('temp-slider');
const injectBtn = document.getElementById('inject-btn');
const startBtn = document.getElementById('start-btn');
const modalOverlay = document.getElementById('modal-overlay');
const modalTitle = document.getElementById('modal-title');
const modalDesc = document.getElementById('modal-desc');
const modalStatYield = document.getElementById('modal-stat-yield');
const modalStatTime = document.getElementById('modal-stat-time');
const modalCloseBtn = document.getElementById('modal-close-btn');

// Large Indicator DOMs
const largePressureVal = document.getElementById('large-pressure-val');
const largeNH3Val = document.getElementById('large-nh3-val');
const largeTempVal = document.getElementById('large-temp-val');

// Canvas scaling
function scaleCanvas() {
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * devicePixelRatio;
    canvas.height = rect.height * devicePixelRatio;
    ctx.scale(devicePixelRatio, devicePixelRatio);
}

// Colors
const colors = {
    'N2': '#3f3fff',     // Brand Blue
    'H2': '#989898',     // Tertiary Grey
    'NH3': '#525cfd'     // Indigo Variant (Ammonia)
};

let particles = [];
const particleRadius = { 'N2': 6, 'H2': 4, 'NH3': 8 };

// Game State
let isPlaying = false;
let gameTimer = 60;
let timerInterval = null;
let equilibriumConstantK = 0.50;
let reactionQuotientQ = 0.00;
let reactantsLeft = 100.0; 
let totalN2 = 25;
let totalH2 = 75;
let totalNH3 = 0;
let targetNH3Count = 38; // 85% 수득률에 필요한 최소 NH3 분자 생성 목표치

// Controlled Variables (Shared/Integrated)
let currentPressure = 100; // atm
let currentTemp = 450; // °C

function initParticles() {
    particles = [];
    for (let i = 0; i < totalN2; i++) spawnParticle('N2');
    for (let i = 0; i < totalH2; i++) spawnParticle('H2');
}

function spawnParticle(type) {
    const rect = canvas.getBoundingClientRect();
    const w = rect.width;
    const h = rect.height;
    
    const tempFactor = Math.sqrt((currentTemp + 273) / 723); 
    const speed = 3.2 * tempFactor;
    
    particles.push({
        x: Math.random() * (w - 20) + 10,
        y: Math.random() * (h - 20) + 10,
        vx: (Math.random() - 0.5) * speed,
        vy: (Math.random() - 0.5) * speed,
        type: type,
        radius: particleRadius[type],
        color: colors[type]
    });
}

function updateSimulation() {
    if (!isPlaying) return;

    const rect = canvas.getBoundingClientRect();
    const w = rect.width;
    const h = rect.height;

    ctx.clearRect(0, 0, w, h);

    // Update Particles
    particles.forEach(p => {
        p.x += p.vx;
        p.y += p.vy;

        if (p.x - p.radius < 0 || p.x + p.radius > w) p.vx *= -1;
        if (p.y - p.radius < 0 || p.y + p.radius > h) p.vy *= -1;

        p.x = Math.max(p.radius, Math.min(w - p.radius, p.x));
        p.y = Math.max(p.radius, Math.min(h - p.radius, p.y));

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.fill();
    });

    handleReactions();
    updateChemicalMath();

    requestAnimationFrame(updateSimulation);
}

function handleReactions() {
    const pressureFactor = (currentPressure / 100);
    const kelvin = currentTemp + 273;
    
    const activationEnergyFactor = Math.exp(-2300 / kelvin) * 10; 
    const reactionChance = 0.015 * pressureFactor * activationEnergyFactor;

    for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
            const p1 = particles[i];
            const p2 = particles[j];

            const dx = p1.x - p2.x;
            const dy = p1.y - p2.y;
            const dist = Math.hypot(dx, dy);

            if (dist < p1.radius + p2.radius) {
                const angle = Math.atan2(dy, dx);
                const speed1 = Math.hypot(p1.vx, p1.vy);
                const speed2 = Math.hypot(p2.vx, p2.vy);
                p1.vx = Math.cos(angle) * speed2;
                p1.vy = Math.sin(angle) * speed2;
                p2.vx = Math.cos(angle + Math.PI) * speed1;
                p2.vy = Math.sin(angle + Math.PI) * speed1;

                if (reactionQuotientQ < equilibriumConstantK) {
                    if ((p1.type === 'N2' && p2.type === 'H2') || (p1.type === 'H2' && p2.type === 'N2')) {
                        if (Math.random() < reactionChance) {
                            triggerForwardReaction(i, j);
                            return;
                        }
                    }
                }
            }
        }
    }

    const reverseChance = 0.0035 * (reactionQuotientQ / equilibriumConstantK) * activationEnergyFactor / (pressureFactor * 0.8);
    if (reactionQuotientQ > equilibriumConstantK) {
        particles.forEach((p, index) => {
            if (p.type === 'NH3' && Math.random() < reverseChance) {
                triggerReverseReaction(index);
            }
        });
    }
}

function triggerForwardReaction(idx1, idx2) {
    const type1 = particles[idx1].type;
    const type2 = particles[idx2].type;

    particles.splice(Math.max(idx1, idx2), 1);
    particles.splice(Math.min(idx1, idx2), 1);

    if (type1 === 'N2' || type2 === 'N2') {
        totalN2 = Math.max(0, totalN2 - 1);
        totalH2 = Math.max(0, totalH2 - 3);
    }

    spawnParticle('NH3');
    spawnParticle('NH3');
    totalNH3 += 2;
}

function triggerReverseReaction(nh3Index) {
    particles.splice(nh3Index, 1);
    totalNH3 = Math.max(0, totalNH3 - 1);
    
    if (Math.random() < 0.25) {
        spawnParticle('N2');
        totalN2++;
    } else {
        spawnParticle('H2');
        totalH2++;
    }
}

function updateChemicalMath() {
    const n2Count = particles.filter(p => p.type === 'N2').length;
    const h2Count = particles.filter(p => p.type === 'H2').length;
    const nh3Count = particles.filter(p => p.type === 'NH3').length;

    totalNH3 = nh3Count; // Sync current count

    const n2Term = n2Count || 1;
    const volumeFactor = 100 / currentPressure; 
    const h2Term = Math.pow(h2Count || 1, 1.5);
    
    reactionQuotientQ = (Math.pow(nh3Count, 2) / (n2Term * h2Term)) * 10 * Math.pow(volumeFactor, 2);

    equilibriumConstantK = 0.95 - ((currentTemp - 200) / 400) * 0.85;
    equilibriumConstantK = Math.max(0.08, Math.min(0.95, equilibriumConstantK));

    qValue.textContent = reactionQuotientQ.toFixed(2);
    kValue.textContent = equilibriumConstantK.toFixed(2);

    let balanceAngle = 0;
    const diff = reactionQuotientQ - equilibriumConstantK;
    
    if (diff > 0) {
        balanceAngle = Math.min(15, diff * 8);
        qkStatusText.textContent = "Q > K : 역반응 우세 (온도가 높거나 생성물이 많아 암모니아가 분해됩니다)";
        qkStatusText.style.color = 'var(--error-pink)';
    } else if (diff < -0.05) {
        balanceAngle = Math.max(-15, diff * 15);
        qkStatusText.textContent = "Q < K : 정반응 우세 (최적 반응 조건 하에 암모니아가 합성됩니다)";
        qkStatusText.style.color = 'var(--brand-blue)';
    } else {
        balanceAngle = 0;
        qkStatusText.textContent = "Q ≈ K : 화학 평형 상태 (동적 평형에 도달했습니다)";
        qkStatusText.style.color = 'var(--indigo-variant)';
    }

    balanceBeam.style.transform = `rotate(${balanceAngle}deg)`;

    // Calculate Yield based on absolute NH3 count relative to target count
    const currentYield = Math.min(100, Math.round((totalNH3 / targetNH3Count) * 100));
    yieldVal.textContent = `${currentYield}%`;
    yieldPercent.textContent = `${currentYield}%`;
    yieldBar.style.width = `${currentYield}%`;

    reactantsPercent.textContent = `${Math.round(reactantsLeft)}%`;
    reactantsBar.style.width = `${reactantsLeft}%`;
    
    // Synced indicators
    largeNH3Val.textContent = `${totalNH3} Molecule${totalNH3 > 1 ? 's' : ''}`;
    largeConcentrationVal.textContent = `${Math.round(reactantsLeft)}%`;

    if (currentYield >= 85) {
        endGame(true);
    }
}

// Reactant concentration injection handler
function injectReactants() {
    if (!isPlaying || reactantsLeft < 15) return;

    reactantsLeft = Math.max(0, reactantsLeft - 15);
    largeConcentrationVal.textContent = `${Math.round(reactantsLeft)}%`;
    
    for (let i = 0; i < 4; i++) {
        spawnParticle('N2');
        totalN2++;
    }
    for (let i = 0; i < 12; i++) {
        spawnParticle('H2');
        totalH2++;
    }
    
    reactorWrapper.style.backgroundColor = 'rgba(63, 63, 255, 0.1)';
    setTimeout(() => {
        if(isPlaying) reactorWrapper.style.backgroundColor = '#fafafa';
    }, 200);
}

function handlePressureChange(e) {
    currentPressure = parseInt(e.target.value);
    currentPressureText.textContent = `P = ${currentPressure} atm`;
    largePressureVal.textContent = `${currentPressure} atm`; 
    
    const heightFactor = 100 - ((currentPressure - 50) / 250) * 40;
    reactorWrapper.style.height = `${heightFactor}%`;
    
    scaleCanvas();
}

function handleTempChange(e) {
    currentTemp = parseInt(e.target.value);
    currentTempText.textContent = `T = ${currentTemp}°C`;
    largeTempVal.textContent = `${currentTemp}°C`; 
    
    const tempFactor = Math.sqrt((currentTemp + 273) / 723);
    particles.forEach(p => {
        const angle = Math.atan2(p.vy, p.vx);
        const speed = 3.2 * tempFactor;
        p.vx = Math.cos(angle) * speed;
        p.vy = Math.sin(angle) * speed;
    });
}

function startGame() {
    if (isPlaying) return;

    isPlaying = true;
    gameTimer = 60;
    reactantsLeft = 100;
    totalN2 = 30; // Start with sufficient materials
    totalH2 = 90;
    totalNH3 = 0;
    
    // Unlock interfaces
    pressureSlider.removeAttribute('disabled');
    tempSlider.removeAttribute('disabled');
    injectBtn.removeAttribute('disabled');
    
    // Values initialization
    currentPressure = 100;
    pressureSlider.value = 100;
    largePressureVal.textContent = `100 atm`;
    currentTemp = 450;
    tempSlider.value = 450;
    largeTempVal.textContent = `450°C`;
    largeConcentrationVal.textContent = `100%`;
    largeNH3Val.textContent = `0 Molecule`;
    reactorWrapper.style.height = '92%';
    
    timerVal.textContent = `${gameTimer}s`;
    
    startBtn.style.display = 'none';

    scaleCanvas();
    initParticles();

    timerInterval = setInterval(() => {
        gameTimer--;
        timerVal.textContent = `${gameTimer}s`;

        // Extreme temperature decay rule
        if (currentTemp > 520 || currentTemp < 280) {
            reactantsLeft = Math.max(0, reactantsLeft - 2);
        }

        if (gameTimer <= 0) {
            const finalYield = Math.round((totalNH3 / targetNH3Count) * 100);
            endGame(finalYield >= 85);
        }
    }, 1000);

    requestAnimationFrame(updateSimulation);
}

function endGame(isSuccess) {
    isPlaying = false;
    clearInterval(timerInterval);
    
    startBtn.style.display = 'block';
    startBtn.textContent = '다시 시작하기';
    pressureSlider.setAttribute('disabled', 'true');
    tempSlider.setAttribute('disabled', 'true');
    injectBtn.setAttribute('disabled', 'true');

    const finalYield = Math.min(100, Math.round((totalNH3 / targetNH3Count) * 100));
    modalStatYield.textContent = `${finalYield}%`;
    modalStatTime.textContent = `${60 - gameTimer}초`;

    if (isSuccess || finalYield >= 85) {
        modalTitle.textContent = "평형 제어 성공";
        modalDesc.textContent = "압력 상승, 최적 온도 유지, 반응물 주입 등 르샤틀리에 원리를 종합적으로 응용하여 최고 효율의 암모니아 합성 공정을 완성하셨습니다!";
        modalStatYield.style.color = 'var(--brand-blue)';
    } else {
        modalTitle.textContent = "평형 제어 실패";
        modalDesc.textContent = "목표 수득률(85%)에 미달했습니다. 높은 압력(부피 수축), 최적 온도(400~450°C), 주기적인 기체 주입(농도 분모 증가) 조건을 동시에 정밀 제어해 보세요.";
        modalStatYield.style.color = 'var(--error-pink)';
    }

    modalOverlay.classList.add('active');
}

// Listeners
pressureSlider.addEventListener('input', handlePressureChange);
tempSlider.addEventListener('input', handleTempChange);
injectBtn.addEventListener('click', injectReactants);
startBtn.addEventListener('click', startGame);
modalCloseBtn.addEventListener('click', () => {
    modalOverlay.classList.remove('active');
});

window.addEventListener('resize', () => {
    scaleCanvas();
});

// Setup
scaleCanvas();
