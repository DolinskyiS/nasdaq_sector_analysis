
const D = DASHBOARD_DATA;
const sectorFilter = document.getElementById("sectorFilter");
const stockFilter = document.getElementById("stockFilter");

D.sectors.forEach(sector => {
  const option = document.createElement("option");
  option.value = sector;
  option.textContent = sector;
  sectorFilter.appendChild(option);
});

function avg(values) { return values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0; }
function visibleSectors() { return sectorFilter.value === "All" ? D.sectors : [sectorFilter.value]; }
function visibleCompanies() {
  return D.companyTable.filter(d => sectorFilter.value === "All" || d.sector === sectorFilter.value);
}
function sectorSeries(series) {
  const allowed = visibleSectors();
  return series.filter(s => allowed.includes(s.name));
}
function visibleScatter() {
  return D.scatterData.filter(d =>
    (sectorFilter.value === "All" || d.sector === sectorFilter.value) &&
    (stockFilter.value === "All" || d.name === stockFilter.value)
  );
}
function currentStockSymbols() { return visibleCompanies().map(d => d.symbol); }
function currentStockPriceSeries() {
  return D.stockPriceSeries
    .filter(s => currentStockSymbols().includes(s.symbol) && (stockFilter.value === "All" || s.symbol === stockFilter.value))
    .map(s => ({ name: s.symbol, data: s.data }));
}
function currentStockRangeSeries() {
  return D.stockRangeSeries
    .filter(s => currentStockSymbols().includes(s.symbol) && (stockFilter.value === "All" || s.symbol === stockFilter.value))
    .map(s => ({ name: s.symbol, data: s.data }));
}

function refreshStockFilter() {
  const old = stockFilter.value;
  stockFilter.innerHTML = `<option value="All">All stocks</option>`;
  visibleCompanies().forEach(d => {
    const option = document.createElement("option");
    option.value = d.symbol;
    option.textContent = `${d.symbol} — ${d.company}`;
    stockFilter.appendChild(option);
  });
  const symbols = visibleCompanies().map(d => d.symbol);
  stockFilter.value = symbols.includes(old) ? old : "All";
}

function renderKpis() {
  const companies = visibleCompanies();
  const summaries = D.sectorSummary.filter(d => visibleSectors().includes(d.sector));
  document.getElementById("kpiCards").innerHTML = `
    <div class="kpi"><div class="label">Companies visible</div><div class="value">${companies.length}</div></div>
    <div class="kpi"><div class="label">Avg return</div><div class="value">${avg(summaries.map(d => d.avgReturn)).toFixed(1)}%</div></div>
    <div class="kpi"><div class="label">Avg high–low range</div><div class="value">${avg(summaries.map(d => d.avgHighLowPct)).toFixed(1)}%</div></div>
    <div class="kpi"><div class="label">Avg volume</div><div class="value">${avg(summaries.map(d => d.avgVolumeM)).toFixed(1)}M</div></div>
  `;
}

function renderTable() {
  document.querySelector("#stockTable tbody").innerHTML = visibleCompanies().map(d => `
    <tr>
      <td><strong>${d.symbol}</strong></td>
      <td>${d.company}</td>
      <td>${d.sector}</td>
      <td>${d.totalReturn}%</td>
      <td>${d.avgHighLowPct}%</td>
      <td>${d.avgVolumeM}M</td>
    </tr>
  `).join("");
}

