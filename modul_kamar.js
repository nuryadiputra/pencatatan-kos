// ============================================================
// FILE   : modul_kamar.js
// WBS    : 3.4 - Coding Modul Data Kamar dan Status Hunian
// Sistem : SiKuKos - Sistem Informasi Keuangan Kos
// Fungsi : Menampilkan grid status kamar (terisi/kosong/tunggakan)
//          beserta info penyewa, dan memperbarui status otomatis
//          setiap kali ada transaksi sewa baru masuk (SCP-05)
// ============================================================

// Render grid kartu kamar dengan status terkini
function renderKamar(){
  const grid = document.getElementById('kamarGrid');

  if(kamarData.length === 0){
    grid.innerHTML = '<div style="grid-column:1/-1;text-align:center;color:var(--muted);padding:24px;border:1px dashed var(--border);border-radius:12px;background:var(--card);">Belum ada data kamar</div>';
  } else {
    grid.innerHTML = kamarData.map(k => {
    // Tentukan kelas warna border atas kartu
    const cls = k.status === 'kosong' ? 'kosong' : (k.lunas ? 'terisi' : 'tunggakan');
    const no = escapeHtml(k.no);
    const tenant = escapeHtml(k.tenant || '-');
    const harga = k.harga === null ? '-' : `${fmt(k.harga)}/bln`;

    // Label status dengan indikator warna
    const statusLabel = k.status === 'kosong'
      ? '<span class="kamar-status" style="color:var(--muted)">Kosong</span>'
      : k.lunas
        ? '<span class="kamar-status green">Lunas</span>'
        : '<span class="kamar-status red">Belum Bayar</span>';

    return `<div class="kamar-card ${cls}">
      <div class="kamar-no">K.${no}</div>
      ${statusLabel}
      <div class="kamar-tenant">${tenant}</div>
      <div class="kamar-harga">${harga}</div>
    </div>`;
    }).join('');
  }

  // Update ringkasan statistik kamar
  const total = kamarData.length;
  const terisi  = kamarData.filter(k => k.status === 'terisi').length;
  const kosong  = kamarData.filter(k => k.status === 'kosong').length;
  const tunggak = kamarData.filter(k => k.status === 'terisi' && !k.lunas).length;

  document.getElementById('kamarTotal').textContent = total;
  document.getElementById('kamarTerisi').textContent = terisi;
  document.getElementById('kamarKosong').textContent = kosong;
  document.getElementById('kamarTunggak').textContent = tunggak;
}
