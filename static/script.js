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
    if (delta >= 1 - rho) {
        delta = Math.max(0, 1 - rho - 0.001);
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
    const capacityGap = origCap - randWords;

    displays.rho.textContent = rho.toFixed(3);
    displays.entropy.textContent = entropy.toFixed(3);
    displays.capacity.textContent = listCap.toFixed(3);
    displays.gap.textContent = gap.toFixed(3);
    displays.randomWords.textContent = randWords.toFixed(3);
    displays.capacityGap.textContent = capacityGap.toFixed(3);

    // Status box
    let statusHTML = "";
    if (rho > listCap) {
        statusHTML += `<div class="status-box status-danger">
            <strong>⚠️ List-Decoding Capacity Violation</strong>
            $\\rho = ${rho.toFixed(3)} > 1 - H_q(\\delta) = ${listCap.toFixed(3)}$.
            List size may be exponential: $L \\geq q^{\\Omega(\\eta n)}$.
        </div>`;
    } else if (delta > randWords) {
        statusHTML += `<div class="status-box status-warning">
            <strong>⚠️ Random Words Bound Violation (Diamond-Gruen 2025)</strong>
            $\\delta = ${delta.toFixed(3)} > ${randWords.toFixed(3)}$.
            Capacity conjecture proven false in this regime.
        </div>`;
    } else if (delta > origCap) {
        statusHTML += `<div class="status-box status-info">
            <strong>ℹ️ Above Capacity But Within Random Words</strong>
            $\\delta = ${delta.toFixed(3)} > 1-\\rho = ${origCap.toFixed(3)}$ but $< ${randWords.toFixed(3)}$.
        </div>`;
    } else {
        statusHTML += `<div class="status-box status-success">
            <strong>✓ All Parameters Safe</strong>
            $\\delta = ${delta.toFixed(3)}$ within all safe bounds.
        </div>`;
    }
    statusContainer.innerHTML = statusHTML;

    // Re-render math specifically for status container
    if (window.renderMathInElement) {
        // Use setTimeout to ensure DOM has updated
        setTimeout(() => {
            renderMathInElement(statusContainer, {
                delimiters: [
                    { left: "$$", right: "$$", display: true },
                    { left: "$", right: "$", display: false }
                ],
                throwOnError: false
            });
        }, 0);
    }

    // Plots
    drawRegimeBar(rho, delta, q);
    drawRegionsChart(q, delta, rho);
    drawChart1(q, n, k, delta, rho);
    drawChart2(q, delta);
    drawGapChart(q, rho);

    // Re-render math for everything else (regime bar, etc.)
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
    const barY = 70;
    const barHeight = 50;

    const uniqueBound = (1 - rho) / 2;
    const johnsonBound = 1 - Math.sqrt(rho);
    const randomBound = randomWordsBound(rho, q);
    const capacityBound = 1 - rho;

    const x1 = uniqueBound * width;
    const x2 = johnsonBound * width;
    const x3 = Math.max(x2, Math.min(randomBound * width, capacityBound * width));
    const x4 = capacityBound * width;

    const regions = [
        { x: 0,    w: x1,        color: "#10b981", label: "Unique" },
        { x: x1,   w: x2 - x1,   color: "#3b82f6", label: "Johnson" },
        { x: x2,   w: x3 - x2,   color: "#8b5cf6", label: "Random" },
        { x: x3,   w: x4 - x3,   color: "#f59e0b", label: "Cap" },
        { x: x4,   w: width-x4,  color: "#ef4444", label: "Attack" }
    ];

    regions.forEach(r => {
        svg.appendChild(createSVG("rect", {
            x: r.x,
            y: barY,
            width: r.w,
            height: barHeight,
            fill: r.color,
            opacity: 0.8
        }));
    });

    const boundaries = [
        { x: 0,       label: "0", value: 0 },
        { x: x1,      label: uniqueBound.toFixed(3), value: uniqueBound },
        { x: x2,      label: johnsonBound.toFixed(3), value: johnsonBound },
        { x: x3,      label: randomBound.toFixed(3), value: randomBound },
        { x: x4,      label: capacityBound.toFixed(3), value: capacityBound },
        { x: width,   label: "1", value: 1 }
    ];

    // Draw boundary lines and labels with smart positioning
    boundaries.forEach((b, i) => {
        svg.appendChild(createSVG("line", {
            x1: b.x,
            y1: barY,
            x2: b.x,
            y2: barY + barHeight,
            stroke: "#1f2937",
            "stroke-width": 2.5
        }));

        // Alternate label positions to prevent collision
        const labelY = barY + barHeight + (i % 2 === 0 ? 25 : 45);
        const text = createSVG("text", {
            x: b.x,
            y: labelY,
            "text-anchor": "middle",
            "font-size": 11,
            "font-weight": "600",
            fill: "#374151",
            class: "regime-label"
        });
        text.textContent = b.label;
        svg.appendChild(text);

        // Draw connector lines for alternating labels
        if (i % 2 === 1) {
            svg.appendChild(createSVG("line", {
                x1: b.x,
                y1: barY + barHeight,
                x2: b.x,
                y2: labelY - 6,
                stroke: "#9ca3af",
                "stroke-width": 1,
                "stroke-dasharray": "2,2"
            }));
        }
    });

    const cx = Math.max(0, Math.min(width, delta * width));
    svg.appendChild(createSVG("line", {
        x1: cx,
        y1: barY - 20,
        x2: cx,
        y2: barY + barHeight + 15,
        stroke: "#ec4899",
        "stroke-width": 3,
        "stroke-dasharray": "6,4"
    }));

    svg.appendChild(createSVG("circle", {
        cx,
        cy: barY - 20,
        r: 6,
        fill: "#ec4899",
        stroke: "#ffffff",
        "stroke-width": 2.5
    }));

    const label = createSVG("text", {
        x: cx,
        y: barY - 30,
        "text-anchor": "middle",
        "font-size": 13,
        "font-weight": "bold",
        fill: "#be185d",
        class: "delta-label"
    });
    label.textContent = `δ=${delta.toFixed(3)}`;
    svg.appendChild(label);

    let regime = "Attack Zone";
    if (delta <= uniqueBound) regime = "Unique Decoding";
    else if (delta <= johnsonBound) regime = "Johnson Regime";
    else if (delta <= randomBound) regime = "Random Words";
    else if (delta <= capacityBound) regime = "Capacity";

    const title = createSVG("text", {
        x: width / 2,
        y: 25,
        "text-anchor": "middle",
        "font-size": 16,
        "font-weight": "bold",
        fill: "#1e3a8a",
        class: "regime-title"
    });
    title.textContent = `Current Regime: ${regime}`;
    svg.appendChild(title);
}