function renderCharts() {
  const sectors = visibleSectors();
  const companies = visibleCompanies();
  const companySymbols = companies.map(d => d.symbol);

  Highcharts.chart("returnLine", {
    chart: { type: "line", zoomType: "x" },
    title: { text: "Average Annual Return by Sector" },
    subtitle: { text: "Line chart for comparing trends over time" },
    xAxis: { categories: D.years },
    yAxis: { title: { text: "Return (%)" } },
    tooltip: { valueSuffix: "%" },
    series: sectorSeries(D.performanceSeries)
  });

  Highcharts.chart("sectorComparison", {
    chart: { type: "column" },
    title: { text: "Sector Comparison" },
    subtitle: { text: "Return vs. high–low range vs. volume" },
    xAxis: { categories: sectors },
    yAxis: { title: { text: "Average value" } },
    series: [
      { name: "Return (%)", data: D.sectorSummary.filter(d => sectors.includes(d.sector)).map(d => d.avgReturn) },
      { name: "High–low range (%)", data: D.sectorSummary.filter(d => sectors.includes(d.sector)).map(d => d.avgHighLowPct) },
      { name: "Volume (M)", data: D.sectorSummary.filter(d => sectors.includes(d.sector)).map(d => d.avgVolumeM) }
    ]
  });

  Highcharts.chart("returnHeatmap", {
    chart: { type: "heatmap" },
    title: { text: "Sector-Year Return Heatmap" },
    subtitle: { text: "Aggregated view for quick pattern recognition" },
    xAxis: { categories: D.years },
    yAxis: { categories: D.sectors, title: null },
    colorAxis: { minColor: "#eef6ff", maxColor: "#08306b" },
    tooltip: { formatter: function() { return `${D.sectors[this.point.y]} / ${D.years[this.point.x]}: <b>${this.point.value}%</b>`; } },
    series: [{
      borderWidth: 1,
      data: sectorFilter.value === "All" ? D.heatmapData : D.heatmapData.filter(p => D.sectors[p[1]] === sectorFilter.value),
      dataLabels: { enabled: true, format: "{point.value:.1f}" }
    }]
  });

  Highcharts.chart("rangeTrend", {
    chart: { type: "line", zoomType: "x" },
    title: { text: "High–Low Range Fluctuation Over Time" },
    subtitle: { text: "(High − Low) / average of High and Low" },
    xAxis: { categories: D.years },
    yAxis: { title: { text: "High–low range (%)" } },
    tooltip: { valueSuffix: "%" },
    series: sectorSeries(D.rangeSeries)
  });

  Highcharts.chart("volumeTrend", {
    chart: { type: "line", zoomType: "x" },
    title: { text: "Trading Volume Over Time" },
    xAxis: { categories: D.years },
    yAxis: { title: { text: "Average volume (M)" } },
    tooltip: { valueSuffix: "M" },
    series: sectorSeries(D.volumeSeries)
  });

  Highcharts.chart("stockPrices", {
    chart: { type: "line", zoomType: "x" },
    title: { text: "Stock Closing Prices" },
    subtitle: { text: "Filtered by sector/stock" },
    xAxis: { categories: D.years },
    yAxis: { title: { text: "Close price" } },
    series: currentStockPriceSeries()
  });

  Highcharts.chart("stockReturns", {
    chart: { type: "bar" },
    title: { text: "Total Return by Stock" },
    xAxis: { categories: companies.map(d => d.symbol) },
    yAxis: { title: { text: "Total return (%)" } },
    tooltip: { valueSuffix: "%" },
    series: [{ name: "Total return", data: companies.map(d => d.totalReturn) }]
  });

  Highcharts.chart("stockRangeBars", {
    chart: { type: "column" },
    title: { text: "Average High–Low Range by Stock" },
    subtitle: { text: "Directly shows how much the range fluctuates" },
    xAxis: { categories: companies.map(d => d.symbol) },
    yAxis: { title: { text: "High–low range (%)" } },
    tooltip: { valueSuffix: "%" },
    series: [{ name: "Average high–low range", data: companies.map(d => d.avgHighLowPct) }]
  });

  const scatter = visibleScatter();
  Highcharts.chart("riskReturnScatter", {
    chart: { type: "scatter", zoomType: "xy" },
    title: { text: "Return vs. High–Low Range" },
    subtitle: { text: "Shows whether larger price swings are connected to return" },
    xAxis: { title: { text: "High–low range (%)" } },
    yAxis: { title: { text: "Annual return (%)" } },
    tooltip: { pointFormat: "<b>{point.name}</b><br>{point.company}<br>{point.sector}, {point.year}<br>Range: {point.x}%<br>Return: {point.y}%" },
    series: [{ name: "Stocks", data: scatter.map(d => ({ x: d.x, y: d.y, name: d.name, company: d.company, sector: d.sector, year: d.year })) }]
  });

  Highcharts.chart("rangeBoxplot", {
    chart: { type: "boxplot" },
    title: { text: "High–Low Range Distribution" },
    subtitle: { text: "Boxplot summarizes range fluctuation by sector" },
    xAxis: { categories: sectors },
    yAxis: { title: { text: "High–low range (%)" } },
    series: [{ name: "Range", data: sectors.map(s => D.boxplotRange[D.sectors.indexOf(s)]) }]
  });

  Highcharts.chart("selectedStockRange", {
    chart: { type: "line", zoomType: "x" },
    title: { text: "High–Low Range by Stock Over Time" },
    subtitle: { text: "Use the stock filter to inspect one company" },
    xAxis: { categories: D.years },
    yAxis: { title: { text: "High–low range (%)" } },
    tooltip: { valueSuffix: "%" },
    series: currentStockRangeSeries()
  });
}

function render() {
  refreshStockFilter();
  renderKpis();
  renderTable();
  renderCharts();
}

sectorFilter.addEventListener("change", () => {
  stockFilter.value = "All";
  render();
});
stockFilter.addEventListener("change", render);
render();
