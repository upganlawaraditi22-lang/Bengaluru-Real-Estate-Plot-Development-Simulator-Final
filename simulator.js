// ── CONSTANTS ─────────────────────────────────────────────────────────
const PRICE_PER_SQFT = { 500: 4800, 1000: 4200, 1500: 3900 };
const PLOT_SIZES     = [500, 1000, 1500];
const SIZE_SIDE      = { 500: 22, 1000: 32, 1500: 39 };
const SQFT_TO_M      = 0.3048;
const OVERHEAD_RATIO = 0.30;
const COLORS         = { 500: '#4A90D9', 1000: '#2ECC9A', 1500: '#E8714A' };
const ACCENT_COLORS  = {
  plots:    '#4A90D9',
  revenue:  '#4A90D9',
  roadCost: '#E8714A',
  overhead: '#E6B43C',
  profit:   '#2ECC9A',
};

// ── ALGORITHMS ────────────────────────────────────────────────────────

function allocatePlots(totalLand, openRatio) {
  const buildable = Math.floor(totalLand * (1 - openRatio));
  const ranked    = [...PLOT_SIZES].sort((a, b) => PRICE_PER_SQFT[b] - PRICE_PER_SQFT[a]);
  const alloc     = {};
  let remaining   = buildable;
  for (const sz of ranked) {
    const count = Math.floor(remaining / sz);
    alloc[sz]   = count;
    remaining  -= count * sz;
  }
  return { alloc, leftover: remaining, buildable };
}

function buildLayout(alloc) {
  const plots   = [];
  let x = 0, y = 0, rowMaxH = 0;
  const GUTTER  = 5;
  const MAX_W   = 250;
  for (const sz of PLOT_SIZES) {
    const count = alloc[sz] || 0;
    const w     = SIZE_SIDE[sz];
    const h     = SIZE_SIDE[sz];
    for (let i = 0; i < count; i++) {
      if (x + w > MAX_W) { x = 0; y += rowMaxH + GUTTER; rowMaxH = 0; }
      plots.push({ x, y, w, h, size: sz });
      x += w + GUTTER;
      if (h > rowMaxH) rowMaxH = h;
    }
  }
  return plots;
}

function primMST(points) {
  const n      = points.length;
  if (n < 2)   return { cost: 0, edges: [], points };
  const inMST  = new Array(n).fill(false);
  const minDist= new Array(n).fill(Infinity);
  const parent = new Array(n).fill(-1);
  minDist[0]   = 0;
  let total    = 0;
  const edges  = [];
  for (let iter = 0; iter < n; iter++) {
    let u = -1;
    for (let i = 0; i < n; i++) {
      if (!inMST[i] && (u === -1 || minDist[i] < minDist[u])) u = i;
    }
    inMST[u] = true;
    total    += minDist[u];
    if (parent[u] !== -1) edges.push([parent[u], u]);
    for (let v = 0; v < n; v++) {
      if (!inMST[v]) {
        const dx = points[u][0] - points[v][0];
        const dy = points[u][1] - points[v][1];
        const d  = Math.sqrt(dx * dx + dy * dy);
        if (d < minDist[v]) { minDist[v] = d; parent[v] = u; }
      }
    }
  }
  return { cost: total, edges, points };
}

function runSim(totalLand, openRatio, roadCostPerM) {
  const { alloc, leftover, buildable } = allocatePlots(totalLand, openRatio);
  const plots    = buildLayout(alloc);
  if (!plots.length) return null;
  const centroids = plots.map(p => [p.x + p.w / 2, p.y + p.h / 2]);
  const mst       = primMST(centroids);
  const mstM      = mst.cost * SQFT_TO_M;
  const roadCost  = mstM * roadCostPerM;
  const revenue   = PLOT_SIZES.reduce((s, sz) => s + (alloc[sz] || 0) * sz * PRICE_PER_SQFT[sz], 0);
  const overhead  = revenue * OVERHEAD_RATIO;
  const totalCost = roadCost + overhead;
  const profit    = revenue - totalCost;
  const roi       = revenue > 0 ? (profit / revenue) * 100 : 0;
  const numPlots  = PLOT_SIZES.reduce((s, sz) => s + (alloc[sz] || 0), 0);
  return { alloc, plots, mst, mstM, roadCost, overhead, totalCost, revenue, profit, roi, numPlots, buildable, leftover };
}

// ── FORMATTING ────────────────────────────────────────────────────────

function fmtCr(v)  { return (v / 1e7).toFixed(2); }
function fmtNum(v) { return Math.round(v).toLocaleString('en-IN'); }

// ── CHART INSTANCE ────────────────────────────────────────────────────

let barChartInst = null;

// ── RENDER ────────────────────────────────────────────────────────────

