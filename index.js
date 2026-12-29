import { eventSource, event_types, getContext } from "../../../../script.js";

const STORAGE_KEY = "atmosphere_fx_settings";

const defaultSettings = {
    enabled: true,
    autoDetect: true,
    manualMood: "neutral",
    opacity: 0.85
};

let settings = { ...defaultSettings };
let currentMood = "neutral";
let canvas, ctx, overlay, animId;
let particles = [];

// Словарь триггеров (RU + EN)
const MOOD_KEYWORDS = {
    rain: [
        "дожд", "ливень", "гроза", "гром", "молни", "капли", "лужи", "зонт", "промок", "сыро",
        "rain", "storm", "thunder", "lightning", "drizzle", "puddle", "umbrella", "wet"
    ],
    night: [
        "ночь", "ночн", "луна", "лунн", "звезд", "звёзд", "полночь", "небо темн", "фонари",
        "night", "moon", "moonlight", "stars", "midnight", "starry"
    ],
    sunny: [
        "солнц", "солнеч", "утро", "ясн", "жарк", "пляж", "лучи", "теплый день", "тёплый день", "рассвет",
        "sun", "sunny", "morning", "bright", "warm day", "sunlight", "beach", "dawn"
    ],
    home: [
        "комнат", "дом", "квартир", "кухн", "диван", "кроват", "уют", "чай", "кофе", "окно", "стены", "камин",
        "room", "home", "apartment", "kitchen", "couch", "bed", "cozy", "tea", "coffee", "fireplace", "indoors"
    ],
    luxury: [
        "роскош", "дворец", "люстр", "шампанск", "золот", "бриллиант", "бал", "ресторан", "богат", "сия", "блеск", "элит",
        "luxury", "palace", "chandelier", "champagne", "gold", "diamond", "ballroom", "gala", "glamour", "sparkle"
    ],
    dark: [
        "мрак", "мрачн", "тьма", "кров", "ужас", "страх", "подземел", "кладбищ", "смерт", "тени", "кошмар", "жутк",
        "dark", "gloom", "blood", "horror", "fear", "dungeon", "graveyard", "death", "shadow", "nightmare", "creepy"
    ],
    romantic: [
        "поцел", "любов", "обним", "нежн", "сердц", "романт", "свидан", "страст", "шепот", "шёпот", "ласк", "влюб",
        "kiss", "love", "hug", "embrace", "tender", "heart", "romantic", "date", "passion", "whisper", "caress"
    ]
};

const MOOD_LABELS = {
    neutral: "Нейтральный",
    sunny: "Солнечный день",
    night: "Ночь и луна",
    rain: "Дождь",
    home: "Домашний уют (пыль)",
    luxury: "Роскошь (блёстки и блики)",
    dark: "Тёмное и мрачное",
    romantic: "Романтика (сердечки)"
};

function loadSettings() {
    try {
        const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
        if (saved) settings = { ...defaultSettings, ...saved };
    } catch (e) {
        console.warn("[AtmosphereFX] Failed to load settings", e);
    }
}

function saveSettings() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
}

function createLayers() {
    if (!document.getElementById("atmosphere-fx-overlay")) {
        overlay = document.createElement("div");
        overlay.id = "atmosphere-fx-overlay";
        overlay.dataset.mood = currentMood;
        document.body.appendChild(overlay);
    } else {
        overlay = document.getElementById("atmosphere-fx-overlay");
    }

    if (!document.getElementById("atmosphere-fx-canvas")) {
        canvas = document.createElement("canvas");
        canvas.id = "atmosphere-fx-canvas";
        document.body.appendChild(canvas);
    } else {
        canvas = document.getElementById("atmosphere-fx-canvas");
    }

    ctx = canvas.getContext("2d");
    resizeCanvas();
    window.addEventListener("resize", resizeCanvas);
    applyVisibility();
}

function resizeCanvas() {
    if (!canvas) return;
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
}

function applyVisibility() {
    if (!overlay || !canvas) return;
    const op = settings.enabled ? settings.opacity : 0;
    overlay.style.opacity = op;
    canvas.style.opacity = op;
}

function detectMoodFromChat() {
    if (!settings.autoDetect) return settings.manualMood;

    const context = getContext();
    const chat = context?.chat || [];
    if (!chat.length) return "neutral";

    // Берём последние 3 сообщения для анализа контекста
    const recentText = chat
        .slice(-3)
        .map(m => (m.mes || "").toLowerCase())
        .join(" ");

    let bestMood = "neutral";
    let maxScore = 0;

    for (const [mood, words] of Object.entries(MOOD_KEYWORDS)) {
        let score = 0;
        for (const w of words) {
            if (recentText.includes(w)) score++;
        }
        if (score > maxScore) {
            maxScore = score;
            bestMood = mood;
        }
    }

    return bestMood;
}

