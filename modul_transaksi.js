// ============================================================
// FILE   : modul_transaksi.js
// Sistem : SiKuKos - Sistem Informasi Keuangan Kos
// Fungsi : Input transaksi baru, edit, hapus, validasi form,
//          kalkulasi saldo real-time, dan ringkasan harian
// ============================================================

const RIWAYAT_LIMIT = 8;
let editTransaksiId = null; // null = mode tambah, angka = mode edit

// Tampilkan/sembunyikan field Kamar
function updateTxForm() {
  const t = document.getElementById('txType').value;
  document.getElementById('kamarFieldWrap').style.display = (t === 'pengeluaran') ? 'none' : 'flex';
  populateTransaksiKategoriOptions(t);
}

// Simpan transaksi (tambah baru atau edit)
async function submitTransaksi() {
  const date       = document.getElementById('txDate').value;
  const type       = document.getElementById('txType').value;
  const kategoriEl = document.getElementById('txKategori');
  const kategori   = kategoriEl.value;
  const kategoriId = Number(kategoriEl.selectedOptions[0]?.dataset.id || 0);

  // Ambil nominal dari raw value (tanpa titik ribuan)
  const amount = getRawNominal('txAmount');
  const note   = document.getElementById('txNote').value.trim();
  const metode = document.getElementById('txMetode').value;
  const kamarEl = document.getElementById('txKamar');
  const kamarId = type === 'pengeluaran' ? null : Number(kamarEl.selectedOptions[0]?.dataset.id || 0);
  const btn     = document.querySelector('button[onclick="submitTransaksi()"]');
  const originalText = btn ? btn.textContent : '';

  // Validasi frontend
  if (!date || !type || !kategori || !kategoriId || amount <= 0 || !note || (type === 'pemasukan' && !kamarId)) {
    showTxAlert('Lengkapi semua field sebelum menyimpan.', 'warning');
    return;
  }

  if (amount > 999999999) {
    showTxAlert('Nominal terlalu besar (maksimal Rp 999.999.999).', 'warning');
    return;
  }

  if (btn) { btn.disabled = true; btn.textContent = 'Menyimpan...'; }

  try {
    const body = {
      id_kamar          : kamarId || null,
      id_kategori       : kategoriId,
      tanggal           : date,
      tipe_transaksi    : type,
      nominal           : amount,
      metode_pembayaran : metode,
      keterangan        : note
    };

    if (editTransaksiId) {
      // Mode edit: PUT /transaksi?id=X
      await apiRequest('/transaksi?id=' + editTransaksiId, { method: 'PUT', body });
      editTransaksiId = null;
      if (btn) btn.textContent = 'Simpan Transaksi';
      showTxAlert('Transaksi berhasil diperbarui.', 'success');
    } else {
      // Mode tambah: POST /transaksi
      await apiRequest('/transaksi', { method: 'POST', body });
      showTxAlert('Transaksi berhasil disimpan.', 'success');
    }

    resetTxForm(date);
    await loadMasterData();
    renderKamar();
    await updateTodaySummary(date);
    await renderDashboard();
    resetRiwayatFilters();
    await renderRiwayat(1);
    await renderLaporan();
    showToast('Transaksi disimpan!');
  } catch (err) {
    showTxAlert(err.message || 'Transaksi gagal disimpan.', 'warning');
  } finally {
    if (btn) { btn.disabled = false; if (!btn.textContent.includes('Edit')) btn.textContent = originalText; }
  }
}

// Buka form edit dengan data transaksi yang dipilih
function editTransaksi(id, date, type, kategoriId, kamarText, note, amount, metode) {
  editTransaksiId = id;

  // Pindah ke halaman transaksi
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.getElementById('page-transaksi').classList.add('active');
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  document.querySelector('[onclick*="transaksi"]')?.classList.add('active');
  document.getElementById('topbarTitle').textContent = 'Edit Transaksi';

  document.getElementById('txDate').value  = date;
  document.getElementById('txType').value  = type;
  updateTxForm();

  // Set kategori
  const katSelect = document.getElementById('txKategori');
  setTimeout(() => {
    for (const opt of katSelect.options) {
      if (opt.dataset.id == kategoriId) { opt.selected = true; break; }
    }
  }, 100);

  // Set kamar
  if (type === 'pemasukan') {
    const kamarNo = kamarText.replace('Kamar ', '');
    const kamarSelect = document.getElementById('txKamar');
    setTimeout(() => {
      for (const opt of kamarSelect.options) {
        if (opt.value === 'Kamar ' + kamarNo) { opt.selected = true; break; }
      }
    }, 100);
  }

  // Set nominal dengan format
  const amountInput = document.getElementById('txAmount');
  amountInput.value = Math.round(amount).toLocaleString('id-ID');
  amountInput.dataset.rawValue = String(Math.round(amount));

  document.getElementById('txNote').value  = note;
  document.getElementById('txMetode').value = metode;

  // Ubah label tombol
  const btn = document.querySelector('button[onclick="submitTransaksi()"]');
  if (btn) btn.textContent = 'Update Transaksi';

  showTxAlert('Mode edit aktif. Ubah data lalu klik Update.', 'warning');
  window.scrollTo(0, 0);
}