function drawRegionsChart(q, delta, rho) {
    const svg = document.getElementById("regions-chart");
    if (!svg) return;
    svg.innerHTML = "";

    const width = 550, height = 450;
    const margin = { top: 35, right: 35, bottom: 55, left: 65 };
    const chartWidth = width - margin.left - margin.right;
    const chartHeight = height - margin.top - margin.bottom;

    const g = createSVG("g", {
        transform: `translate(${margin.left},${margin.top})`
    });
    svg.appendChild(g);

    const samples = 300;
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

    // Grid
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

    // Filled regions
    const greenPath = `M 0,${chartHeight} L ${chartWidth},${chartHeight} ${makePath(
        [...udrCurve].reverse()
    )} Z`;
    g.appendChild(createSVG("path", {
        d: greenPath,
        fill: "#10b981",
        "fill-opacity": 0.2
    }));

    const redPath = `${makePath(rwCurve)} ${makePath(
        [...capCurve].reverse()
    )} Z`;
    g.appendChild(createSVG("path", {
        d: redPath,
        fill: "#ef4444",
        "fill-opacity": 0.2
    }));

    const grayPath = `${makePath(capCurve)} L ${chartWidth},0 L 0,0 Z`;
    g.appendChild(createSVG("path", {
        d: grayPath,
        fill: "#6b7280",
        "fill-opacity": 0.15
    }));

    // Curves
    const lines = [
        { curve: udrCurve, color: "#10b981", width: 3, dash: "" },
        { curve: ldrCurve, color: "#3b82f6", width: 3, dash: "" },
        { curve: rwCurve, color: "#8b5cf6", width: 3, dash: "5,3" },
        { curve: capCurve, color: "#f59e0b", width: 3, dash: "" }
    ];

    lines.forEach(line => {
        g.appendChild(createSVG("path", {
            d: makePath(line.curve),
            fill: "none",
            stroke: line.color,
            "stroke-width": line.width,
            "stroke-dasharray": line.dash,
            "stroke-linecap": "round"
        }));
    });

    // Axes
    g.appendChild(createSVG("line", {
        x1: 0, y1: chartHeight, x2: chartWidth, y2: chartHeight,
        stroke: "#1f2937", "stroke-width": 2.5
    }));
    g.appendChild(createSVG("line", {
        x1: 0, y1: 0, x2: 0, y2: chartHeight,
        stroke: "#1f2937", "stroke-width": 2.5
    }));

    // Axis labels
    for (let i = 0; i <= 10; i++) {
        const val = i / 10;
        const x = val * chartWidth;
        const y = chartHeight - val * chartHeight;

        g.appendChild(createSVG("line", {
            x1: x, y1: chartHeight, x2: x, y2: chartHeight + 5,
            stroke: "#1f2937", "stroke-width": 1.5
        }));
        const xt = createSVG("text", {
            x, y: chartHeight + 20,
            "text-anchor": "middle",
            "font-size": 11,
            fill: "#4b5563",
            class: "axis-label"
        });
        xt.textContent = val.toFixed(1);
        g.appendChild(xt);

        g.appendChild(createSVG("line", {
            x1: 0, y1: y, x2: -5, y2: y,
            stroke: "#1f2937", "stroke-width": 1.5
        }));
        const yt = createSVG("text", {
            x: -10, y: y + 4,
            "text-anchor": "end",
            "font-size": 11,
            fill: "#4b5563",
            class: "axis-label"
        });
        yt.textContent = val.toFixed(1);
        g.appendChild(yt);
    }

    const xLabel = createSVG("text", {
        x: chartWidth / 2,
        y: chartHeight + 45,
        "text-anchor": "middle",
        "font-size": 14,
        "font-weight": "bold",
        fill: "#1f2937",
        class: "axis-title"
    });
    xLabel.textContent = "rho (Code Rate)";
    g.appendChild(xLabel);

    const yLabel = createSVG("text", {
        x: -chartHeight / 2,
        y: -48,
        "text-anchor": "middle",
        "font-size": 14,
        "font-weight": "bold",
        fill: "#1f2937",
        transform: "rotate(-90)",
        class: "axis-title"
    });
    yLabel.textContent = "δ (Error Rate)";
    g.appendChild(yLabel);

    // Current point
    const cx = rho * chartWidth;
    const cy = (1 - delta) * chartHeight;
    g.appendChild(createSVG("circle", {
        cx, cy, r: 7,
        fill: "#ec4899",
        stroke: "#ffffff",
        "stroke-width": 2.5
    }));
}