function render() {
  const land = parseInt(document.getElementById('landSlider').value);
  const open = parseInt(document.getElementById('openSlider').value) / 100;
  const road = parseInt(document.getElementById('roadSlider').value);

  document.getElementById('landVal').textContent = fmtNum(land);
  document.getElementById('openVal').textContent  = Math.round(open * 100);
  document.getElementById('roadVal').textContent  = fmtNum(road);

  const r = runSim(land, open, road);
  if (!r) return;

  // ── Metrics
  document.getElementById('metrics').innerHTML = `
    <div class="metric-card" style="--accent-color: #4A90D9">
      <div class="metric-label">Total plots</div>
      <div class="metric-val">${r.numPlots}</div>
      <div class="metric-sub">${fmtNum(r.buildable)} sqft buildable</div>
    </div>
    <div class="metric-card" style="--accent-color: #4A90D9">
      <div class="metric-label">Revenue</div>
      <div class="metric-val">₹${fmtCr(r.revenue)} Cr</div>
      <div class="metric-sub">gross plot sales</div>
    </div>
    <div class="metric-card" style="--accent-color: #E6B43C">
      <div class="metric-label">Total cost</div>
      <div class="metric-val">₹${fmtCr(r.totalCost)} Cr</div>
      <div class="metric-sub">roads + overhead</div>
    </div>
    <div class="metric-card" style="--accent-color: ${r.profit >= 0 ? '#2ECC9A' : '#E8714A'}">
      <div class="metric-label">Net profit</div>
      <div class="metric-val" style="color: ${r.profit >= 0 ? '#2ECC9A' : '#E8714A'}">₹${fmtCr(r.profit)} Cr</div>
      <div class="metric-sub">after all costs</div>
    </div>
    <div class="metric-card" style="--accent-color: #2ECC9A">
      <div class="metric-label">ROI</div>
      <div class="metric-val">${Math.round(r.roi)}%</div>
      <div class="metric-sub">return on revenue</div>
    </div>
  `;

  // ── Allocation bars
  const totalAlloc = PLOT_SIZES.reduce((s, sz) => s + (r.alloc[sz] || 0) * sz, 0) || 1;
  document.getElementById('allocBars').innerHTML = PLOT_SIZES.map(sz => {
    const cnt = r.alloc[sz] || 0;
    const pct = Math.round((cnt * sz / totalAlloc) * 100);
    return `
      <div class="alloc-row">
        <span class="alloc-size-label">${sz} sqft</span>
        <div class="alloc-bar-wrap">
          <div class="alloc-bar" style="width:${pct}%; background:${COLORS[sz]}"></div>
        </div>
        <span class="alloc-count">${cnt}</span>
      </div>`;
  }).join('');

  // ── Layout canvas
  const canvas = document.getElementById('layoutCanvas');
  const ctx    = canvas.getContext('2d');
  const DPR    = window.devicePixelRatio || 1;
  const W      = canvas.parentElement.clientWidth - 40;
  const H      = 280;
  canvas.width  = W * DPR;
  canvas.height = H * DPR;
  canvas.style.width  = W + 'px';
  canvas.style.height = H + 'px';
  ctx.scale(DPR, DPR);

  const allX = r.plots.map(p => p.x + p.w);
  const allY = r.plots.map(p => p.y + p.h);
  const maxX = Math.max(...allX, 1);
  const maxY = Math.max(...allY, 1);
  const sc   = Math.min((W - 20) / maxX, (H - 20) / maxY);
  const ox   = (W - maxX * sc) / 2;
  const oy   = 10;

  ctx.clearRect(0, 0, W, H);

  // Draw MST road network
  ctx.strokeStyle = 'rgba(230,180,60,0.55)';
  ctx.lineWidth   = 1.5;
  for (const [a, b] of r.mst.edges) {
    const pa = r.mst.points[a];
    const pb = r.mst.points[b];
    ctx.beginPath();
    ctx.moveTo(ox + pa[0] * sc, oy + pa[1] * sc);
    ctx.lineTo(ox + pb[0] * sc, oy + pb[1] * sc);
    ctx.stroke();
  }

  // Draw plots
  for (const p of r.plots) {
    const px = ox + p.x * sc;
    const py = oy + p.y * sc;
    const pw = p.w * sc - 1.5;
    const ph = p.h * sc - 1.5;
    ctx.fillStyle   = COLORS[p.size] + 'BB';
    ctx.strokeStyle = COLORS[p.size];
    ctx.lineWidth   = 0.5;
    ctx.beginPath();
    ctx.roundRect(px, py, pw, ph, 2);
    ctx.fill();
    ctx.stroke();
  }

  // ── Bar chart
  const barData = {
    labels: ['Revenue', 'Road cost', 'Overhead', 'Net profit'],
    datasets: [{
      data: [
        parseFloat(fmtCr(r.revenue)),
        parseFloat(fmtCr(r.roadCost)),
        parseFloat(fmtCr(r.overhead)),
        parseFloat(fmtCr(r.profit))
      ],
      backgroundColor: [
        ACCENT_COLORS.revenue,
        ACCENT_COLORS.roadCost,
        ACCENT_COLORS.overhead,
        ACCENT_COLORS.profit,
      ],
      borderRadius: 5,
      borderSkipped: false,
    }]
  };

  const chartOptions = {
    responsive:          true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        callbacks: {
          label: ctx => ' ₹' + ctx.parsed.y.toFixed(2) + ' Cr'
        }
      }
    },
    scales: {
      x: {
        grid: { display: false },
        ticks: { color: '#8b92a8', font: { size: 11, family: "'DM Mono', monospace" } },
        border: { color: 'rgba(255,255,255,0.07)' }
      },
      y: {
        grid: { color: 'rgba(255,255,255,0.05)' },
        ticks: {
          color: '#8b92a8',
          font: { size: 11, family: "'DM Mono', monospace" },
          callback: v => '₹' + v + ' Cr'
        },
        border: { color: 'rgba(255,255,255,0.07)' }
      }
    }
  };

  if (barChartInst) {
    barChartInst.data    = barData;
    barChartInst.options = chartOptions;
    barChartInst.update();
  } else {
    barChartInst = new Chart(document.getElementById('barChart'), {
      type:    'bar',
      data:    barData,
      options: chartOptions,
    });
  }
}

// ── INIT ──────────────────────────────────────────────────────────────

document.getElementById('landSlider').addEventListener('input', render);
document.getElementById('openSlider').addEventListener('input', render);
document.getElementById('roadSlider').addEventListener('input', render);

render();
