// ======== Config ========
const CSV_URL = new URL('./sample-data.csv', window.location.href).href;

// ======== Estado ========
let dt = null;
let fullData = [];
let rangeStart = null, rangeEnd = null;



// ======== Utils ========
function parseBRDateTime(s){
  if(!s) return null;
  const [dpart, tpart='00:00:00'] = s.trim().split(' ');
  const [d,m,y] = dpart.split('/').map(Number);
  const [hh,mm,ss] = tpart.split(':').map(Number);
  return new Date(y, m-1, d, hh, mm, ss||0);
}
function uniqueValues(arr, key){
  return [...new Set(arr.map(r => (r[key]??'').toString()))]
    .filter(Boolean)
    .sort((a,b)=> a.localeCompare(b,'pt-BR'));
}
function fillSelect(sel, options){
  const el = document.querySelector(sel);
  el.innerHTML = '';
  options.forEach(v=>{
    const opt = document.createElement('option');
    opt.value = v; opt.textContent = v; el.appendChild(opt);
  });
  // aplicamos via botões "Aplicar"
}
function setLoading(on, msg='Carregando...'){
  const loading = document.getElementById('loading');
  const wrap = document.getElementById('tableWrap');
  if(on){
    loading.querySelector('span').textContent = msg;
    loading.classList.remove('hidden');
    wrap.classList.add('hidden');
    disableAllControls(true);
  }else{
    loading.classList.add('hidden');
    wrap.classList.remove('hidden');
    disableAllControls(false);
  }
}
function setExporting(on, msg='Exportando dados...'){
  const ov = document.getElementById('exportOverlay');
  document.getElementById('exportMsg').textContent = msg;
  if(on) ov.classList.remove('hidden'); else ov.classList.add('hidden');
}
function disableAllControls(disabled){
  ['btnClear','btnExportCsv','btnExportExcel','btnExportAllCsv','btnExportAllXlsx',
   'btnDateApply','btnDateClear'].forEach(id=>{
    const el = document.getElementById(id);
    if(el) el.disabled = disabled;
  });
  document.querySelectorAll('[data-apply],[data-clear]').forEach(b=> b.disabled = disabled);
}
function withLoading(fn){
  setLoading(true,'Carregando...');
  setTimeout(()=>{ try{ fn(); } finally { setLoading(false); } }, 30);
}
function showError(msg){
  console.error(msg);
  setExporting(false);
  setLoading(true, 'Falha ao carregar dados. Verifique o arquivo acessos.csv');
  alert('Erro: ' + msg);
}

// ===== Abas =====
(function tabsInit(){
  const byId = (id) => document.getElementById(id);
  const show = (el) => el && el.classList.remove('hidden');
  const hide = (el) => el && el.classList.add('hidden');

  function selectTab(which) {
    const btnControl = byId('tabBtnControl');
    const btnZk = byId('tabBtnZk');
    const tabControl = byId('tabControl');
    const tabZk = byId('tabZk');

    if (which === 'control') {
      btnControl?.classList.add('bg-sky-700','font-semibold');
      btnControl?.classList.remove('bg-slate-700');
      btnZk?.classList.remove('bg-sky-700','font-semibold');
      btnZk?.classList.add('bg-slate-700');
      show(tabControl); hide(tabZk);
    } else {
      btnZk?.classList.add('bg-sky-700','font-semibold');
      btnZk?.classList.remove('bg-slate-700');
      btnControl?.classList.remove('bg-sky-700','font-semibold');
      btnControl?.classList.add('bg-slate-700');
      show(tabZk); hide(tabControl);
      loadZkTablesOnce(); // carrega a lista de tabelas ao entrar na aba
    }
  }

  document.getElementById('tabBtnControl')?.addEventListener('click', ()=>selectTab('control'));
  document.getElementById('tabBtnZk')?.addEventListener('click', ()=>selectTab('zk'));

  // Aba padrão
  selectTab('control');

  // expõe para outras funções se quiser mudar de aba via código
  window.__selectTab = selectTab;
})();