function drawChart1(q, n, k, delta, rho) {
    const svg = document.getElementById("chart1");
    svg.innerHTML = "";

    const w = 550, h = 450;
    const m = { top: 35, right: 35, bottom: 55, left: 60 };
    const cw = w - m.left - m.right;
    const ch = h - m.top - m.bottom;

    const g = createSVG("g", { transform: `translate(${m.left},${m.top})` });
    svg.appendChild(g);

    // Grid
    for (let i = 0; i <= 10; i++) {
        const x = (i * cw) / 10;
        const y = (i * ch) / 10;
        g.appendChild(createSVG("line", { x1: x, y1: 0, x2: x, y2: ch, stroke: "#e5e7eb", "stroke-width": 1 }));
        g.appendChild(createSVG("line", { x1: 0, y1: y, x2: cw, y2: y, stroke: "#e5e7eb", "stroke-width": 1 }));
    }

    // Curves
    g.appendChild(createSVG("path", {
        d: genPath(0, 1, cw, ch, d => 1 - d),
        fill: "none",
        stroke: "#f59e0b",
        "stroke-width": 3,
        "stroke-linecap": "round"
    }));

    g.appendChild(createSVG("path", {
        d: genPath(0.01, 0.99, cw, ch, d => 1 - Hq(d, q)),
        fill: "none",
        stroke: "#06b6d4",
        "stroke-width": 3,
        "stroke-linecap": "round"
    }));

    // Current point
    g.appendChild(createSVG("circle", {
        cx: delta * cw,
        cy: (1 - rho) * ch,
        r: 8,
        fill: "#ec4899",
        stroke: "#ffffff",
        "stroke-width": 2.5
    }));

    drawAxes(g, cw, ch);
    drawLabels(g, cw, ch, "δ (Error Rate)", "rho (Code Rate)");
}

