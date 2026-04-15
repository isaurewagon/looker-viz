// ─────────────────────────────────────────────────────────────────────────────
// Custom Visualization Looker — Instagram Usage vs Mental Health
// Traduit depuis Python/Matplotlib → D3.js v7
//
// COLONNES ATTENDUES (à adapter selon tes noms dans Looker) :
//   • heures_usage      → axe X
//   • sante_mentale     → axe Y
//   • score_addiction   → couleur + taille des points
// ─────────────────────────────────────────────────────────────────────────────

looker.plugins.visualizations.add({

  options: {
    jitter_amount: {
      type: "number",
      label: "Intensité du jitter (Y)",
      default: 0.15,
      section: "Affichage",
      order: 1
    },
    point_size_multiplier: {
      type: "number",
      label: "Multiplicateur taille des points",
      default: 15,
      section: "Affichage",
      order: 2
    },
    point_opacity: {
      type: "number",
      label: "Opacité des points (0–1)",
      default: 0.8,
      section: "Affichage",
      order: 3
    }
  },

  create: function (element, config) {
    const script = document.createElement("script");
    script.src = "https://cdnjs.cloudflare.com/ajax/libs/d3/7.9.0/d3.min.js";
    script.onload = () => { this._d3ready = true; };
    document.head.appendChild(script);

    element.innerHTML = `
      <style>
        #ig-scatter-container {
          font-family: sans-serif;
          background: white;
          width: 100%;
          height: 100%;
        }
        #ig-scatter-container .axis text { fill: #333; font-size: 12px; }
        #ig-scatter-container .axis line,
        #ig-scatter-container .axis path { stroke: #ccc; }
        #ig-scatter-container .grid line { stroke: #ddd; stroke-dasharray: 4 4; }
        #ig-scatter-container .grid path { stroke: none; }
        #ig-tooltip {
          position: absolute;
          background: rgba(0,0,0,0.75);
          color: white;
          padding: 8px 12px;
          border-radius: 6px;
          font-size: 12px;
          pointer-events: none;
          opacity: 0;
          transition: opacity 0.15s;
          white-space: nowrap;
          z-index: 999;
        }
      </style>
      <div id="ig-scatter-container"></div>
      <div id="ig-tooltip"></div>
    `;

    this._container = element.querySelector("#ig-scatter-container");
    this._tooltip   = element.querySelector("#ig-tooltip");
  },

  updateAsync: function (data, element, config, queryResponse, details, done) {
    if (!window.d3 || !this._d3ready) {
      setTimeout(() => this.updateAsync(data, element, config, queryResponse, details, done), 200);
      return;
    }

    const d3        = window.d3;
    const container = this._container;
    const tooltip   = this._tooltip;

    const KEY_X = "analysis_2_basic_view.heures_usage";
    const KEY_Y = "analysis_2_basic_view.sante_mentale";
    const KEY_C = "analysis_2_basic_view.score_addiction";

    if (!data[0] || !(KEY_X in data[0])) {
      container.innerHTML = `<p style="color:red;padding:16px">
        ⚠️ Colonnes introuvables. Vérifie que ton Explore expose la vue<br>
        <b>analysis_2_basic_view</b> avec les champs :<br>
        heures_usage, sante_mentale, score_addiction</p>`;
      done();
      return;
    }

    const jitter  = config.jitter_amount ?? 0.15;
    const sizeMul = config.point_size_multiplier ?? 15;
    const opacity = config.point_opacity ?? 0.8;

    function seededRand(seed) {
      let s = seed;
      return function () {
        s = (s * 9301 + 49297) % 233280;
        return s / 233280;
      };
    }
    const rand = seededRand(42);

    const parsed = data.map((row, i) => ({
      x:         +row[KEY_X].value,
      y_raw:     +row[KEY_Y].value,
      y:         +row[KEY_Y].value + (rand() * 2 - 1) * jitter,
      addiction: +row[KEY_C].value,
      index:     i
    })).filter(d => !isNaN(d.x) && !isNaN(d.y) && !isNaN(d.addiction));

    container.innerHTML = "";
    const totalW = container.clientWidth  || 700;
    const totalH = container.clientHeight || 420;
    const margin = { top: 50, right: 120, bottom: 60, left: 60 };
    const width  = totalW - margin.left - margin.right;
    const height = totalH - margin.top  - margin.bottom;

    const svg = d3.select(container)
      .append("svg")
        .attr("width",  totalW)
        .attr("height", totalH)
      .append("g")
        .attr("transform", `translate(${margin.left},${margin.top})`);

    const xScale = d3.scaleLinear()
      .domain([0, d3.max(parsed, d => d.x) * 1.05])
      .range([0, width]);

    const yScale = d3.scaleLinear()
      .domain([3.5, 8.5])
      .range([height, 0]);

    const addMin = d3.min(parsed, d => d.addiction);
    const addMax = d3.max(parsed, d => d.addiction);

    const colorScale = d3.scaleSequential()
      .domain([addMin, addMax])
      .interpolator(d3.interpolateRgbBasis([
        "#FFDC80", "#F77737", "#E1306C", "#833AB4"
      ]));

    const sizeScale = d3.scaleLinear()
      .domain([addMin, addMax])
      .range([sizeMul * 0.5, sizeMul * 2]);

    svg.append("g").attr("class", "grid")
      .attr("transform", `translate(0,${height})`)
      .call(d3.axisBottom(xScale).tickSize(-height).tickFormat(""));

    svg.append("g").attr("class", "grid")
      .call(d3.axisLeft(yScale).tickValues([4,5,6,7,8]).tickSize(-width).tickFormat(""));

    svg.append("g").attr("class", "axis")
      .attr("transform", `translate(0,${height})`)
      .call(d3.axisBottom(xScale));

    svg.append("g").attr("class", "axis")
      .call(d3.axisLeft(yScale).tickValues([4,5,6,7,8]));

    svg.append("text")
      .attr("x", width / 2).attr("y", height + 45)
      .attr("text-anchor", "middle")
      .attr("fill", "#333").attr("font-size", "13px")
      .text("Daily Usage Hours");

    svg.append("text")
      .attr("transform", "rotate(-90)")
      .attr("x", -height / 2).attr("y", -45)
      .attr("text-anchor", "middle")
      .attr("fill", "#333").attr("font-size", "13px")
      .text("Mental Health Score");

    svg.append("text")
      .attr("x", width / 2).attr("y", -20)
      .attr("text-anchor", "middle")
      .attr("fill", "#111").attr("font-size", "15px").attr("font-weight", "bold")
      .text("Instagram Usage vs Mental Health");

    svg.append("text")
      .attr("x", width / 2).attr("y", -5)
      .attr("text-anchor", "middle")
      .attr("fill", "#666").attr("font-size", "11px")
      .text("taille & couleur = score d'addiction");

    svg.selectAll("circle")
      .data(parsed)
      .join("circle")
        .attr("cx", d => xScale(d.x))
        .attr("cy", d => yScale(d.y))
        .attr("r",  d => Math.sqrt(sizeScale(d.addiction) / Math.PI))
        .attr("fill",   d => colorScale(d.addiction))
        .attr("stroke", "white")
        .attr("stroke-width", 0.6)
        .attr("opacity", opacity)
        .on("mouseover", function (event, d) {
          d3.select(this).attr("stroke-width", 2).attr("stroke", "#333");
          tooltip.style.opacity = 1;
          tooltip.innerHTML =
            `<b>Heures/jour :</b> ${d.x.toFixed(1)}<br>
             <b>Santé mentale :</b> ${d.y_raw.toFixed(1)}<br>
             <b>Addiction :</b> ${d.addiction.toFixed(1)}`;
        })
        .on("mousemove", function (event) {
          const rect = element.getBoundingClientRect();
          tooltip.style.left = (event.clientX - rect.left + 12) + "px";
          tooltip.style.top  = (event.clientY - rect.top  - 10) + "px";
        })
        .on("mouseout", function () {
          d3.select(this).attr("stroke-width", 0.6).attr("stroke", "white");
          tooltip.style.opacity = 0;
        });

    const cbX   = width + 20;
    const cbH   = height * 0.6;
    const cbY   = (height - cbH) / 2;
    const cbW   = 14;
    const steps = 50;

    const defs = svg.append("defs");
    const grad = defs.append("linearGradient")
      .attr("id", "ig-colorbar-grad")
      .attr("x1", "0%").attr("y1", "100%")
      .attr("x2", "0%").attr("y2", "0%");

    d3.range(steps + 1).forEach(i => {
      grad.append("stop")
        .attr("offset", `${(i / steps) * 100}%`)
        .attr("stop-color", colorScale(addMin + (addMax - addMin) * (i / steps)));
    });

    svg.append("rect")
      .attr("x", cbX).attr("y", cbY)
      .attr("width", cbW).attr("height", cbH)
      .attr("fill", "url(#ig-colorbar-grad)")
      .attr("rx", 3);

    const cbScale = d3.scaleLinear()
      .domain([addMin, addMax])
      .range([cbY + cbH, cbY]);

    svg.append("g")
      .attr("transform", `translate(${cbX + cbW}, 0)`)
      .call(d3.axisRight(cbScale).ticks(5).tickSize(4))
      .select(".domain").remove();

    svg.append("text")
      .attr("x", cbX + cbW / 2).attr("y", cbY - 10)
      .attr("text-anchor", "middle")
      .attr("fill", "#333").attr("font-size", "11px")
      .text("Addiction");

    done();
  }
});