// ======== DataTable ========
function initTable(){
  if(dt){ dt.destroy(); $('#tabela').empty(); }

  dt = new $.fn.dataTable.Api($('#tabela').DataTable({
    data: fullData,
    columns: [
      {title:'Data/Hora', data:'DataHora'},
      {title:'Nome', data:'Nome'},
      {title:'Área', data:'Area'},
      {title:'Dispositivo', data:'Dispositivo'},
      {title:'Autorização', data:'Autorizacao'},
      {title:'Empresa', data:'Empresa'}
    ],
    order:[[0,'desc']],
    pageLength: 50,
    deferRender: true,
    dom: 'frtip',
    language: { url: 'https://cdn.datatables.net/plug-ins/1.13.8/i18n/pt-BR.json' }
  }));

  // Popular filtros (ordenados)
  fillSelect('#fArea',        uniqueValues(fullData,'Area'));
  fillSelect('#fDispositivo', uniqueValues(fullData,'Dispositivo'));
  fillSelect('#fAutorizacao', uniqueValues(fullData,'Autorizacao'));
  fillSelect('#fEmpresa',     uniqueValues(fullData,'Empresa'));
  fillSelect('#fNome',        uniqueValues(fullData,'Nome'));

  applyAllFilters();
  setLoading(false);
}

// Hook global de filtro
$.fn.dataTable.ext.search.push(function(settings, rowData){
  if(settings.nTable.id !== 'tabela') return true;
  const r = {
    DataHora: rowData[0] || rowData.DataHora,
    Nome: rowData[1] || rowData.Nome,
    Area: rowData[2] || rowData.Area,
    Dispositivo: rowData[3] || rowData.Dispositivo,
    Autorizacao: rowData[4] || rowData.Autorizacao,
    Empresa: rowData[5] || rowData.Empresa,
  };

  // Data
  if(rangeStart && rangeEnd){
    const d = parseBRDateTime(r.DataHora);
    if(!(d >= rangeStart && d <= rangeEnd)) return false;
  }

  // Multi-selects
  function selected(id){ return Array.from(document.querySelector(id).selectedOptions).map(o=>o.value); }
  const sArea = selected('#fArea');
  const sDisp = selected('#fDispositivo');
  const sAutz = selected('#fAutorizacao');
  const sEmp  = selected('#fEmpresa');
  const sNome = selected('#fNome');

  if(sArea.length && !sArea.includes(r.Area)) return false;
  if(sDisp.length && !sDisp.includes(r.Dispositivo)) return false;
  if(sAutz.length && !sAutz.includes(r.Autorizacao)) return false;
  if(sEmp.length  && !sEmp.includes(r.Empresa)) return false;
  if(sNome.length && !sNome.includes(r.Nome)) return false;

  return true;
});

function applyAllFilters(){ dt?.draw(); }

// ======== Export Helpers ========
const HEADERS = ['DataHora','Nome','Area','Dispositivo','Autorizacao','Empresa'];

