// Spiral Text Effect (p5.js)
let baseMessage = "TAKEYABUYAKETA";
let message = baseMessage;

let densitySlider, speedSlider, weightSlider, ribbonWeightSlider, spacingSlider, waveSlider, waveFreqSlider;
let textInput;

let bgPicker;
let text1Picker, ribbon1Picker;
let text2Picker, ribbon2Picker;

let smoothness = 20;
let yOffset = 0;
let textVerticalAlign = 0.1;

let charSpacingFactor;

// p5.js instance mode
const spiralSketch = (p) => {
    p.setup = function () {
        const canvas = p.createCanvas(p.windowWidth, p.windowHeight);
        canvas.parent('p5-container');
        p.textAlign(p.CENTER, p.CENTER);
        p.strokeCap(p.ROUND);
        p.strokeJoin(p.ROUND);

        // Note: UI controls are created in main.js
    };

    p.draw = function () {
        // Get values from global sliders/pickers (set by main.js)
        if (!window.spiralControls) return;

        const controls = window.spiralControls;
        let bgColor = controls.bgColor || '#FFFF00';
        let tColor1 = controls.textColor1 || '#0000FF';
        let rColor1 = controls.ribbonColor1 || '#FFFFFF';
        let tColor2 = controls.textColor2 || '#FFFFFF';
        let rColor2 = controls.ribbonColor2 || '#0000FF';
        let rotationSpeed = controls.speed || 0.015;
        let textWeight = controls.weight || 400;
        let ribbonWeight = controls.ribbonWeight || 1.28;
        charSpacingFactor = controls.spacing || 1.4;
        let waveStrength = controls.waveStrength || 0.0;
        let waveFreq = controls.waveFreq || 3;
        message = controls.text || baseMessage;

        p.textFont('Noto Sans JP');
        p.background(bgColor);
        p.translate(p.width / 2, p.height / 2 + yOffset);

        let spiralDensity = controls.density || 2.1;

        // Calculate key points
        let keyPoints = [];
        let r = p.width * 0.95;
        let theta = p.frameCount * rotationSpeed;
        let strIndex = 0;
        let currentIteration = 0;

        while (r > 2) {
            let charIndexInMessage = strIndex % message.length;
            let char = message[charIndexInMessage];

            if (charIndexInMessage === 0 && strIndex !== 0) {
                currentIteration++;
            }

            let fontSize = p.map(r, 0, p.width, 0, 180);

            p.drawingContext.font = `${textWeight} ${fontSize}px 'Noto Sans JP'`;

            let charWidth = p.textWidth(char);
            if (charWidth < 0.5) charWidth = 0.5;

            let angleForChar = (charWidth * charSpacingFactor) / r;

            let effectiveR = r;
            if (waveStrength > 0) {
                let wave1 = p.sin(theta * waveFreq + p.frameCount * 0.05);
                let wave2 = p.cos(theta * (waveFreq * 1.6) - p.frameCount * 0.03);

                let amplitude = r * 0.1 * waveStrength;
                effectiveR += (wave1 + wave2 * 0.6) * amplitude;
            }

            keyPoints.push({
                r: effectiveR,
                theta: theta,
                char: char,
                fontSize: fontSize,
                iteration: currentIteration
            });

            theta -= angleForChar;

            let radiusDrop = (spiralDensity * (fontSize / 50) * 50) * (angleForChar / p.TWO_PI);
            r -= radiusDrop * 1.0;

            strIndex++;
            if (strIndex > 8000) break;
        }

        // Generate smooth ribbon data
        let smoothData = [];

        for (let i = 0; i < keyPoints.length - 1; i++) {
            let curr = keyPoints[i];
            let next = keyPoints[i + 1];

            let isBoundary = (curr.iteration !== next.iteration);
            let steps = smoothness;

            for (let j = 0; j <= steps; j++) {
                let t = j / steps;
                let processPoints = [];

                if (isBoundary && j === Math.floor(steps / 2)) {
                    processPoints.push({ t: 0.5, iter: curr.iteration });
                    processPoints.push({ t: 0.5, iter: next.iteration });
                } else {
                    let iter = curr.iteration;
                    if (isBoundary && t > 0.5) iter = next.iteration;
                    if (!(isBoundary && t === 0.5)) {
                        processPoints.push({ t: t, iter: iter });
                    }
                }

                for (let pt of processPoints) {
                    let ptt = pt.t;
                    let r_interp = p.lerp(curr.r, next.r, ptt);
                    let theta_interp = p.lerp(curr.theta, next.theta, ptt);
                    let size_interp = p.lerp(curr.fontSize, next.fontSize, ptt);

                    let x = r_interp * p.cos(theta_interp);
                    let y = r_interp * p.sin(theta_interp);
                    let angle = theta_interp + p.PI / 2;

                    let ribbonHeight = size_interp * ribbonWeight;

                    let px = p.cos(angle - p.PI / 2) * (ribbonHeight / 2);
                    let py = p.sin(angle - p.PI / 2) * (ribbonHeight / 2);

                    smoothData.push({
                        x: x, y: y,
                        topX: x + px, topY: y + py,
                        bottomX: x - px, bottomY: y - py,
                        fontSize: size_interp,
                        angle: angle,
                        drawChar: (j === 0 && ptt === 0) ? curr.char : null,
                        iteration: pt.iter,
                        textIteration: curr.iteration,
                        isSpace: (curr.char === ' ' || curr.char === '　')
                    });
                }
            }
        }

        // Draw
        if (keyPoints.length > 0) {
            let lastPoint = smoothData[smoothData.length - 1] || keyPoints[keyPoints.length - 1];
            let capSize = (lastPoint.fontSize * Math.max(ribbonWeight, 0.1)) + 4;
            let isLastEven = (lastPoint.iteration % 2 === 0);
            let capColor = isLastEven ? tColor1 : tColor2;
            p.noStroke();
            p.fill(capColor);
            p.ellipse(0, 0, capSize, capSize);
        }

        let batchRibbons = [];
        let batchTexts = [];
        let currentBatchIteration = -1;

        for (let i = smoothData.length - 2; i >= 0; i--) {
            let p1 = smoothData[i];
            let p2 = smoothData[i + 1];

            let batchKey = p2.iteration;

            if (batchKey !== currentBatchIteration) {
                drawCurrentBatch(p, batchRibbons, batchTexts, currentBatchIteration, tColor1, rColor1, tColor2, rColor2, textWeight, ribbonWeight);
                batchRibbons = [];
                batchTexts = [];
                currentBatchIteration = batchKey;
            }

            let distSq = (p1.x - p2.x) ** 2 + (p1.y - p2.y) ** 2;
            if (distSq > 0.0001) {
                batchRibbons.push({ p1, p2 });
            }

            if (p1.drawChar) {
                batchTexts.push(p1);
            }

            if (i === 0) {
                drawCurrentBatch(p, batchRibbons, batchTexts, currentBatchIteration, tColor1, rColor1, tColor2, rColor2, textWeight, ribbonWeight);
            }
        }
    };

    function drawCurrentBatch(p, ribbons, texts, iter, tColor1, rColor1, tColor2, rColor2, weight, ribbonWeight) {
        if (ribbons.length === 0) return;
        let isEven = (iter % 2 === 0);
        let tColor = isEven ? tColor1 : tColor2;
        let rColor = isEven ? rColor1 : rColor2;
        renderBatch(p, ribbons, texts, rColor, tColor, weight, ribbonWeight);
    }

    function renderBatch(p, ribbons, texts, rColor, tColor, weight, ribbonWeight) {
        if (ribbons.length === 0) return;

        // Ribbon
        if (ribbonWeight > 0.01) {
            p.noStroke();
            p.fill(rColor);
            p.beginShape(p.QUADS);
            for (let item of ribbons) {
                let p1 = item.p1;
                let p2 = item.p2;
                p.vertex(p1.topX, p1.topY);
                p.vertex(p2.topX, p2.topY);
                p.vertex(p2.bottomX, p2.bottomY);
                p.vertex(p1.bottomX, p1.bottomY);
            }
            p.endShape();
        }

        // Border
        if (ribbonWeight > 0.01) {
            p.noStroke();
            p.fill(tColor);

            let lw = Math.max(ribbons[0].p1.fontSize * 0.04, 0.5);

            p.beginShape(p.QUADS);
            for (let i = 0; i < ribbons.length; i++) {
                if (i >= ribbons.length) break;

                let item = ribbons[i];
                let p1 = item.p1;
                let p2 = item.p2;

                let p1_expand = p1.fontSize * ribbonWeight / 2 + lw / 2;
                let p2_expand = p2.fontSize * ribbonWeight / 2 + lw / 2;

                let p1_top_outerX = p1.x + p.cos(p1.angle - p.PI / 2) * p1_expand;
                let p1_top_outerY = p1.y + p.sin(p1.angle - p.PI / 2) * p1_expand;
                let p2_top_outerX = p2.x + p.cos(p2.angle - p.PI / 2) * p2_expand;
                let p2_top_outerY = p2.y + p.sin(p2.angle - p.PI / 2) * p2_expand;

                let p1_bottom_outerX = p1.x - p.cos(p1.angle - p.PI / 2) * p1_expand;
                let p1_bottom_outerY = p1.y - p.sin(p1.angle - p.PI / 2) * p1_expand;
                let p2_bottom_outerX = p2.x - p.cos(p2.angle - p.PI / 2) * p2_expand;
                let p2_bottom_outerY = p2.y - p.sin(p2.angle - p.PI / 2) * p2_expand;

                p.vertex(p1_top_outerX, p1_top_outerY);
                p.vertex(p2_top_outerX, p2_top_outerY);
                p.vertex(p2.topX, p2.topY);
                p.vertex(p1.topX, p1.topY);

                p.vertex(p1.bottomX, p1.bottomY);
                p.vertex(p2.bottomX, p2.bottomY);
                p.vertex(p2_bottom_outerX, p2_bottom_outerY);
                p.vertex(p1_bottom_outerX, p1_bottom_outerY);
            }
            p.endShape();
        }

        // Text
        for (let txt of texts) {
            if (txt.fontSize > 0.5) {
                p.noStroke();
                p.fill(tColor);

                p.push();
                p.translate(txt.x, txt.y);
                p.rotate(txt.angle);

                p.drawingContext.font = `${weight} ${txt.fontSize}px 'Noto Sans JP'`;

                p.text(txt.drawChar, 0, txt.fontSize * textVerticalAlign);
                p.pop();
            }
        }
    }

    p.windowResized = function () {
        p.resizeCanvas(p.windowWidth, p.windowHeight);
    };
};

// Export for use in main.js
if (typeof module !== 'undefined' && module.exports) {
    module.exports = spiralSketch;
}