// Batalkan mode edit
function batalEdit() {
  editTransaksiId = null;
  const btn = document.querySelector('button[onclick="submitTransaksi()"]');
  if (btn) btn.textContent = 'Simpan Transaksi';
  resetTxForm();
  document.getElementById('txAlert').style.display = 'none';
}

// Hapus transaksi
async function hapusTransaksi(id) {
  if (!confirm('Yakin ingin menghapus transaksi ini? Data tidak dapat dikembalikan.')) return;

  try {
    await apiRequest('/transaksi?id=' + id, { method: 'DELETE' });
    await loadMasterData();
    renderKamar();
    await renderDashboard();
    resetRiwayatFilters();
    await renderRiwayat(1);
    await renderLaporan();
    showToast('Transaksi dihapus.');
  } catch (err) {
    showToast(err.message || 'Gagal menghapus transaksi.');
  }
}

// Reset form
function resetTxForm(summaryDate = today()) {
  editTransaksiId = null;
  document.getElementById('txDate').value    = summaryDate;
  document.getElementById('txType').value    = '';
  document.getElementById('txKategori').value = '';
  document.getElementById('txAmount').value  = '';
  document.getElementById('txNote').value    = '';
  document.getElementById('txKamar').value   = '';
  document.getElementById('txMetode').value  = 'Tunai';
  const btn = document.querySelector('button[onclick="submitTransaksi()"]');
  if (btn) btn.textContent = 'Simpan Transaksi';
  updateTxForm();
}

// Ringkasan harian
async function updateTodaySummary(summaryDate = getSelectedSummaryDate()) {
  try {
    updateSummaryLabels(summaryDate);
    const data = await apiRequest('/ringkasan-hari-ini?tanggal=' + encodeURIComponent(summaryDate));
    const s    = data.summary || { income: 0, expense: 0, laba: 0 };

    document.getElementById('todayIn').textContent  = fmt(Number(s.income  || 0));
    document.getElementById('todayOut').textContent = fmt(Number(s.expense || 0));

    const laba = Number(s.laba || 0);
    const el   = document.getElementById('todaySaldo');
    el.textContent = fmt(laba);
    el.className   = 'value ' + (laba >= 0 ? 'blue' : 'red');
  } catch (err) {
    showToast(err.message || 'Gagal memuat ringkasan hari ini.');
  }
}

function getSelectedSummaryDate() {
  return document.getElementById('txDate')?.value || today();
}

function updateSummaryLabels(summaryDate) {
  const isToday   = summaryDate === today();
  const suffix    = isToday ? 'Hari Ini' : 'Tanggal Dipilih';
  const inLabel   = document.getElementById('todayInLabel');
  const outLabel  = document.getElementById('todayOutLabel');
  const saldoLabel= document.getElementById('todaySaldoLabel');
  if (inLabel)    inLabel.textContent    = `Pemasukan ${suffix}`;
  if (outLabel)   outLabel.textContent   = `Pengeluaran ${suffix}`;
  if (saldoLabel) saldoLabel.textContent = `Saldo ${suffix}`;
}

function showTxAlert(message, type) {
  const al = document.getElementById('txAlert');
  al.style.display = 'flex';
  al.className     = type === 'success' ? 'alert alert-success' : 'alert alert-warning';
  al.textContent   = message;
  setTimeout(() => al.style.display = 'none', 4000);
}

function resetRiwayatFilters() {
  const filterType = document.getElementById('filterType');
  const filterKat  = document.getElementById('filterKat');
  if (filterType) filterType.value = '';
  if (filterKat)  filterKat.value  = '';
}