function getFilteredRows(){ return dt ? dt.rows({ search:'applied' }).data().toArray() : []; }
function saveBlob(blob, filename){
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click();
  setTimeout(()=>{ URL.revokeObjectURL(url); a.remove(); }, 0);
}
function exportCSV(rows, filename){
  const CHUNK = 10000;
  const parts = [];
  parts.push(HEADERS.join(',') + '\n');
  let buffer = [];
  for(let i=0;i<rows.length;i++){
    const r = rows[i];
    const vals = HEADERS.map(k=>{
      const v = (r[k] ?? '').toString();
      if(/[",\n]/.test(v)) return `"${v.replace(/"/g,'""')}"`;
      return v;
    });
    buffer.push(vals.join(','));
    if(buffer.length >= CHUNK){
      parts.push(buffer.join('\n') + '\n');
      buffer = [];
    }
  }
  if(buffer.length) parts.push(buffer.join('\n'));
  const blob = new Blob(parts, {type:'text/csv;charset=utf-8'});
  saveBlob(blob, filename);
}
function exportXLSX(rows, filename){
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(rows, { header: HEADERS });
  XLSX.utils.book_append_sheet(wb, ws, 'Dados');
  XLSX.writeFile(wb, filename, { bookType:'xlsx', compression:true });
}

// ======== CSV Loader (fetch + Papa.parse) ========
async function loadCsv(){
  try{
    setLoading(true, 'Carregando dados...');
    const url = CSV_URL + (CSV_URL.includes('?') ? '&' : '?') + 'nocache=' + Date.now();
    const resp = await fetch(url, { cache: 'no-store' });
    if(!resp.ok) throw new Error(`HTTP ${resp.status} ao buscar acessos.csv`);
    const text = await resp.text();

    fullData = [];
    Papa.parse(text, {
      header: true,
      skipEmptyLines: true,
      step: (row)=>{
        const r = row.data;
        if(!r['DataHora']) return;
        fullData.push({
          DataHora: r['DataHora'],
          Nome: r['Nome']||'',
          Area: r['Area']||'',
          Dispositivo: r['Dispositivo']||'',
          Autorizacao: r['Autorizacao']||'',
          Empresa: r['Empresa']||''
        });
      },
      complete: ()=> initTable(),
      error: (err)=> showError(err?.message || 'Erro ao processar CSV')
    });
  } catch (e){
    showError(e.message || e);
  }
}

// ======== Inicialização ========
document.addEventListener('DOMContentLoaded', ()=>{
  // Define locale pt globalmente e cria o calendário
  flatpickr.localize(flatpickr.l10ns.pt); // nomes PT-BR no calendário

  const fp = flatpickr('#dateRange', {
    enableTime: true,
    time_24hr: true,
    dateFormat: 'd/m/Y H:i',
    mode: 'range',
    // mantém separador com "até"
    locale: { ...flatpickr.l10ns.pt, rangeSeparator: ' até ' },
    plugins: [ new confirmDatePlugin({ showAlways: false, theme: 'dark', confirmText: 'OK' }) ],
    onChange: ()=>{} // só aplica quando clicar "Aplicar"
  });

  // Botões Data
  document.getElementById('btnDateApply').addEventListener('click', ()=>{
    withLoading(()=>{
      const sel = fp.selectedDates || [];
      if(sel.length===2){ rangeStart=sel[0]; rangeEnd=sel[1]; }
      else { rangeStart=rangeEnd=null; }
      applyAllFilters();
    });
  });
  document.getElementById('btnDateClear').addEventListener('click', ()=>{
    withLoading(()=>{
      rangeStart = rangeEnd = null;
      fp.clear();
      applyAllFilters();
    });
  });

  // Botões por filtro (Aplicar/Remover)
  document.querySelectorAll('[data-apply]').forEach(btn=>{
    btn.addEventListener('click', ()=> withLoading(()=> applyAllFilters() ));
  });
  document.querySelectorAll('[data-clear]').forEach(btn=>{
    btn.addEventListener('click', ()=>{
      const sel = document.querySelector(btn.getAttribute('data-clear'));
      Array.from(sel.options).forEach(o=>o.selected=false);
      const s = btn.getAttribute('data-search');
      if(s){ const inp = document.querySelector(s); if(inp){ inp.value=''; inp.dispatchEvent(new Event('input')); } }
      withLoading(()=> applyAllFilters() );
    });
  });

  // Busca nos selects
  document.querySelectorAll('.filter-search').forEach(inp=>{
    const target = document.querySelector(inp.getAttribute('data-filter-target'));
    inp.addEventListener('input', ()=>{
      const q = inp.value.toLowerCase();
      Array.from(target.options).forEach(o=>{
        o.style.display = o.value.toLowerCase().includes(q) ? 'block' : 'none';
      });
    });
  });

  // Limpar todos
  document.getElementById('btnClear').addEventListener('click', ()=>{
    withLoading(()=>{
      rangeStart = rangeEnd = null;
      fp.clear();
      ['#fArea','#fDispositivo','#fAutorizacao','#fEmpresa','#fNome'].forEach(id=>{
        const el=document.querySelector(id); Array.from(el.options).forEach(o=>o.selected=false);
      });
      ['#sArea','#sDisp','#sAutz','#sEmp','#sNome'].forEach(id=>{
        const inp=document.querySelector(id); if(inp){ inp.value=''; inp.dispatchEvent(new Event('input')); }
      });
      applyAllFilters();
    });
  });

  // Exportações
  document.getElementById('btnExportCsv').addEventListener('click', ()=>{
    setExporting(true, 'Exportando CSV (filtrado)...');
    setTimeout(()=>{ const rows = getFilteredRows(); exportCSV(rows, 'Access_Report_filtered.csv'); setExporting(false); }, 30);
  });
  document.getElementById('btnExportExcel').addEventListener('click', ()=>{
    setExporting(true, 'Exportando Excel (filtrado)...');
    setTimeout(()=>{ const rows = getFilteredRows(); exportXLSX(rows, 'Access_Report_filtered.xlsx'); setExporting(false); }, 30);
  });
  document.getElementById('btnExportAllCsv').addEventListener('click', ()=>{
    setExporting(true, 'Exportando TUDO (CSV rápido)...');
    setTimeout(()=>{ exportCSV(fullData, 'Access_Report_ALL.csv'); setExporting(false); }, 30);
  });
  document.getElementById('btnExportAllXlsx').addEventListener('click', ()=>{
    setExporting(true, 'Exportando TUDO (Excel)... isto pode demorar');
    setTimeout(()=>{ exportXLSX(fullData, 'Access_Report_ALL.xlsx'); setExporting(false); }, 30);
  });

  // Carrega ao abrir
  loadCsv();
});

// ===== External Database (PostgreSQL) =====
(function zkInit(){
  const byId = (id) => document.getElementById(id);
  const show = (el) => el && el.classList.remove('hidden');
  const hide = (el) => el && el.classList.add('hidden');
  let zkTablesLoaded = false;

  async function api(path, opts = {}) {
    const r = await fetch(path, {
      ...opts,
      headers: {
        'Content-Type':'application/json',
        ...(opts.headers||{}),
        ...(window.ClientAuth ? ClientAuth.authHeader() : {})
      }
    });
    if (!r.ok) {
      let msg = 'Erro na API';
      try { msg = (await r.json()).error || msg; } catch {}
      throw new Error(msg);
    }
    return r.json();
  }

  async function loadZkTablesOnce() {
    if (zkTablesLoaded) return;
    const sel = byId('zkTableSelect');
    const msg = byId('zkMsg');
    msg.textContent = '';
    try {
      const { tables } = await api('/api/zk/tables');
      sel.innerHTML = '';
      if (!tables || tables.length === 0) {
        sel.innerHTML = '<option value="">(sem tabelas de usuário)</option>';
        msg.textContent = 'Não encontrei tabelas de usuário no PostgreSQL.';
      } else {
        tables.forEach(t => {
          const opt = document.createElement('option');
          opt.value = t; opt.textContent = t;
          sel.appendChild(opt);
        });
      }
      zkTablesLoaded = true;
    } catch (e) {
      msg.textContent = 'Falha ao listar tabelas: ' + e.message;
    }
  }
  window.loadZkTablesOnce = loadZkTablesOnce;

  async function loadZkData() {
    const sel = byId('zkTableSelect');
    const tbl = byId('zkTable');
    const wrap = byId('zkWrap');
    const loading = byId('zkLoading');
    const msg = byId('zkMsg');

    msg.textContent = '';
    hide(wrap); show(loading);

    try {
      const table = sel.value;
      if (!table) throw new Error('Escolha uma tabela.');
      const { columns, rows } = await api(`/api/zk/list?table=${encodeURIComponent(table)}&limit=500`);

      if ($.fn.DataTable.isDataTable(tbl)) {
        $(tbl).DataTable().clear().destroy();
        tbl.innerHTML = '';
      }

      const cols = columns.map(c => ({ title: c, data: c }));
      $(tbl).DataTable({
        data: rows,
        columns: cols,
        paging: true,
        pageLength: 25,
        deferRender: true,
        language: { url: 'https://cdn.datatables.net/plug-ins/1.13.8/i18n/pt-BR.json' },
        dom: 'Bfrtip',
        buttons: [
          { extend:'excel', text:'Export Excel', title: 'DatabaseData' },
          { extend:'csv',   text:'Export CSV',   title: 'DatabaseData' }
        ]
      });

      hide(loading); show(wrap);
      msg.textContent = `Tabela ${table} — ${rows.length} registro(s) carregado(s).`;
    } catch (e) {
      hide(loading); hide(wrap);
      msg.textContent = 'Falha ao carregar: ' + e.message;
    }
  }

  document.getElementById('zkLoadBtn')?.addEventListener('click', loadZkData);
})();