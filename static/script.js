"use strict";

// ---------- Math Helpers ----------

function Hq(x, q) {
    if (x <= 0 || x >= 1) return 0;
    const logq = Math.log2(q);
    return (
        (x * Math.log2(q - 1) -
            x * Math.log2(x) -
            (1 - x) * Math.log2(1 - x)) / logq
    );
}

function randomWordsBound(rho, q) {
    if (rho <= 0 || rho >= 1) return 0;
    const log2q = Math.log2(q);
    const log2_e_over_rho = Math.log2(Math.E / rho);
    const result = 1 - rho - (log2_e_over_rho * rho) / log2q;
    return Math.max(0, Math.min(1, result));
}

// ---------- DOM Refs (filled in init) ----------

let sliders = {};
let displays = {};
let statusContainer = null;

// ---------- Core Update ----------

function update() {
    const exp_q = parseInt(sliders.q.value, 10);
    const exp_n = parseInt(sliders.n.value, 10);
    let exp_k = parseInt(sliders.k.value, 10);
    let delta = parseFloat(sliders.delta.value); 

    // Enforce k exponent < n exponent
    if (exp_k >= exp_n) {
        exp_k = exp_n - 1;
        sliders.k.value = exp_k;
    }

    // Actual values
    const q = Math.pow(2, exp_q);
    const n = Math.pow(2, exp_n);
    const k = Math.pow(2, exp_k);
    const rho = k / n;

    // Enforce delta < rho
    if (delta >= rho) {
        delta = Math.max(0, rho - 0.01);  // small safety so it doesn't go negative
        sliders.delta.value = delta;
    }

    // Displays (symbolic)
    displays.q.textContent = `2^${exp_q}`;
    displays.n.textContent = `2^${exp_n}`;
    displays.k.textContent = `2^${exp_k}`;
    displays.delta.textContent = delta.toFixed(3);

    const entropy = Hq(delta, q);
    const listCap = 1 - entropy;
    const origCap = 1 - rho;
    const gap = entropy - delta;
    const randWords = randomWordsBound(rho, q);

    displays.rho.textContent = rho.toFixed(3);
    displays.entropy.textContent = entropy.toFixed(3);
    displays.capacity.textContent = listCap.toFixed(3);
    displays.gap.textContent = gap.toFixed(3);
    displays.randomWords.textContent = randWords.toFixed(3);

    // Status box
    let statusHTML = "";
    if (rho > listCap) {
        statusHTML += `<div class="status-box status-danger">
            <strong>List-Decoding Capacity Violation</strong>
            $\\rho = ${rho.toFixed(3)} > 1 - H_q(\\delta) = ${listCap.toFixed(3)}$.
            List size may be exponential: $L \\geq q^{\\Omega(\\eta n)}$.
        </div>`;
    } else if (delta > randWords) {
        statusHTML += `<div class="status-box status-warning">
            <strong>Random Words Bound Violation (Diamond-Gruen 2025)</strong>
            $\\delta = ${delta.toFixed(3)} > ${randWords.toFixed(3)}$.
            Capacity conjecture proven false in this regime.
        </div>`;
    } else if (delta > origCap) {
        statusHTML += `<div class="status-box status-info">
            <strong>Above Capacity But Within Random Words</strong>
            $\\delta = ${delta.toFixed(3)} > 1-\\rho = ${origCap.toFixed(3)}$ but $< ${randWords.toFixed(3)}$.
        </div>`;
    } else {
        statusHTML += `<div class="status-box status-success">
            <strong>All Parameters Safe</strong>
            $\\delta = ${delta.toFixed(3)}$ within all safe bounds.
        </div>`;
    }
    statusContainer.innerHTML = statusHTML;

    // Plots
    drawRegimeBar(rho, delta, q);
    drawRegionsChart(q, delta, rho);
    drawChart1(q, n, k, delta, rho);
    drawChart2(q, delta);

    // Re-render math
    if (window.renderMathInElement) {
        renderMathInElement(document.body, {
            delimiters: [
                { left: "$$", right: "$$", display: true },
                { left: "$", right: "$", display: false }
            ],
            throwOnError: false
        });
    }
}

// ---------- Visualization Helpers ----------