// Render tabel riwayat transaksi
async function renderRiwayat(page = 1) {
  const ft          = document.getElementById('filterType').value;
  const filterKat   = document.getElementById('filterKat');
  const kategoriId  = filterKat.selectedOptions[0]?.dataset.id || '';
  const currentPage = Math.max(1, Number(page) || 1);
  const params      = new URLSearchParams({ page: String(currentPage), limit: String(RIWAYAT_LIMIT) });

  if (ft)         params.set('jenis',    ft);
  if (kategoriId) params.set('kategori', kategoriId);

  const tb = document.getElementById('riwayatTbl');
  tb.innerHTML = '<tr><td colspan="9" style="text-align:center;color:var(--muted);padding:24px;">Memuat transaksi...</td></tr>';

  try {
    const data       = await apiRequest('/transaksi?' + params.toString());
    const list       = data.transaksi  || [];
    const pagination = data.pagination || { page: currentPage, limit: RIWAYAT_LIMIT, total: 0, total_pages: 1 };
    const s          = data.summary    || { income: 0, expense: 0, laba: 0 };
    const total      = Number(pagination.total || 0);
    const activePage = Number(pagination.page  || currentPage);
    const activeLimit= Number(pagination.limit || RIWAYAT_LIMIT);
    const start      = total === 0 ? 0 : ((activePage - 1) * activeLimit) + 1;
    const end        = Math.min(activePage * activeLimit, total);

    document.getElementById('txCount').textContent = total === 0
      ? '0 transaksi'
      : `Menampilkan ${start}-${end} dari ${total} transaksi`;

    if (list.length === 0) {
      tb.innerHTML = '<tr><td colspan="9" style="text-align:center;color:var(--muted);padding:24px;">Tidak ada transaksi</td></tr>';
    } else {
      const startNo = ((pagination.page || 1) - 1) * (pagination.limit || RIWAYAT_LIMIT);
      tb.innerHTML  = list.map((t, i) => `<tr>
        <td>${startNo + i + 1}</td>
        <td>${formatDateId(t.date)}</td>
        <td><span class="badge ${t.type === 'pemasukan' ? 'badge-income' : 'badge-expense'}">${escapeHtml(t.type)}</span></td>
        <td>${escapeHtml(t.kategori)}</td>
        <td>${escapeHtml(t.kamar)}</td>
        <td>${escapeHtml(t.note)}</td>
        <td class="${t.type === 'pemasukan' ? 'green' : 'red'}" style="font-weight:700;">${t.type === 'pemasukan' ? '+' : '-'}${fmt(Number(t.amount || 0))}</td>
        <td>${escapeHtml(t.metode)}</td>
        <td style="white-space:nowrap;">
          <button onclick="editTransaksi(${t.id},'${t.date}','${t.type}',${t.kategori_id},'${escapeHtml(t.kamar)}','${escapeHtml(t.note)}',${t.amount},'${escapeHtml(t.metode)}')"
            style="font-size:12px;padding:3px 8px;cursor:pointer;margin-right:4px;" title="Edit">✏️</button>
          <button onclick="hapusTransaksi(${t.id})"
            style="font-size:12px;padding:3px 8px;cursor:pointer;color:#dc2626;" title="Hapus">🗑️</button>
        </td>
      </tr>`).join('');
    }

    document.getElementById('rwIn').textContent  = fmt(Number(s.income  || 0));
    document.getElementById('rwOut').textContent = fmt(Number(s.expense || 0));
    const el    = document.getElementById('rwSaldo');
    const saldo = Number(s.laba || 0);
    el.textContent = fmt(saldo);
    el.className   = 'value ' + (saldo >= 0 ? 'blue' : 'red');

    renderRiwayatPagination(pagination);
  } catch (err) {
    tb.innerHTML = '<tr><td colspan="9" style="text-align:center;color:var(--muted);padding:24px;">Gagal memuat transaksi</td></tr>';
    showToast(err.message || 'Gagal memuat riwayat transaksi.');
  }
}

function renderRiwayatPagination(pagination) {
  const wrap       = document.getElementById('riwayatPagination');
  if (!wrap) return;

  const page       = Number(pagination.page   || 1);
  const total      = Number(pagination.total  || 0);
  const limit      = Number(pagination.limit  || RIWAYAT_LIMIT);
  const totalPages = Math.max(1, Number(pagination.total_pages || Math.ceil(total / limit) || 1));

  if (totalPages <= 1) { wrap.innerHTML = ''; return; }

  const pages = getRiwayatPageNumbers(page, totalPages).map(item => {
    if (item === '...') return '<span style="font-size:13px;color:var(--muted);padding:0 2px;">...</span>';
    const activeStyle = item === page ? 'background:var(--accent);color:#fff;border-color:var(--accent);' : '';
    return `<button class="btn btn-outline" style="min-width:36px;justify-content:center;${activeStyle}" onclick="renderRiwayat(${item})">${item}</button>`;
  }).join('');

  wrap.innerHTML = `<span style="font-size:13px;color:var(--muted);margin-right:auto;">${total} transaksi, ${limit} per halaman</span>
    <button class="btn btn-outline" ${page <= 1 ? 'disabled' : ''} onclick="renderRiwayat(${page - 1})">Sebelumnya</button>
    ${pages}
    <button class="btn btn-outline" ${page >= totalPages ? 'disabled' : ''} onclick="renderRiwayat(${page + 1})">Berikutnya</button>`;
}

function getRiwayatPageNumbers(page, totalPages) {
  if (totalPages <= 5) return Array.from({ length: totalPages }, (_, i) => i + 1);

  const pages = [1];
  const start = Math.max(2, page - 1);
  const end   = Math.min(totalPages - 1, page + 1);

  if (start > 2) pages.push('...');
  for (let i = start; i <= end; i++) pages.push(i);
  if (end < totalPages - 1) pages.push('...');
  pages.push(totalPages);

  return pages;
}

function formatDateId(date) {
  return new Date(date).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
}
