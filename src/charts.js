import Chart from "chart.js/auto";

// Chart.js 图表主题（暗色）：统一网格/字体/tooltip，并用渐变填充提升质感
// 说明：updateCharts 使用 update("none") 保持高频刷新性能；初次渲染仍保留短动画

const CHART_THEME = {
  text: "rgba(255, 255, 255, 0.88)",
  grid: "rgba(255, 255, 255, 0.08)",
  tooltipBg: "rgba(12, 12, 14, 0.92)",
};

function clampPercent(v) {
  const n = Number(v);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(100, n));
}

function createAreaGradient(ctx, area, topRgba, bottomRgba) {
  const g = ctx.createLinearGradient(0, area.top, 0, area.bottom);
  g.addColorStop(0, topRgba);
  g.addColorStop(1, bottomRgba);
  return g;
}

function scriptableAreaFill(topRgba, bottomRgba) {
  return (context) => {
    const chart = context.chart;
    const area = chart?.chartArea;
    if (!area) return "rgba(0,0,0,0)";
    return createAreaGradient(chart.ctx, area, topRgba, bottomRgba);
  };
}

function buildBaseLineOptions(accentHex) {
 return {
 responsive: true,
 maintainAspectRatio: false,
 normalized: true,
 animation: {
 duration: 300,
 easing: "easeOutQuart",
 },
 interaction: {
 mode: "index",
 intersect: false,
 },
 plugins: {
 legend: {
 display: false, // 迷你图表隐藏图例
 },
tooltip: {
        backgroundColor: CHART_THEME.tooltipBg,
        titleColor: "rgba(255,255,255,0.92)",
        bodyColor: "rgba(255,255,255,0.92)",
        borderColor: accentHex,
        borderWidth: 1,
        displayColors: false,
        padding: 4,
        cornerRadius: 4,
        caretSize: 3,
 callbacks: {
 label: (ctx) => {
 const y = ctx?.parsed?.y;
 const val = Number.isFinite(y) ? Math.round(y) : 0;
 return `${val}%`;
 },
 },
 },
 },
    layout: {
        padding: { left: 0, right: 0, top: 0, bottom: 0 },
    },
 scales: {
 x: {
 display: false,
 grid: { display: false },
 },
 y: {
 beginAtZero: true,
 max: 100,
 grid: {
 color: CHART_THEME.grid,
 drawBorder: false,
 },
 ticks: {
 color: CHART_THEME.text,
 font: { size: 8 },
 stepSize: 50,
 callback: (v) => `${v}%`,
 },
 },
 },
 elements: {
 line: {
 borderCapStyle: "round",
 borderJoinStyle: "round",
 },
 point: {
 radius: 0,
 hoverRadius: 3,
 hitRadius: 8,
 },
 },
 };
}

/**
 * 系统监控图表管理器
 */
class SystemCharts {
  constructor() {
    this.cpuChart = null;
    this.memoryChart = null;
    this.chartDataPoints = 30; // 图表中显示的数据点数量
    this.cpuData = new Array(this.chartDataPoints).fill(0);
    this.memoryData = new Array(this.chartDataPoints).fill(0);
    this.labels = new Array(this.chartDataPoints).fill("");
  }

  /**
   * 初始化所有图表
   */
  initCharts() {
    this.initCpuChart();
    this.initMemoryChart();
  }

  /**
   * 初始化CPU使用率图表
   */
 initCpuChart() {
 const ctx = document.getElementById("cpu-chart").getContext("2d");
 this.cpuChart = new Chart(ctx, {
 type: "line",
 data: {
 labels: this.labels,
 datasets: [
 {
 label: "CPU",
 data: this.cpuData,
 borderColor: "#FFC131",
 backgroundColor: scriptableAreaFill(
 "rgba(255, 193, 49, 0.30)",
 "rgba(255, 193, 49, 0.00)"
 ),
        borderWidth: 1,
 tension: 0.35,
 cubicInterpolationMode: "monotone",
 fill: true,
 pointBackgroundColor: "#FFC131",
 pointBorderColor: "rgba(255,255,255,0.9)",
 pointBorderWidth: 1,
 },
 ],
 },
 options: {
 ...buildBaseLineOptions("#FFC131"),
 },
 });
 }

  /**
   * 初始化内存使用率图表
   */
 initMemoryChart() {
 const ctx = document.getElementById("memory-chart").getContext("2d");
 this.memoryChart = new Chart(ctx, {
 type: "line",
 data: {
 labels: this.labels,
 datasets: [
 {
 label: "内存",
 data: this.memoryData,
 borderColor: "#DE8F4A",
 backgroundColor: scriptableAreaFill(
 "rgba(222, 143, 74, 0.28)",
 "rgba(222, 143, 74, 0.00)"
 ),
        borderWidth: 1,
 tension: 0.35,
 cubicInterpolationMode: "monotone",
 fill: true,
 pointBackgroundColor: "#DE8F4A",
 pointBorderColor: "rgba(255,255,255,0.9)",
 pointBorderWidth: 1,
 },
 ],
 },
 options: {
 ...buildBaseLineOptions("#DE8F4A"),
 },
 });
 }

  /**
   * 更新图表数据
   * @param {number} cpuUsage - CPU使用率
   * @param {number} memoryUsage - 内存使用率
   */
  updateCharts(cpuUsage, memoryUsage) {
    // CPU
    this.cpuData.shift();
    this.cpuData.push(clampPercent(cpuUsage));
    this.cpuChart.update("none"); // 'none'

    this.memoryData.shift();
    this.memoryData.push(clampPercent(memoryUsage));
    this.memoryChart.update("none");
  }

  /**
   * 销毁所有图表
   */
  destroyCharts() {
    if (this.cpuChart) {
      this.cpuChart.destroy();
      this.cpuChart = null;
    }

    if (this.memoryChart) {
      this.memoryChart.destroy();
      this.memoryChart = null;
    }
  }
}

// 创建并导出图表管理器实例
export const systemCharts = new SystemCharts();