function drawRegimeBar(rho, delta, q) {
    const svg = document.getElementById("regime-bar");
    svg.innerHTML = "";

    const width = 990;
    const barY = 60;
    const barHeight = 40;

    const uniqueBound = (1 - rho) / 2;
    const johnsonBound = 1 - Math.sqrt(rho);
    const randomBound = randomWordsBound(rho, q);
    const capacityBound = 1 - rho;

    const x1 = uniqueBound * width;
    const x2 = johnsonBound * width;
    const x3 = Math.max(x2, Math.min(randomBound * width, capacityBound * width));
    const x4 = capacityBound * width;

    const regions = [
        { x: 0,    w: x1,        color: "#22c55e" },
        { x: x1,   w: x2 - x1,   color: "#3b82f6" },
        { x: x2,   w: x3 - x2,   color: "#9333ea" },
        { x: x3,   w: x4 - x3,   color: "#f97316" },
        { x: x4,   w: width-x4,  color: "#ef4444" }
    ];

    regions.forEach(r => {
        svg.appendChild(createSVG("rect", {
            x: r.x,
            y: barY,
            width: r.w,
            height: barHeight,
            fill: r.color,
            opacity: 0.7
        }));
    });

    const boundaries = [
        { x: 0,       label: "0" },
        { x: x1,      label: uniqueBound.toFixed(2) },
        { x: x2,      label: johnsonBound.toFixed(2) },
        { x: x3,      label: randomBound.toFixed(2) },
        { x: x4,      label: capacityBound.toFixed(2) },
        { x: width,   label: "1" }
    ];

    boundaries.forEach(b => {
        svg.appendChild(createSVG("line", {
            x1: b.x,
            y1: barY,
            x2: b.x,
            y2: barY + barHeight,
            stroke: "#37b9b3ff",
            "stroke-width": 2
        }));

        const text = createSVG("text", {
            x: b.x,
            y: barY + barHeight + 18,
            "text-anchor": "middle",
            "font-size": 12,
            "font-weight": "bold",
            fill: "#3f7fd8ff"
        });
        text.textContent = b.label;
        svg.appendChild(text);
    });

    const cx = Math.max(0, Math.min(width, delta * width));
    svg.appendChild(createSVG("line", {
        x1: cx,
        y1: barY - 10,
        x2: cx,
        y2: barY + barHeight + 10,
        stroke: "#24d6ddff",
        "stroke-width": 3,
        "stroke-dasharray": "5,3"
    }));

    svg.appendChild(createSVG("circle", {
        cx,
        cy: barY - 10,
        r: 5,
        fill: "#0fbad4ff",
        stroke: "#ffffff",
        "stroke-width": 2
    }));

    const label = createSVG("text", {
        x: cx,
        y: barY - 18,
        "text-anchor": "middle",
        "font-size": 12,
        "font-weight": "bold",
        fill: "#1e8a64ff"
    });
    label.textContent = `delta=${delta.toFixed(3)}`;
    svg.appendChild(label);

    let regime = "Attack Zone";
    if (delta <= uniqueBound) regime = "Unique Decoding";
    else if (delta <= johnsonBound) regime = "Johnson Regime";
    else if (delta <= randomBound) regime = "Random Words";
    else if (delta <= capacityBound) regime = "Capacity";

    const title = createSVG("text", {
        x: width / 2,
        y: 14,
        "text-anchor": "middle",
        "font-size": 14,
        "font-weight": "bold",
        fill: "#1e3a8a"
    });
    title.textContent = `Current: ${regime}`;
    svg.appendChild(title);
}

