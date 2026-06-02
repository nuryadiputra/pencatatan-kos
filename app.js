// ============================================================
// FILE   : app.js
// Sistem : SiKuKos - Sistem Informasi Keuangan Kos
// Fungsi : Login/logout, navigasi halaman, inisialisasi app,
//          dan render dashboard utama
// ============================================================

// Login
async function doLogin() {
  const u   = document.getElementById('loginUser').value.trim();
  const p   = document.getElementById('loginPass').value;
  const btn = document.querySelector('.btn-login');
  const originalText = btn ? btn.textContent : '';

  if (!u || !p) {
    alert('Username dan password wajib diisi.');
    return;
  }

  if (btn) { btn.disabled = true; btn.textContent = 'Memproses...'; }

  try {
    const data = await apiRequest('/login', {
      method : 'POST',
      body   : { username: u, password: p }
    });

    // Simpan token dan user
    authToken   = data.token;
    currentUser = data.user;

    await loadMasterData();

    document.getElementById('loginPage').style.display = 'none';
    document.getElementById('appShell').style.display  = 'flex';
    initApp();
  } catch (err) {
    alert(err.message || 'Login gagal. Pastikan MySQL dan API sudah berjalan.');
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = originalText; }
  }
}

// Logout
async function doLogout() {
  try {
    await apiRequest('/logout', { method: 'POST' });
  } catch (_) {
    // abaikan error logout
  }
  authToken   = null;
  currentUser = null;
  document.getElementById('appShell').style.display  = 'none';
  document.getElementById('loginPage').style.display = 'flex';
  document.getElementById('loginUser').value = '';
  document.getElementById('loginPass').value = '';
}

// Inisialisasi semua modul setelah login berhasil
function initApp() {
  document.getElementById('curDate').textContent = new Date().toLocaleDateString('id-ID', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
  });
  const d = document.getElementById('txDate');
  if (d) d.value = today();
  renderDashboard();
  renderKamar();
  renderRiwayat();
  renderLaporan();
  updateTodaySummary();
}

// Navigasi antar halaman
function showPage(name, el) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  document.getElementById('page-' + name).classList.add('active');
  el.classList.add('active');
  const titles = {
    dashboard : 'Dashboard',
    kamar     : 'Data Kamar',
    transaksi : 'Input Transaksi',
    riwayat   : 'Riwayat Transaksi',
    laporan   : 'Laporan Keuangan'
  };
  document.getElementById('topbarTitle').textContent = titles[name] || name;
}

// Render dashboard
async function renderDashboard() {
  try {
    const data  = await apiRequest('/dashboard?bulan=' + encodeURIComponent(currentMonth()));
    const s     = data.summary || { income: 0, expense: 0, laba: 0 };
    const rooms = data.rooms   || { terisi: 0, total: 0 };
    const laba  = Number(s.laba || 0);

    document.getElementById('dashIncome').textContent  = fmt(Number(s.income  || 0));
    document.getElementById('dashExpense').textContent = fmt(Number(s.expense || 0));

    const labaEl = document.getElementById('dashLaba');
    labaEl.textContent = fmt(laba);
    labaEl.className   = 'value ' + (laba >= 0 ? 'green' : 'red');

    document.getElementById('dashKamar').textContent = `${rooms.terisi || 0} / ${rooms.total || 0}`;

    renderDashboardChart(data.chart  || []);
    renderDashboardRecent(data.recent || []);
  } catch (err) {
    showToast(err.message || 'Gagal memuat dashboard.');
  }
}

function renderDashboardChart(chartData) {
  const bc   = document.getElementById('barChart');
  const maxV = Math.max(...chartData.map(d => Math.max(Number(d.income || 0), Number(d.expense || 0))), 1);

  if (chartData.length === 0) {
    bc.innerHTML = '<div style="width:100%;text-align:center;color:var(--muted);font-size:13px;">Belum ada data grafik</div>';
    return;
  }

  bc.innerHTML = chartData.map(d => {
    const inc   = Number(d.income  || 0);
    const exp   = Number(d.expense || 0);
    const pI    = Math.round((inc / maxV) * 140);
    const pE    = Math.round((exp / maxV) * 140);
    const label = escapeHtml(d.label);

    return `<div class="bar-col">
      <div style="display:flex;align-items:flex-end;gap:3px;height:140px;">
        <div class="bar" style="height:${pI}px;background:#2563eb;width:14px;" title="Pemasukan: ${fmt(inc)}"></div>
        <div class="bar" style="height:${pE}px;background:#ef4444;width:14px;" title="Pengeluaran: ${fmt(exp)}"></div>
      </div>
      <div class="bar-label">${label}</div>
    </div>`;
  }).join('');
}

function renderDashboardRecent(recent) {
  const tbl = document.getElementById('dashRecentTbl');

  if (recent.length === 0) {
    tbl.innerHTML = '<tr><td colspan="3" style="text-align:center;color:var(--muted);padding:24px;">Belum ada transaksi bulan ini</td></tr>';
    return;
  }

  tbl.innerHTML = recent.slice(0, 5).map(t => {
    const date   = String(t.date || '').slice(5).replace('-', '/');
    const note   = escapeHtml(shortText(t.note || '-', 30));
    const amount = Number(t.amount || 0);
    const type   = t.type === 'pemasukan' ? 'pemasukan' : 'pengeluaran';

    return `<tr>
      <td>${escapeHtml(date)}</td>
      <td>${note}</td>
      <td class="${type === 'pemasukan' ? 'green' : 'red'}" style="font-weight:700;">${type === 'pemasukan' ? '+' : '-'}${fmt(amount)}</td>
    </tr>`;
  }).join('');
}

function shortText(text, max) {
  return text.length > max ? text.slice(0, max) + '...' : text;
}

// Toast notifikasi
function showToast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 2500);
}

// Enter key untuk login
document.getElementById('loginPass').addEventListener('keydown', e => {
  if (e.key === 'Enter') doLogin();
});
document.getElementById('loginUser').addEventListener('keydown', e => {
  if (e.key === 'Enter') doLogin();
});