function setMood(mood) {
    if (!MOOD_LABELS[mood]) mood = "neutral";
    if (currentMood === mood && particles.length > 0) return;

    currentMood = mood;
    if (overlay) overlay.dataset.mood = mood;
    initParticles(mood);

    const badge = document.getElementById("afx-current-mood");
    if (badge) badge.textContent = MOOD_LABELS[mood];
}

function initParticles(mood) {
    particles = [];
    const w = window.innerWidth;
    const h = window.innerHeight;

    const counts = {
        neutral: 28,
        sunny: 35,
        night: 70,
        rain: 140,
        home: 45,
        luxury: 55,
        dark: 40,
        romantic: 28
    };

    const count = counts[mood] || 30;

    for (let i = 0; i < count; i++) {
        particles.push({
            x: Math.random() * w,
            y: Math.random() * h,
            r: Math.random() * 3 + 1,
            vx: (Math.random() - 0.5) * 0.6,
            vy: (Math.random() - 0.5) * 0.6,
            alpha: Math.random() * 0.6 + 0.2,
            phase: Math.random() * Math.PI * 2,
            speed: Math.random() * 0.02 + 0.01
        });
    }
}

function drawHeart(ctx, x, y, size) {
    ctx.beginPath();
    ctx.moveTo(x, y + size / 4);
    ctx.bezierCurveTo(x, y, x - size / 2, y, x - size / 2, y + size / 4);
    ctx.bezierCurveTo(x - size / 2, y + size / 2, x, y + size * 0.75, x, y + size);
    ctx.bezierCurveTo(x, y + size * 0.75, x + size / 2, y + size / 2, x + size / 2, y + size / 4);
    ctx.bezierCurveTo(x + size / 2, y, x, y, x, y + size / 4);
    ctx.fill();
}

function drawSparkle(ctx, x, y, size) {
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
        const angle = (i * Math.PI) / 2;
        ctx.lineTo(x + Math.cos(angle) * size, y + Math.sin(angle) * size);
        ctx.lineTo(x + Math.cos(angle + Math.PI / 4) * (size * 0.25), y + Math.sin(angle + Math.PI / 4) * (size * 0.25));
    }
    ctx.closePath();
    ctx.fill();
}

function renderLoop() {
    animId = requestAnimationFrame(renderLoop);
    if (!ctx || !settings.enabled) {
        if (ctx && canvas) ctx.clearRect(0, 0, canvas.width, canvas.height);
        return;
    }

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Луна для ночного режима
    if (currentMood === "night") {
        const mx = w * 0.84;
        const my = h * 0.16;
        const grad = ctx.createRadialGradient(mx, my, 8, mx, my, 75);
        grad.addColorStop(0, "rgba(255, 250, 225, 0.9)");
        grad.addColorStop(0.35, "rgba(220, 235, 255, 0.35)");
        grad.addColorStop(1, "rgba(220, 235, 255, 0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(mx, my, 75, 0, Math.PI * 2);
        ctx.fill();
    }

    // Солнечные лучи
    if (currentMood === "sunny") {
        const grad = ctx.createRadialGradient(w * 0.15, h * 0.1, 10, w * 0.15, h * 0.1, w * 0.45);
        grad.addColorStop(0, "rgba(255, 245, 190, 0.35)");
        grad.addColorStop(1, "rgba(255, 220, 120, 0)");
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
    }

    for (const p of particles) {
        p.phase += p.speed;

        if (currentMood === "rain") {
            p.x -= 1.8;
            p.y += 11 + p.r * 2.5;
            if (p.y > h) { p.y = -15; p.x = Math.random() * (w + 100); }
            ctx.strokeStyle = `rgba(180, 215, 255, ${p.alpha * 0.65})`;
            ctx.lineWidth = 1.1;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(p.x - 2.5, p.y + 14);
            ctx.stroke();

        } else if (currentMood === "night") {
            const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(p.phase));
            ctx.fillStyle = `rgba(235, 245, 255, ${twinkle * p.alpha})`;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.r * 0.75, 0, Math.PI * 2);
            ctx.fill();

        } else if (currentMood === "sunny") {
            p.x += Math.sin(p.phase) * 0.4 + 0.25;
            p.y -= 0.35;
            if (p.y < -10) p.y = h + 10;
            if (p.x > w + 10) p.x = -10;
            ctx.fillStyle = `rgba(255, 240, 160, ${p.alpha * 0.6})`;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.r * 1.4, 0, Math.PI * 2);
            ctx.fill();

        } else if (currentMood === "home") {
            // Лёгкая пыль в тёплом свете
            p.x += Math.sin(p.phase) * 0.25;
            p.y += Math.cos(p.phase * 0.8) * 0.2;
            if (p.x < 0) p.x = w;
            if (p.x > w) p.x = 0;
            if (p.y < 0) p.y = h;
            if (p.y > h) p.y = 0;
            ctx.fillStyle = `rgba(255, 232, 195, ${p.alpha * 0.45})`;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.r * 0.85, 0, Math.PI * 2);
            ctx.fill();

        } else if (currentMood === "luxury") {
            // Блёстки и золотые блики
            p.y -= 0.25;
            if (p.y < -15) { p.y = h + 15; p.x = Math.random() * w; }
            const glint = Math.abs(Math.sin(p.phase * 1.8));
            ctx.fillStyle = `rgba(255, 223, 128, ${glint * p.alpha})`;
            drawSparkle(ctx, p.x, p.y, p.r * 3.2);

        } else if (currentMood === "dark") {
            // Медленный тёмный пепел / туман
            p.x += Math.sin(p.phase) * 0.4;
            p.y -= 0.45;
            if (p.y < -20) { p.y = h + 20; p.x = Math.random() * w; }
            ctx.fillStyle = `rgba(120, 40, 55, ${p.alpha * 0.45})`;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.r * 2.2, 0, Math.PI * 2);
            ctx.fill();

        } else if (currentMood === "romantic") {
            // Всплывающие сердечки
            p.x += Math.sin(p.phase) * 0.55;
            p.y -= 0.75 + p.r * 0.15;
            if (p.y < -20) { p.y = h + 20; p.x = Math.random() * w; }
            ctx.fillStyle = `rgba(255, 115, 165, ${p.alpha * 0.65})`;
            drawHeart(ctx, p.x, p.y, 7 + p.r * 2.2);

        } else {
            // Нейтральный спокойный эффект
            p.x += p.vx;
            p.y += p.vy;
            if (p.x < 0) p.x = w;
            if (p.x > w) p.x = 0;
            if (p.y < 0) p.y = h;
            if (p.y > h) p.y = 0;
            ctx.fillStyle = `rgba(210, 225, 245, ${p.alpha * 0.3})`;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.r * 1.1, 0, Math.PI * 2);
            ctx.fill();
        }
    }
}