function drawChart2(q, delta) {
    const svg = document.getElementById("chart2");
    svg.innerHTML = "";

    const w = 550, h = 450;
    const m = { top: 35, right: 35, bottom: 55, left: 60 };
    const cw = w - m.left - m.right;
    const ch = h - m.top - m.bottom;

    const g = createSVG("g", { transform: `translate(${m.left},${m.top})` });
    svg.appendChild(g);

    // Grid
    for (let i = 0; i <= 10; i++) {
        const x = (i * cw) / 10;
        const y = (i * ch) / 10;
        g.appendChild(createSVG("line", { x1: x, y1: 0, x2: x, y2: ch, stroke: "#e5e7eb", "stroke-width": 1 }));
        g.appendChild(createSVG("line", { x1: 0, y1: y, x2: cw, y2: y, stroke: "#e5e7eb", "stroke-width": 1 }));
    }

    g.appendChild(createSVG("path", {
        d: genPath(0.01, 0.99, cw, ch, x => Hq(x, q)),
        fill: "none",
        stroke: "#8b5cf6",
        "stroke-width": 3,
        "stroke-linecap": "round"
    }));

    g.appendChild(createSVG("path", {
        d: `M0,${ch}L${cw},0`,
        fill: "none",
        stroke: "#94a3b8",
        "stroke-width": 2.5,
        "stroke-dasharray": "6,4",
        "stroke-linecap": "round"
    }));

    g.appendChild(createSVG("circle", {
        cx: delta * cw,
        cy: (1 - Hq(delta, q)) * ch,
        r: 7,
        fill: "#ec4899",
        stroke: "#ffffff",
        "stroke-width": 2.5
    }));

    drawAxes(g, cw, ch);
    drawLabels(g, cw, ch, "x", "Hq(x)");
}

function drawGapChart(q, rho) {
    const svg = document.getElementById("gap-chart");
    if (!svg) return;           // ← add this line
    svg.innerHTML = "";

    const w = 550, h = 450;
    const m = { top: 35, right: 35, bottom: 55, left: 65 };
    const cw = w - m.left - m.right;
    const ch = h - m.top - m.bottom;

    const g = createSVG("g", { transform: `translate(${m.left},${m.top})` });
    svg.appendChild(g);

    // Calculate gap values
    const samples = 200;
    const gapData = [];
    let maxGap = 0;

    for (let i = 1; i < samples; i++) {
        const r = i / samples;
        const capacity = 1 - r;
        const randomWords = randomWordsBound(r, q);
        const gap = capacity - randomWords;
        gapData.push({ rho: r, gap: gap });
        maxGap = Math.max(maxGap, gap);
    }

    // Add some padding to maxGap
    maxGap = maxGap * 1.1;

    // Grid
    for (let i = 0; i <= 10; i++) {
        const x = (i * cw) / 10;
        const y = (i * ch) / 10;
        g.appendChild(createSVG("line", { x1: x, y1: 0, x2: x, y2: ch, stroke: "#e5e7eb", "stroke-width": 1 }));
        g.appendChild(createSVG("line", { x1: 0, y1: y, x2: cw, y2: y, stroke: "#e5e7eb", "stroke-width": 1 }));
    }

    // Draw filled area under curve
    let areaPath = `M 0,${ch} `;
    gapData.forEach(d => {
        const x = d.rho * cw;
        const y = (1 - d.gap / maxGap) * ch;
        areaPath += `L ${x},${y} `;
    });
    areaPath += `L ${cw},${ch} Z`;

    g.appendChild(createSVG("path", {
        d: areaPath,
        fill: "#f59e0b",
        "fill-opacity": 0.2
    }));

    // Draw curve
    let curvePath = "";
    gapData.forEach((d, i) => {
        const x = d.rho * cw;
        const y = (1 - d.gap / maxGap) * ch;
        curvePath += (i === 0 ? "M" : "L") + x + "," + y + " ";
    });

    g.appendChild(createSVG("path", {
        d: curvePath,
        fill: "none",
        stroke: "#f59e0b",
        "stroke-width": 3,
        "stroke-linecap": "round"
    }));

    // Mark current position
    const currentGap = (1 - rho) - randomWordsBound(rho, q);
    const cx = rho * cw;
    const cy = (1 - currentGap / maxGap) * ch;

    g.appendChild(createSVG("circle", {
        cx, cy, r: 7,
        fill: "#ec4899",
        stroke: "#ffffff",
        "stroke-width": 2.5
    }));

    // Axes
    g.appendChild(createSVG("line", {
        x1: 0, y1: ch, x2: cw, y2: ch,
        stroke: "#1f2937", "stroke-width": 2.5
    }));
    g.appendChild(createSVG("line", {
        x1: 0, y1: 0, x2: 0, y2: ch,
        stroke: "#1f2937", "stroke-width": 2.5
    }));

    // X-axis labels
    for (let i = 0; i <= 10; i++) {
        const val = i / 10;
        const x = val * cw;

        g.appendChild(createSVG("line", {
            x1: x, y1: ch, x2: x, y2: ch + 5,
            stroke: "#1f2937", "stroke-width": 1.5
        }));
        const xt = createSVG("text", {
            x, y: ch + 20,
            "text-anchor": "middle",
            "font-size": 11,
            fill: "#4b5563",
            class: "axis-label"
        });
        xt.textContent = val.toFixed(1);
        g.appendChild(xt);
    }

    // Y-axis labels
    for (let i = 0; i <= 5; i++) {
        const val = (i / 5) * maxGap;
        const y = ch - (i / 5) * ch;

        g.appendChild(createSVG("line", {
            x1: 0, y1: y, x2: -5, y2: y,
            stroke: "#1f2937", "stroke-width": 1.5
        }));
        const yt = createSVG("text", {
            x: -10, y: y + 4,
            "text-anchor": "end",
            "font-size": 10,
            fill: "#4b5563",
            class: "axis-label"
        });
        yt.textContent = val.toExponential(2);
        g.appendChild(yt);
    }

    // Axis titles
    const xLabel = createSVG("text", {
        x: cw / 2,
        y: ch + 45,
        "text-anchor": "middle",
        "font-size": 14,
        "font-weight": "bold",
        fill: "#1f2937",
        class: "axis-title"
    });
    xLabel.textContent = "rho (Code Rate)";
    g.appendChild(xLabel);

    const yLabel = createSVG("text", {
        x: -ch / 2,
        y: -48,
        "text-anchor": "middle",
        "font-size": 14,
        "font-weight": "bold",
        fill: "#1f2937",
        transform: "rotate(-90)",
        class: "axis-title"
    });
    yLabel.textContent = "Gap: (1-rho) - Random Words";
    g.appendChild(yLabel);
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
    for (let i = 0; i <= 150; i++) {
        const t = s + (e - s) * (i / 150);
        const x = ((t - s) / (e - s)) * w;
        const y = (1 - f(t)) * h;
        p += (i === 0 ? "M" : "L") + x + "," + y + " ";
    }
    return p;
}

