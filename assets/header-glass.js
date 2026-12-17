"use strict";

// Rounded-edge refraction adapted from millkivey's MIT-licensed minimal example:
// https://github.com/millkivey/liquid-glass/blob/b707f7e5c877f9b871b76874a35d83ed52630fe9/docs/learn/minimal.html
// Attribution and terms: licenses/millkivey-liquid-glass.txt
(() => {
    // Safari and Firefox paint the CSS glass layer. SVG-URL backdrop sampling is a Blink enhancement.
    if (!/Chrome\//.test(navigator.userAgent) ||
        !CSS.supports("backdrop-filter", 'url("#header-glass")') ||
        !("ResizeObserver" in window)) return;

    const canvas = document.createElement("canvas");
    const pen = canvas.getContext("2d");
    if (!pen) return;

    const namespace = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(namespace, "svg");
    svg.classList.add("header-glass-defs");
    svg.setAttribute("width", "0");
    svg.setAttribute("height", "0");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    const defs = document.createElementNS(namespace, "defs");
    svg.append(defs);
    document.body.append(svg);

    // Light bends along a convex bevel; the flat centre is a neutral displacement.
    const glassHeight = (t) => (1 - (1 - Math.min(t, 1)) ** 4) ** 0.25;

    function bend(depth, edge) {
        const t = depth / edge;
        if (t >= 1) return 0;
        const thickness = 11, gap = 8, index = 1.5;
        const slope = (glassHeight(t + 0.01) - glassHeight(t)) / 0.01 * thickness / edge;
        const a = Math.atan(slope);
        const b = Math.asin(Math.sin(a) / index);
        return (glassHeight(t) * thickness + gap) * Math.tan(a - b);
    }

    function roundedMap(width, height, radius) {
        // Supersized text and unusual zoom levels cannot allocate an unbounded texture.
        const w = Math.min(width, 640);
        const h = Math.min(height, 240);
        canvas.width = w;
        canvas.height = h;
        const image = pen.createImageData(w, h);
        const edge = Math.max(1, Math.min(radius, 13));
        const steps = Math.ceil(edge * 16);
        const profile = Array.from({ length: steps + 1 }, (_, i) => bend(i / 16, edge));
        const peak = Math.max(...profile) || 1;
        for (let y = 0, i = 0; y < h; y++) {
            const cy = (y + 0.5) * height / h - height / 2;
            const dy = Math.max(Math.abs(cy) - height / 2 + radius, 0) * Math.sign(cy);
            for (let x = 0; x < w; x++, i += 4) {
                const cx = (x + 0.5) * width / w - width / 2;
                const dx = Math.max(Math.abs(cx) - width / 2 + radius, 0) * Math.sign(cx);
                const length = Math.hypot(dx, dy);
                const at = Math.min(steps, Math.max(0, radius - length) * 16);
                const low = Math.floor(at);
                const distance = profile[low] + ((profile[low + 1] ?? 0) - profile[low]) * (at - low);
                const magnitude = length ? 127 * distance / (length * peak) : 0;
                image.data[i] = 128 - dx * magnitude;
                image.data[i + 1] = 128 - dy * magnitude;
                image.data[i + 3] = 255;
            }
        }
        pen.putImageData(image, 0, 0);
        return { url: canvas.toDataURL(), scale: 2 * peak };
    }

    for (const [i, surface] of [...document.querySelectorAll(".header-controls .journal-switch, .header-controls .tabs")].entries()) {
        const name = `header-refraction-${i}`;
        const filter = document.createElementNS(namespace, "filter");
        filter.id = name;
        filter.setAttribute("filterUnits", "userSpaceOnUse");
        filter.setAttribute("color-interpolation-filters", "sRGB");
        filter.setAttribute("x", "0");
        filter.setAttribute("y", "0");
        const map = document.createElementNS(namespace, "feImage");
        map.setAttribute("result", "map");
        map.setAttribute("preserveAspectRatio", "none");
        const move = document.createElementNS(namespace, "feDisplacementMap");
        move.setAttribute("in", "SourceGraphic");
        move.setAttribute("in2", "map");
        move.setAttribute("xChannelSelector", "R");
        move.setAttribute("yChannelSelector", "G");
        filter.append(map, move);
        defs.append(filter);

        let previous = "";
        new ResizeObserver(() => {
            const box = surface.getBoundingClientRect();
            const width = Math.ceil(box.width);
            const height = Math.ceil(box.height);
            if (!width || !height) return;
            const radius = Math.min(parseFloat(getComputedStyle(surface).borderTopLeftRadius) || 0, width / 2, height / 2);
            const key = `${width}:${height}:${radius}`;
            if (key === previous) return;
            const { url, scale } = roundedMap(width, height, radius);
            for (const node of [filter, map]) {
                node.setAttribute("width", width);
                node.setAttribute("height", height);
            }
            map.setAttribute("href", url);
            move.setAttribute("scale", scale);
            surface.style.setProperty("--header-optics", `url("#${name}") saturate(115%)`);
            previous = key;
        }).observe(surface, { box: "border-box" });
    }
})();
