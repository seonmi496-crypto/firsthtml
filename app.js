// app.js - Tailwind + Chart.js 품질 대시보드 로직 (로컬Storage 사용)
(() => {
  // Elements
  const overviewEl = document.getElementById('overview');
  const registerEl = document.getElementById('register');
  const analysisEl = document.getElementById('analysis');
  const tableEl = document.getElementById('table');

  const menuOverview = document.getElementById('menu_overview');
  const menuRegister = document.getElementById('menu_register');
  const menuAnalysis = document.getElementById('menu_analysis');
  const menuTable = document.getElementById('menu_table');

  const kpi_total = document.getElementById('kpi_total');
  const kpi_cap = document.getElementById('kpi_cap');
  const kpi_eol = document.getElementById('kpi_eol');
  const kpi_pass = document.getElementById('kpi_pass');
  const kpi_cap_pct = document.getElementById('kpi_cap_pct');
  const kpi_eol_pct = document.getElementById('kpi_eol_pct');
  const kpi_range = document.getElementById('kpi_range');

  const dataForm = document.getElementById('dataForm');
  const resetForm = document.getElementById('resetForm');
  const csvFile = document.getElementById('csvFile');
  const btnCsv = document.getElementById('btnCsv');
  const btnExport = document.getElementById('btnExport');
  const btnExport2 = document.getElementById('btnExport2');
  const btnDeleteAll = document.getElementById('btnDeleteAll');
  const searchText = document.getElementById('searchText');
  const btnClear = document.getElementById('btnClear');
  const tableBody = document.querySelector('#dataTable tbody');
  const tableCount = document.getElementById('tableCount');

  const filter7 = document.getElementById('filter7');
  const filter30 = document.getElementById('filter30');
  const darkToggle = document.getElementById('darkToggle');

  // charts
  let chartType, chartCause, chartTrend, chartTypeLarge, chartCauseLarge;

  // sample data
  const SAMPLE = [
    {id:1, analysis_date:'2025-11-01', car_model:'LX3 POWER', defect_type:'Capacitance', defect_name:'5.2.4 (OVERLOAD)', defect_cause:'납볼', action:'납볼 제거 후 재투입', handover_date:'2025-11-02', pass_after_rework:true},
    {id:2, analysis_date:'2025-11-02', car_model:'LX3 POWER', defect_type:'EOL', defect_name:'5.2.8.6', defect_cause:'소자 들뜸', action:'Re-pair', handover_date:'2025-11-03', pass_after_rework:false},
    {id:3, analysis_date:'2025-11-03', car_model:'ZX2', defect_type:'Capacitance', defect_name:'용량값 미달', defect_cause:'소자 파손', action:'폐기', handover_date:'2025-11-04', pass_after_rework:null},
  ];

  const STORAGE_KEY = 'defect_dashboard_v2';
  function loadData(){ const raw = localStorage.getItem(STORAGE_KEY); if(!raw){ localStorage.setItem(STORAGE_KEY, JSON.stringify(SAMPLE)); return SAMPLE.slice(); } try{ return JSON.parse(raw); }catch(e){ localStorage.setItem(STORAGE_KEY, JSON.stringify(SAMPLE)); return SAMPLE.slice(); } }
  function saveData(d){ localStorage.setItem(STORAGE_KEY, JSON.stringify(d)); }

  let data = loadData();

  // --- UI Navigation ---
  function show(section){
    [overviewEl, registerEl, analysisEl, tableEl].forEach(s => s.classList.add('hidden'));
    section.classList.remove('hidden');
  }

  menuOverview.addEventListener('click', ()=>show(overviewEl));
  menuRegister.addEventListener('click', ()=>show(registerEl));
  menuAnalysis.addEventListener('click', ()=>show(analysisEl));
  menuTable.addEventListener('click', ()=>show(tableEl));

  // quick filters
  filter7.addEventListener('click', ()=>applyRelativeDays(7));
  filter30.addEventListener('click', ()=>applyRelativeDays(30));
  function applyRelativeDays(days){
    const today = new Date();
    const from = new Date(today.getFullYear(), today.getMonth(), today.getDate()- (days-1));
    const fromStr = from.toISOString().slice(0,10);
    kpi_range.textContent = `최근 ${days}일`;
    renderForRange(fromStr, today.toISOString().slice(0,10));
    show(overviewEl);
  }

  // dark mode
  darkToggle.addEventListener('click', ()=>{
    document.body.classList.toggle('dark');
  });

  // --- Charts setup ---
  function initCharts(){
    const ctxType = document.getElementById('chartType').getContext('2d');
    const ctxCause = document.getElementById('chartCause').getContext('2d');
    const ctxTrend = document.getElementById('chartTrend').getContext('2d');
    const ctxTypeL = document.getElementById('chartTypeLarge').getContext('2d');
    const ctxCauseL = document.getElementById('chartCauseLarge').getContext('2d');

    chartType = new Chart(ctxType, { type:'doughnut', data:{ labels:[], datasets:[{ data:[], backgroundColor: ['#1e3a8a','#06b6d4','#f59e0b','#ef4444'] }] }, options:{ responsive:true, plugins:{legend:{position:'bottom'}} } });
    chartCause = new Chart(ctxCause, { type:'bar', data:{ labels:[], datasets:[{ label:'건수', data:[], backgroundColor:'#1e3a8a' }] }, options:{ responsive:true, scales:{y:{beginAtZero:true}} } });
    chartTrend = new Chart(ctxTrend, { type:'line', data:{ labels:[], datasets:[{ label:'일별 불량', data:[], borderColor:'#1e3a8a', tension:0.25, fill:true, backgroundColor:'rgba(30,58,138,0.08)' }] }, options:{ responsive:true, scales:{y:{beginAtZero:true}} } });
    chartTypeLarge = new Chart(ctxTypeL, { type:'pie', data:{ labels:[], datasets:[{ data:[], backgroundColor: ['#1e3a8a','#06b6d4','#f59e0b'] }] }, options:{ responsive:true } });
    chartCauseLarge = new Chart(ctxCauseL, { type:'bar', data:{ labels:[], datasets:[{ label:'건수', data:[], backgroundColor:'#06b6d4' }] }, options:{ responsive:true, scales:{y:{beginAtZero:true}} } });
  }

  // --- Data rendering ---
  function summarize(rows){
    const total = rows.length;
    const cap = rows.filter(r=>r.defect_type==='Capacitance').length;
    const eol = rows.filter(r=>r.defect_type==='EOL').length;
    const reworkRows = rows.filter(r=>r.pass_after_rework!==null && r.pass_after_rework!==undefined && r.pass_after_rework!==''); // boolean or null
    const pass = reworkRows.filter(r=>r.pass_after_rework===true).length;
    const passRate = reworkRows.length ? Math.round((pass/reworkRows.length)*100) + '%' : '-';
    return { total, cap, eol, passRate };
  }

  function updateKPIs(rows){
    const s = summarize(rows);
    kpi_total.textContent = s.total;
    kpi_cap.textContent = s.cap;
    kpi_eol.textContent = s.eol;
    kpi_pass.textContent = s.passRate;
    kpi_cap_pct.textContent = s.total? Math.round((s.cap/s.total)*100) + '%' : '-';
    kpi_eol_pct.textContent = s.total? Math.round((s.eol/s.total)*100) + '%' : '-';
  }

  function updateCharts(rows){
    // type
    const typeMap = {};
    const causeMap = {};
    const trendMap = {};
    rows.forEach(r=>{
      typeMap[r.defect_type] = (typeMap[r.defect_type]||0)+1;
      causeMap[r.defect_cause] = (causeMap[r.defect_cause]||0)+1;
      trendMap[r.analysis_date] = (trendMap[r.analysis_date]||0)+1;
    });
    const typeLabels = Object.keys(typeMap);
    const typeData = typeLabels.map(k=>typeMap[k]);
    chartType.data.labels = typeLabels; chartType.data.datasets[0].data = typeData; chartType.update();
    chartTypeLarge.data.labels = typeLabels; chartTypeLarge.data.datasets[0].data = typeData; chartTypeLarge.update();

    // cause bar - top 8
    const causeEntries = Object.entries(causeMap).sort((a,b)=>b[1]-a[1]).slice(0,8);
    const causeLabels = causeEntries.map(e=>e[0]); const causeData = causeEntries.map(e=>e[1]);
    chartCause.data.labels = causeLabels; chartCause.data.datasets[0].data = causeData; chartCause.update();
    chartCauseLarge.data.labels = causeLabels; chartCauseLarge.data.datasets[0].data = causeData; chartCauseLarge.update();

    // trend
    const dates = Object.keys(trendMap).sort();
    const trendData = dates.map(d=>trendMap[d]);
    chartTrend.data.labels = dates; chartTrend.data.datasets[0].data = trendData; chartTrend.update();
  }

  function renderTable(rows){
    tableBody.innerHTML = '';
    rows.forEach((r, idx) => {
      const tr = document.createElement('tr');
      tr.className = 'hover:bg-gray-50';
      tr.innerHTML = `<td class="p-2">${idx+1}</td>
        <td class="p-2">${r.analysis_date||''}</td>
        <td class="p-2">${r.car_model||''}</td>
        <td class="p-2">${r.defect_type||''}</td>
        <td class="p-2">${r.defect_name||''}</td>
        <td class="p-2">${r.defect_cause||''}</td>
        <td class="p-2">${r.action||''}</td>
        <td class="p-2">${r.handover_date||''}</td>
        <td class="p-2">${r.pass_after_rework===true?'Y':r.pass_after_rework===false?'N':'-'}</td>
        <td class="p-2"><button data-id="${r.id}" class="px-2 py-1 text-xs bg-rose-500 text-white rounded deleteBtn">삭제</button></td>`;
      tableBody.appendChild(tr);
    });
    document.querySelectorAll('.deleteBtn').forEach(b=> b.addEventListener('click', ()=>{
      const id = Number(b.dataset.id);
      data = data.filter(x=>x.id!==id);
      saveData(data);
      applyFiltersAndRender();
    }));
    tableCount.textContent = rows.length;
  }

  // --- Filters and search ---
  function applyFiltersAndRender(){
    const q = searchText.value.trim().toLowerCase();
    let rows = data.slice();
    if(q){
      rows = rows.filter(r => (r.defect_name||'').toLowerCase().includes(q) || (r.car_model||'').toLowerCase().includes(q) || (r.defect_cause||'').toLowerCase().includes(q));
    }
    updateKPIs(rows);
    updateCharts(rows);
    renderTable(rows);
  }

  btnClear.addEventListener('click', ()=>{
    searchText.value = ''; applyFiltersAndRender();
  });

  // --- CSV import/export ---
  btnCsv.addEventListener('click', ()=>{
    csvFile.click();
  });
  csvFile.addEventListener('change', (e)=>{
    const file = e.target.files[0]; if(!file) return;
    const reader = new FileReader();
    reader.onload = function(ev){
      const text = ev.target.result.trim();
      const lines = text.split(/\r?\n/);
      const headers = lines.shift().split(',').map(h=>h.trim());
      const parsed = lines.map((ln, idx) => {
        const cols = ln.split(',').map(c=>c.trim());
        const obj = {};
        headers.forEach((h,i)=> obj[h]=cols[i]||'');
        return {
          id: Date.now() + Math.floor(Math.random()*10000) + idx,
          analysis_date: obj.analysis_date || obj.분석일자 || '',
          car_model: obj.car_model || obj.차종 || '',
          defect_type: obj.defect_type || obj.불량유형 || '',
          defect_name: obj.defect_name || obj.불량명 || '',
          defect_cause: obj.defect_cause || obj.불량원인 || '',
          action: obj.action || obj.조치내역 || '',
          handover_date: obj.handover_date || obj.라인인계일자 || '',
          pass_after_rework: (obj.pass_after_rework || obj.합격여부 || '').toLowerCase() === 'true'
        };
      });
      data = parsed.concat(data);
      saveData(data);
      applyFiltersAndRender();
      alert('CSV 업로드 완료');
    };
    reader.readAsText(file);
  });

  function exportCSV(de){ const rows = de || data; if(!rows.length){ alert('데이터가 없습니다'); return; } const header = ['id','analysis_date','car_model','defect_type','defect_name','defect_cause','action','handover_date','pass_after_rework']; const csv = [header.join(',')].concat(rows.map(r=> header.map(h=> JSON.stringify(r[h]===undefined?'':r[h]).replace(/^"|"$/g,'')).join(','))).join('\n'); const blob = new Blob([csv],{type:'text/csv'}); const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = 'defect_data_export.csv'; a.click(); URL.revokeObjectURL(url); }

  btnExport.addEventListener('click', ()=> exportCSV());
  btnExport2.addEventListener('click', ()=> exportCSV());

  // --- Form submit ---
  dataForm.addEventListener('submit', (e)=>{
    e.preventDefault();
    const row = {
      id: Date.now() + Math.floor(Math.random()*1000),
      analysis_date: document.getElementById('analysis_date').value,
      car_model: document.getElementById('car_model').value.trim(),
      defect_type: document.getElementById('defect_type').value,
      defect_name: document.getElementById('defect_name').value.trim(),
      defect_cause: document.getElementById('defect_cause').value.trim(),
      action: document.getElementById('action').value.trim(),
      handover_date: document.getElementById('handover_date').value,
      pass_after_rework: (document.getElementById('pass_after_rework').value === 'true') ? true : (document.getElementById('pass_after_rework').value === 'false' ? false : null)
    };
    data.unshift(row);
    saveData(data);
    dataForm.reset();
    applyFiltersAndRender();
    toast('등록 완료');
  });

  resetForm.addEventListener('click', ()=> dataForm.reset());

  // delete all
  btnDeleteAll.addEventListener('click', ()=>{
    if(!confirm('모든 데이터를 삭제하시겠습니까?')) return;
    data = []; saveData(data); applyFiltersAndRender();
  });

  // --- small utilities ---
  function toast(msg){ const el = document.createElement('div'); el.textContent = msg; el.className = 'fixed right-6 bottom-6 bg-primary text-white px-4 py-2 rounded shadow-lg'; document.body.appendChild(el); setTimeout(()=> el.remove(), 2500); }

  // --- initial render ---
  function renderForRange(from, to){
    // filter by date range inclusive
    const rows = data.filter(r=> {
      if(!r.analysis_date) return false;
      if(from && r.analysis_date < from) return false;
      if(to && r.analysis_date > to) return false;
      return true;
    });
    updateKPIs(rows);
    updateCharts(rows);
    renderTable(rows);
  }

  function init(){
    initCharts();
    applyFiltersAndRender();
    show(overviewEl);
  }

  init();

})();