function drawAxes(g, w, h) {
    g.appendChild(createSVG("line", {
        x1: 0, y1: h, x2: w, y2: h,
        stroke: "#1f2937", "stroke-width": 2.5
    }));
    g.appendChild(createSVG("line", {
        x1: 0, y1: 0, x2: 0, y2: h,
        stroke: "#1f2937", "stroke-width": 2.5
    }));

    for (let i = 0; i <= 10; i++) {
        const v = i / 10;
        const x = (i * w) / 10;
        const y = h - (i * h) / 10;

        g.appendChild(createSVG("line", {
            x1: x, y1: h, x2: x, y2: h + 5,
            stroke: "#1f2937", "stroke-width": 2
        }));
        const xt = createSVG("text", {
            x, y: h + 20,
            "text-anchor": "middle",
            "font-size": 11,
            fill: "#4b5563",
            class: "axis-label"
        });
        xt.textContent = v.toFixed(1);
        g.appendChild(xt);

        g.appendChild(createSVG("line", {
            x1: 0, y1: y, x2: -5, y2: y,
            stroke: "#1f2937", "stroke-width": 2
        }));
        const yt = createSVG("text", {
            x: -10, y: y + 4,
            "text-anchor": "end",
            "font-size": 11,
            fill: "#4b5563",
            class: "axis-label"
        });
        yt.textContent = v.toFixed(1);
        g.appendChild(yt);
    }
}

function drawLabels(g, w, h, xl, yl) {
    const x = createSVG("text", {
        x: w / 2,
        y: h + 45,
        "text-anchor": "middle",
        fill: "#1f2937",
        "font-size": 14,
        "font-weight": "600",
        class: "axis-title"
    });
    x.textContent = xl;
    g.appendChild(x);

    const y = createSVG("text", {
        x: -h / 2,
        y: -42,
        "text-anchor": "middle",
        fill: "#1f2937",
        "font-size": 14,
        "font-weight": "600",
        transform: "rotate(-90)",
        class: "axis-title"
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
        randomWords: document.getElementById("random-words-value"),
        capacityGap: document.getElementById("capacity-gap-value")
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
            if (themeToggle) themeToggle.textContent = "☀️ Light Mode";
        } else {
            body.classList.remove("dark-theme");
            if (themeToggle) themeToggle.textContent = "🌙 Dark Mode";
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