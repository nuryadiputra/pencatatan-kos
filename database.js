// ============================================================
// FILE   : database.js
// Sistem : SiKuKos - Sistem Informasi Keuangan Kos
// Fungsi : Helper API, state data master dari MySQL,
//          serta fungsi utilitas global
// ============================================================

const API_BASE_URL = 'api/index.php';

let currentUser  = null;
let authToken    = null;   // <-- token disimpan di sini
let kategoriData = [];
let kamarData    = [];

// ─── Request API backend PHP ────────────────────────────────
async function apiRequest(route, options = {}) {
  const headers = {
    Accept: 'application/json',
    ...(options.headers || {})
  };

  // Kirim token ke setiap request (kecuali login)
  if (authToken) {
    headers['Authorization'] = 'Bearer ' + authToken;
  }

  const config = { ...options, headers, credentials: 'include' };

  if (config.body && typeof config.body !== 'string') {
    headers['Content-Type'] = 'application/json';
    config.body = JSON.stringify(config.body);
  }

  const res     = await fetch(API_BASE_URL + route, config);
  const payload = await res.json().catch(() => null);

  if (!res.ok || !payload || payload.success === false) {
    // Jika 401, paksa logout
    if (res.status === 401) {
      authToken   = null;
      currentUser = null;
      document.getElementById('appShell').style.display  = 'none';
      document.getElementById('loginPage').style.display = 'flex';
      throw new Error('Sesi habis, silakan login kembali.');
    }
    throw new Error(payload?.message || 'Gagal menghubungi server.');
  }

  return payload.data || {};
}

// ─── Mapping row ────────────────────────────────────────────
function mapKamarRow(row) {
  return {
    id     : Number(row.id_kamar),
    no     : row.nomor_kamar,
    status : row.status_kamar,
    tenant : row.nama_penyewa || '-',
    harga  : row.harga_sewa === null || row.harga_sewa === undefined ? null : Number(row.harga_sewa),
    lunas  : row.status_pembayaran === 'lunas'
  };
}

function mapKategoriRow(row) {
  return {
    id   : Number(row.id_kategori),
    nama : row.nama_kategori,
    tipe : row.tipe_kategori
  };
}

// ─── Ambil data master dari MySQL via API ───────────────────
async function loadMasterData() {
  const [kamarResp, kategoriResp] = await Promise.all([
    apiRequest('/kamar'),
    apiRequest('/kategori')
  ]);

  kamarData    = (kamarResp.kamar     || []).map(mapKamarRow);
  kategoriData = (kategoriResp.kategori || []).map(mapKategoriRow);

  populateKamarOptions();
  populateKategoriOptions();
}

function populateKamarOptions() {
  const select = document.getElementById('txKamar');
  if (!select) return;

  select.innerHTML = '<option value="">&mdash; Pilih Kamar &mdash;</option>' + kamarData.map(k => {
    const nomor  = escapeHtml(k.no);
    const tenant = escapeHtml(k.tenant === '-' ? 'Kosong' : k.tenant);
    return `<option value="Kamar ${nomor}" data-id="${k.id || ''}">Kamar ${nomor} - ${tenant}</option>`;
  }).join('');
}

function populateKategoriOptions() {
  const txType = document.getElementById('txType')?.value || '';
  populateTransaksiKategoriOptions(txType);

  const filterSelect = document.getElementById('filterKat');
  if (filterSelect) {
    filterSelect.innerHTML = '<option value="">Semua Kategori</option>' + kategoriData.map(k =>
      `<option value="${escapeHtml(k.nama)}" data-id="${k.id}">${escapeHtml(k.nama)}</option>`
    ).join('');
  }
}

function populateTransaksiKategoriOptions(tipeTransaksi = '') {
  const txSelect = document.getElementById('txKategori');
  if (!txSelect) return;

  if (!tipeTransaksi) {
    txSelect.innerHTML = '<option value="">&mdash; Pilih Jenis dahulu &mdash;</option>';
    txSelect.disabled  = true;
    return;
  }

  const options = kategoriData.filter(k => k.tipe === tipeTransaksi || k.tipe === 'keduanya');
  txSelect.disabled  = false;
  txSelect.innerHTML = '<option value="">&mdash; Pilih Kategori &mdash;</option>' + options.map(k =>
    `<option value="${escapeHtml(k.nama)}" data-id="${k.id}">${escapeHtml(k.nama)}</option>`
  ).join('');
}

// ─── Utilitas ───────────────────────────────────────────────
function fmt(n) {
  return 'Rp ' + Math.round(n).toLocaleString('id-ID');
}

function today() {
  const d = new Date();
  return d.getFullYear() + '-' +
    String(d.getMonth() + 1).padStart(2, '0') + '-' +
    String(d.getDate()).padStart(2, '0');
}

function currentMonth() {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
}

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

// Format angka input Rupiah (hapus non-digit, tambah titik ribuan)
function formatRupiahInput(input) {
  let val = input.value.replace(/\D/g, '');
  input.dataset.rawValue = val;
  input.value = val ? Number(val).toLocaleString('id-ID') : '';
}

function getRawNominal(inputId) {
  const input = document.getElementById(inputId);
  if (!input) return 0;
  // Coba ambil raw value dulu, fallback ke hapus titik
  const raw = input.dataset.rawValue || input.value.replace(/\./g, '').replace(/,/g, '');
  return parseFloat(raw) || 0;
}