function buildSettingsUI() {
    const container = document.getElementById("extensions_settings");
    if (!container || document.getElementById("afx-settings-block")) return;

    const optionsHtml = Object.entries(MOOD_LABELS)
        .map(([key, label]) => `<option value="${key}" ${settings.manualMood === key ? "selected" : ""}>${label}</option>`)
        .join("");

    const html = `
    <div id="afx-settings-block" class="inline-drawer">
        <div class="inline-drawer-toggle inline-drawer-header">
            <b>AtmosphereFX</b>
            <div class="inline-drawer-icon fa-solid fa-circle-chevron-down down"></div>
        </div>
        <div class="inline-drawer-content afx-settings">
            <div class="afx-row">
                <span>Текущая атмосфера:</span>
                <span id="afx-current-mood" class="afx-badge">${MOOD_LABELS[currentMood]}</span>
            </div>
            <label class="afx-row">
                <span>Включить эффекты</span>
                <input id="afx-enabled" type="checkbox" ${settings.enabled ? "checked" : ""} />
            </label>
            <label class="afx-row">
                <span>Автовыбор по сюжету</span>
                <input id="afx-auto" type="checkbox" ${settings.autoDetect ? "checked" : ""} />
            </label>
            <div class="afx-row">
                <span>Режим вручную:</span>
                <select id="afx-manual-mood" class="text_pole">${optionsHtml}</select>
            </div>
            <div class="afx-row">
                <span>Прозрачность</span>
                <input id="afx-opacity" type="range" min="0.1" max="1" step="0.05" value="${settings.opacity}" />
            </div>
        </div>
    </div>`;

    container.insertAdjacentHTML("beforeend", html);

    document.getElementById("afx-enabled").addEventListener("change", (e) => {
        settings.enabled = e.target.checked;
        saveSettings();
        applyVisibility();
    });

    document.getElementById("afx-auto").addEventListener("change", (e) => {
        settings.autoDetect = e.target.checked;
        saveSettings();
        setMood(detectMoodFromChat());
    });

    document.getElementById("afx-manual-mood").addEventListener("change", (e) => {
        settings.manualMood = e.target.value;
        settings.autoDetect = false;
        document.getElementById("afx-auto").checked = false;
        saveSettings();
        setMood(settings.manualMood);
    });

    document.getElementById("afx-opacity").addEventListener("input", (e) => {
        settings.opacity = parseFloat(e.target.value);
        saveSettings();
        applyVisibility();
    });
}

function updateAtmosphere() {
    setMood(detectMoodFromChat());
}

jQuery(async () => {
    loadSettings();
    createLayers();
    buildSettingsUI();
    initParticles(currentMood);
    renderLoop();

    eventSource.on(event_types.MESSAGE_RECEIVED, updateAtmosphere);
    eventSource.on(event_types.MESSAGE_SENT, updateAtmosphere);
    eventSource.on(event_types.CHAT_CHANGED, updateAtmosphere);
});