function drawRegionsChart(q, delta, rho) {
    const svg = document.getElementById("regions-chart");
    svg.innerHTML = "";

    const width = 500, height = 400;
    const margin = { top: 30, right: 30, bottom: 50, left: 60 };
    const chartWidth = width - margin.left - margin.right;
    const chartHeight = height - margin.top - margin.bottom;

    const g = createSVG("g", {
        transform: `translate(${margin.left},${margin.top})`
    });
    svg.appendChild(g);

    const samples = 200;
    const toX = rhoVal => rhoVal * chartWidth;
    const toY = deltaVal => (1 - deltaVal) * chartHeight;

    const udrCurve = [];
    const ldrCurve = [];
    const rwCurve = [];
    const capCurve = [];

    for (let i = 0; i <= samples; i++) {
        const rhoVal = i / samples;

        const udrDelta = (1 - rhoVal) / 2;
        udrCurve.push({ x: toX(rhoVal), y: toY(udrDelta), delta: udrDelta });

        const ldrDelta = 1 - Math.sqrt(rhoVal);
        ldrCurve.push({ x: toX(rhoVal), y: toY(ldrDelta), delta: ldrDelta });

        const capDelta = 1 - rhoVal;
        let rwDelta = randomWordsBound(rhoVal, q);
        rwDelta = Math.max(ldrDelta, Math.min(rwDelta, capDelta));
        rwCurve.push({ x: toX(rhoVal), y: toY(rwDelta), delta: rwDelta });

        capCurve.push({ x: toX(rhoVal), y: toY(capDelta), delta: capDelta });
    }

    function makePath(points) {
        if (!points.length) return "";
        return points
            .map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(2)},${p.y.toFixed(2)}`)
            .join(" ");
    }

    const greenPath = `M 0,${chartHeight} L ${chartWidth},${chartHeight} ${makePath(
        [...udrCurve].reverse()
    )} Z`;
    g.appendChild(createSVG("path", {
        d: greenPath,
        fill: "#86efac",
        "fill-opacity": 0.5
    }));

    const orangePath = `${makePath(rwCurve)} ${makePath(
        [...capCurve].reverse()
    )} Z`;
    g.appendChild(createSVG("path", {
        d: orangePath,
        fill: "#dc2626",
        "fill-opacity": 0.35
    }));

    const grayPath = `${makePath(capCurve)} L ${chartWidth},0 L 0,0 Z`;
    g.appendChild(createSVG("path", {
        d: grayPath,
        fill: "#9ca3af",
        "fill-opacity": 0.5
    }));

    const lines = [
        { curve: udrCurve, color: "#16a34a", width: 2.5, dash: "" },
        { curve: ldrCurve, color: "#2563eb", width: 2.5, dash: "" },
        { curve: rwCurve, color: "#7c3aed", width: 2.5, dash: "4,2" },
        { curve: capCurve, color: "#dc2626", width: 2.5, dash: "" }
    ];

    lines.forEach(line => {
        g.appendChild(createSVG("path", {
            d: makePath(line.curve),
            fill: "none",
            stroke: line.color,
            "stroke-width": line.width,
            "stroke-dasharray": line.dash
        }));
    });

    for (let i = 0; i <= 10; i++) {
        const x = (i * chartWidth) / 10;
        const y = (i * chartHeight) / 10;
        g.appendChild(createSVG("line", {
            x1: x, y1: 0, x2: x, y2: chartHeight,
            stroke: "#e5e7eb", "stroke-width": 0.5
        }));
        g.appendChild(createSVG("line", {
            x1: 0, y1: y, x2: chartWidth, y2: y,
            stroke: "#e5e7eb", "stroke-width": 0.5
        }));
    }

    g.appendChild(createSVG("line", {
        x1: 0, y1: chartHeight, x2: chartWidth, y2: chartHeight,
        stroke: "#1f2937", "stroke-width": 2
    }));
    g.appendChild(createSVG("line", {
        x1: 0, y1: 0, x2: 0, y2: chartHeight,
        stroke: "#1f2937", "stroke-width": 2
    }));

    for (let i = 0; i <= 10; i++) {
        const val = i / 10;
        const x = val * chartWidth;
        const y = chartHeight - val * chartHeight;

        g.appendChild(createSVG("line", {
            x1: x, y1: chartHeight, x2: x, y2: chartHeight + 5,
            stroke: "#1f2937", "stroke-width": 1.5
        }));
        const xt = createSVG("text", {
            x, y: chartHeight + 18,
            "text-anchor": "middle",
            "font-size": 10,
            fill: "#4b5563"
        });
        xt.textContent = val.toFixed(1);
        g.appendChild(xt);

        g.appendChild(createSVG("line", {
            x1: 0, y1: y, x2: -5, y2: y,
            stroke: "#1f2937", "stroke-width": 1.5
        }));
        const yt = createSVG("text", {
            x: -10, y: y + 3,
            "text-anchor": "end",
            "font-size": 10,
            fill: "#4b5563"
        });
        yt.textContent = val.toFixed(1);
        g.appendChild(yt);
    }

    const xLabel = createSVG("text", {
        x: chartWidth / 2,
        y: chartHeight + 40,
        "text-anchor": "middle",
        "font-size": 13,
        "font-weight": "bold",
        fill: "#1f2937"
    });
    xLabel.textContent = "ρ";
    g.appendChild(xLabel);

    const yLabel = createSVG("text", {
        x: -chartHeight / 2,
        y: -45,
        "text-anchor": "middle",
        "font-size": 13,
        "font-weight": "bold",
        fill: "#1f2937",
        transform: "rotate(-90)"
    });
    yLabel.textContent = "δ";
    g.appendChild(yLabel);

    const cx = rho * chartWidth;
    const cy = (1 - delta) * chartHeight;
    g.appendChild(createSVG("circle", {
        cx, cy, r: 6,
        fill: "#ef4444",
        stroke: "#ffffff",
        "stroke-width": 2
    }));
}

function drawChart1(q, n, k, delta, rho) {
    const svg = document.getElementById("chart1");
    svg.innerHTML = "";

    const w = 500, h = 400;
    const m = { top: 30, right: 30, bottom: 50, left: 50 };
    const cw = w - m.left - m.right;
    const ch = h - m.top - m.bottom;

    const g = createSVG("g", { transform: `translate(${m.left},${m.top})` });
    svg.appendChild(g);

    for (let i = 0; i <= 10; i++) {
        const x = (i * cw) / 10;
        const y = (i * ch) / 10;
        g.appendChild(createSVG("line", { x1: x, y1: 0, x2: x, y2: ch, stroke: "#e2e8f0", "stroke-width": 1 }));
        g.appendChild(createSVG("line", { x1: 0, y1: y, x2: cw, y2: y, stroke: "#e2e8f0", "stroke-width": 1 }));
    }

    g.appendChild(createSVG("path", {
        d: genPath(0, 1, cw, ch, d => 1 - d),
        fill: "none",
        stroke: "#dc2626",
        "stroke-width": 2.5
    }));

    g.appendChild(createSVG("path", {
        d: genPath(0.01, 0.99, cw, ch, d => 1 - Hq(d, q)),
        fill: "none",
        stroke: "#06b6d4",
        "stroke-width": 2.5
    }));

    g.appendChild(createSVG("circle", {
        cx: delta * cw,
        cy: (1 - rho) * ch,
        r: 7,
        fill: "#3b82f6",
        stroke: "#ffffff",
        "stroke-width": 2
    }));

    drawAxes(g, cw, ch);
    drawLabels(g, cw, ch, "delta", "rho");
}

function drawChart2(q, delta) {
    const svg = document.getElementById("chart2");
    svg.innerHTML = "";

    const w = 500, h = 400;
    const m = { top: 30, right: 30, bottom: 50, left: 50 };
    const cw = w - m.left - m.right;
    const ch = h - m.top - m.bottom;

    const g = createSVG("g", { transform: `translate(${m.left},${m.top})` });
    svg.appendChild(g);

    for (let i = 0; i <= 10; i++) {
        const x = (i * cw) / 10;
        const y = (i * ch) / 10;
        g.appendChild(createSVG("line", { x1: x, y1: 0, x2: x, y2: ch, stroke: "#e2e8f0", "stroke-width": 1 }));
        g.appendChild(createSVG("line", { x1: 0, y1: y, x2: cw, y2: y, stroke: "#e2e8f0", "stroke-width": 1 }));
    }

    g.appendChild(createSVG("path", {
        d: genPath(0.01, 0.99, cw, ch, x => Hq(x, q)),
        fill: "none",
        stroke: "#3b82f6",
        "stroke-width": 2.5
    }));

    g.appendChild(createSVG("path", {
        d: `M0,${ch}L${cw},0`,
        fill: "none",
        stroke: "#94a3b8",
        "stroke-width": 2,
        "stroke-dasharray": "5,5"
    }));

    g.appendChild(createSVG("circle", {
        cx: delta * cw,
        cy: (1 - Hq(delta, q)) * ch,
        r: 6,
        fill: "#f59e0b",
        stroke: "#ffffff",
        "stroke-width": 2
    }));

    drawAxes(g, cw, ch);
    drawLabels(g, cw, ch, "x", "Hq(x)");
}

// ---------- Low-level SVG Utils ----------

function createSVG(type, attrs) {
    const el = document.createElementNS("http://www.w3.org/2000/svg", type);
    for (const [k, v] of Object.entries(attrs)) {
        el.setAttribute(k, v);
    }
    return el;
}

function genPath(s, e, w, h, f) {
    let p = "";
    for (let i = 0; i <= 100; i++) {
        const t = s + (e - s) * (i / 100);
        const x = ((t - s) / (e - s)) * w;
        const y = (1 - f(t)) * h;
        p += (i === 0 ? "M" : "L") + x + "," + y + " ";
    }
    return p;
}

function drawAxes(g, w, h) {
    g.appendChild(createSVG("line", {
        x1: 0, y1: h, x2: w, y2: h,
        stroke: "#334155", "stroke-width": 2
    }));
    g.appendChild(createSVG("line", {
        x1: 0, y1: 0, x2: 0, y2: h,
        stroke: "#334155", "stroke-width": 2
    }));

    for (let i = 0; i <= 10; i++) {
        const v = i / 10;
        const x = (i * w) / 10;
        const y = h - (i * h) / 10;

        g.appendChild(createSVG("line", {
            x1: x, y1: h, x2: x, y2: h + 5,
            stroke: "#334155", "stroke-width": 2
        }));
        const xt = createSVG("text", {
            x, y: h + 20,
            "text-anchor": "middle",
            "font-size": 11,
            fill: "#64748b"
        });
        xt.textContent = v.toFixed(1);
        g.appendChild(xt);

        g.appendChild(createSVG("line", {
            x1: 0, y1: y, x2: -5, y2: y,
            stroke: "#334155", "stroke-width": 2
        }));
        const yt = createSVG("text", {
            x: -10, y: y + 4,
            "text-anchor": "end",
            "font-size": 11,
            fill: "#64748b"
        });
        yt.textContent = v.toFixed(1);
        g.appendChild(yt);
    }
}

function drawLabels(g, w, h, xl, yl) {
    const x = createSVG("text", {
        x: w / 2,
        y: h + 40,
        "text-anchor": "middle",
        fill: "#334155",
        "font-size": 13,
        "font-weight": 600
    });
    x.textContent = xl;
    g.appendChild(x);

    const y = createSVG("text", {
        x: -h / 2,
        y: -35,
        "text-anchor": "middle",
        fill: "#334155",
        "font-size": 13,
        "font-weight": 600,
        transform: "rotate(-90)"
    });
    y.textContent = yl;
    g.appendChild(y);
}

// ---------- Zoom Feature ----------

function enableChartZoom() {
    const svgs = document.querySelectorAll(".viz-card svg");

    svgs.forEach(svg => {
        svg.style.cursor = "zoom-in";

        svg.addEventListener("click", () => {
            if (document.querySelector(".zoom-overlay")) return;

            const clone = svg.cloneNode(true);
            clone.removeAttribute("width");
            clone.removeAttribute("height");

            const overlay = document.createElement("div");
            overlay.classList.add("zoom-overlay");
            overlay.appendChild(clone);

            overlay.addEventListener("click", () => {
                overlay.style.opacity = "0";
                setTimeout(() => overlay.remove(), 200);
            });

            document.body.appendChild(overlay);
        });
    });
}

document.addEventListener("DOMContentLoaded", () => {
    // Wire DOM refs
    sliders = {
        q: document.getElementById("q-slider"),
        n: document.getElementById("n-slider"),
        k: document.getElementById("k-slider"),
        delta: document.getElementById("delta-slider")
    };

    displays = {
        q: document.getElementById("q-display"),
        n: document.getElementById("n-display"),
        k: document.getElementById("k-display"),
        delta: document.getElementById("delta-display"),
        rho: document.getElementById("rho-value"),
        entropy: document.getElementById("entropy-value"),
        capacity: document.getElementById("capacity-value"),
        gap: document.getElementById("gap-value"),
        randomWords: document.getElementById("random-words-value")
    };

    statusContainer = document.getElementById("status-container");

    // Attach slider listeners
    Object.values(sliders).forEach(s => {
        if (s) s.addEventListener("input", update);
    });

    // Theme toggle
    const themeToggle = document.getElementById("theme-toggle");

    function setTheme(theme) {
        const body = document.body;
        if (theme === "dark") {
            body.classList.add("dark-theme");
            if (themeToggle) themeToggle.textContent = "☀️ Day";
        } else {
            body.classList.remove("dark-theme");
            if (themeToggle) themeToggle.textContent = "🌙 Night";
        }
        localStorage.setItem("theme", theme);
    }

    // Load saved preference
    const saved = localStorage.getItem("theme");
    if (saved === "dark") {
        setTheme("dark");
    } else {
        setTheme("light");
    }

    if (themeToggle) {
        themeToggle.addEventListener("click", () => {
            const isDark = document.body.classList.contains("dark-theme");
            setTheme(isDark ? "light" : "dark");
        });
    }

    // Initial render
    update();

    // Enable zoom after initial SVGs rendered
    enableChartZoom();
});
