const API_URL =
  "https://script.google.com/macros/s/AKfycbw6mSEHbp1ukKQdV6Xegpc7PDwWNUMONvtmGoED1E0LtFDFZhtP897p3p6oLlypaAc-AA/exec";

// Pengambilan Data Awal dari Cache Lokal (jika ada)
let appData = JSON.parse(localStorage.getItem("appData")) || {
  keuangan: [],
  olahraga: [],
};
let financeChartInstance = null;
let sportChartInstance = null;

// Pengaturan Global Grafis Chart.js (Tema Gelap)
Chart.defaults.color = "#64748b";
Chart.defaults.font.family = "'Inter', sans-serif";
Chart.defaults.scale.grid.color = "rgba(51, 65, 85, 0.3)";

document.addEventListener("DOMContentLoaded", () => {
  setCurrentDateHeader();
  setDefaultDates();
  renderData(); // Tampilkan data cepat dari cache terlebih dahulu
  fetchData(); // Tarik data segar dari awan Google Sheet

  // Pendaftaran Service Worker PWA
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker
      .register("sw.js")
      .catch((err) => console.log("SW Error:", err));
  }
});

// Manajemen Navigasi Halaman
function navigate(pageId) {
  document
    .querySelectorAll(".page")
    .forEach((el) => el.classList.remove("active"));
  document.getElementById(`page-${pageId}`).classList.add("active");

  document.querySelectorAll(".nav-btn").forEach((btn) => {
    btn.classList.remove(
      "text-cyan-400",
      "text-emerald-400",
      "bg-slate-800/50",
    );
    btn.classList.add("text-slate-500");
    btn
      .querySelector("i")
      .classList.remove(
        "drop-shadow-[0_0_8px_rgba(34,211,238,0.6)]",
        "drop-shadow-[0_0_8px_rgba(16,185,129,0.6)]",
      );

    if (btn.dataset.target === pageId) {
      btn.classList.remove("text-slate-500");
      btn.classList.add("bg-slate-800/50");
      if (pageId === "sport") {
        btn.classList.add("text-emerald-400");
        btn
          .querySelector("i")
          .classList.add("drop-shadow-[0_0_8px_rgba(16,185,129,0.6)]");
      } else {
        btn.classList.add("text-cyan-400");
        btn
          .querySelector("i")
          .classList.add("drop-shadow-[0_0_8px_rgba(34,211,238,0.6)]");
      }
    }
  });
}

function setCurrentDateHeader() {
  const options = { weekday: "short", day: "numeric", month: "short" };
  document.getElementById("current-date").textContent =
    new Date().toLocaleDateString("id-ID", options);
}

function setDefaultDates() {
  const today = new Date().toISOString().split("T")[0];
  document.getElementById("fin-date").value = today;
  document.getElementById("spo-date").value = today;
}

function showLoading(show) {
  document.getElementById("loading").style.display = show ? "flex" : "none";
}

function showToast(msg) {
  const toast = document.getElementById("toast");
  document.getElementById("toast-msg").textContent = msg;
  toast.classList.remove("opacity-0", "translate-y-8");
  setTimeout(() => {
    toast.classList.add("opacity-0", "translate-y-8");
  }, 3000);
}

function updateSyncStatus(status) {
  const el = document.getElementById("sync-status");
  if (status === "syncing") {
    el.innerHTML = `<i class="fa-solid fa-rotate animate-spin mr-1 text-cyan-400"></i> Syncing`;
  } else if (status === "offline") {
    el.innerHTML = `<i class="fa-solid fa-cloud-arrow-down mr-1 text-rose-400"></i> Offline`;
  } else {
    el.innerHTML = `<i class="fa-solid fa-cloud-check mr-1 text-emerald-400"></i> Synced`;
  }
}

// Komunikasi API dengan Google Sheets via Apps Script
async function fetchData() {
  showLoading(true);
  updateSyncStatus("syncing");
  try {
    const response = await fetch(API_URL);
    const data = await response.json();
    appData = data;
    localStorage.setItem("appData", JSON.stringify(appData));
    renderData();
    updateSyncStatus("synced");
  } catch (error) {
    console.error("Mode Offline Aktif:", error);
    updateSyncStatus("offline");
  }
  showLoading(false);
}

async function saveData(sheetName, rowData) {
  showLoading(true);
  updateSyncStatus("syncing");

  // Update Optimistik: Masukkan langsung ke UI lokal agar respons kilat
  appData[sheetName].push(rowData);
  renderData();

  try {
    await fetch(API_URL, {
      method: "POST",
      body: JSON.stringify({
        action: "insert",
        sheet: sheetName,
        row: Object.values(rowData),
      }),
    });
    showToast("Data Tersinkronisasi Cloud!");
    updateSyncStatus("synced");
  } catch (error) {
    showToast("Gagal cloud, disimpan lokal.");
    localStorage.setItem("appData", JSON.stringify(appData));
    updateSyncStatus("offline");
  }
  showLoading(false);
}

// Event Penanganan Formulir
document.getElementById("form-finance").addEventListener("submit", (e) => {
  e.preventDefault();
  const row = {
    id: Date.now().toString(),
    tanggal: document.getElementById("fin-date").value,
    jenis: document.getElementById("fin-type").value,
    kategori: document.getElementById("fin-category").value,
    jumlah: document.getElementById("fin-amount").value,
    keterangan: document.getElementById("fin-note").value,
  };
  saveData("keuangan", row);
  e.target.reset();
  setDefaultDates();
});

document.getElementById("form-sport").addEventListener("submit", (e) => {
  e.preventDefault();
  const row = {
    id: Date.now().toString(),
    tanggal: document.getElementById("spo-date").value,
    aktivitas: document.getElementById("spo-activity").value,
    durasi: document.getElementById("spo-duration").value,
    kalori: document.getElementById("spo-calories").value,
    keterangan: document.getElementById("spo-note").value,
  };
  saveData("olahraga", row);
  e.target.reset();
  setDefaultDates();
});

// Merender Seluruh Elemen UI & Menggambar Grafik
function renderData() {
  // 1. Akumulasi Data untuk Dasbor Utama
  let totalSaldo = 0;
  appData.keuangan.forEach((item) => {
    if (item.jenis === "Pemasukan") totalSaldo += Number(item.jumlah);
    else totalSaldo -= Number(item.jumlah);
  });
  document.getElementById("dash-saldo").textContent =
    `Rp ${totalSaldo.toLocaleString("id-ID")}`;
  document.getElementById("dash-saldo").className =
    totalSaldo >= 0
      ? "text-lg font-bold text-cyan-400 tracking-tight"
      : "text-lg font-bold text-rose-400 tracking-tight";

  let totalKalori = appData.olahraga.reduce(
    (acc, curr) => acc + Number(curr.kalori),
    0,
  );
  document.getElementById("dash-kalori").textContent = `${totalKalori} kcal`;

  // 2. Tampilkan Daftar Riwayat Finansial
  const listFin = document.getElementById("list-finance");
  listFin.innerHTML = appData.keuangan
    .slice()
    .reverse()
    .map(
      (item) => `
        <div class="glass-card p-3 rounded-xl flex justify-between items-center border-l-4 ${item.jenis === "Pemasukan" ? "border-cyan-500" : "border-rose-500"}">
            <div>
                <p class="font-bold text-slate-200 text-sm">${item.kategori}</p>
                <p class="text-[11px] text-slate-400">${item.tanggal} ${item.keterangan ? "• " + item.keterangan : ""}</p>
            </div>
            <p class="font-bold text-sm ${item.jenis === "Pemasukan" ? "text-cyan-400" : "text-rose-400"}">
                ${item.jenis === "Pemasukan" ? "+" : "-"}Rp ${Number(item.jumlah).toLocaleString("id-ID")}
            </p>
        </div>
    `,
    )
    .join("");

  // 3. Tampilkan Daftar Riwayat Olahraga
  const listSpo = document.getElementById("list-sport");
  listSpo.innerHTML = appData.olahraga
    .slice()
    .reverse()
    .map(
      (item) => `
        <div class="glass-card p-3 rounded-xl flex justify-between items-center border-l-4 border-emerald-500">
            <div>
                <p class="font-bold text-slate-200 text-sm">${item.aktivitas}</p>
                <p class="text-[11px] text-slate-400">${item.tanggal} • <i class="fa-regular fa-clock"></i> ${item.durasi}m</p>
            </div>
            <div>
                <p class="font-bold text-emerald-400 text-sm">${item.kalori} kcal</p>
            </div>
        </div>
    `,
    )
    .join("");

  // 4. Perbarui Tampilan Grafik Interaktif
  renderCharts();
}

function renderCharts() {
  // --- Inisialisasi Grafik Keuangan (Donut Chart) ---
  const ctxFin = document.getElementById("financeChart").getContext("2d");
  let pem = 0,
    peng = 0;
  appData.keuangan.forEach((i) => {
    if (i.jenis === "Pemasukan") pem += Number(i.jumlah);
    else peng += Number(i.jumlah);
  });

  if (financeChartInstance) financeChartInstance.destroy();

  financeChartInstance = new Chart(ctxFin, {
    type: "doughnut",
    data: {
      labels: ["Pemasukan", "Pengeluaran"],
      datasets: [
        {
          data: [pem, peng],
          backgroundColor: [
            "rgba(34, 211, 238, 0.8)",
            "rgba(244, 63, 94, 0.8)",
          ],
          borderColor: ["#22d3ee", "#f43f5e"],
          borderWidth: 1,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: "75%",
      plugins: {
        legend: {
          position: "bottom",
          labels: { color: "#cbd5e1", usePointStyle: true },
        },
      },
    },
  });

  // --- Inisialisasi Grafik Olahraga (Bar Chart) ---
  const ctxSpo = document.getElementById("sportChart").getContext("2d");
  const recentSports = appData.olahraga.slice(-5); // Ambil 5 entri olahraga terakhir
  const spoLabels = recentSports.map((i) => i.aktivitas);
  const spoData = recentSports.map((i) => Number(i.kalori));

  if (sportChartInstance) sportChartInstance.destroy();

  sportChartInstance = new Chart(ctxSpo, {
    type: "bar",
    data: {
      labels: spoLabels.length ? spoLabels : ["Belum ada data"],
      datasets: [
        {
          label: "Kalori Terbakar",
          data: spoData.length ? spoData : [0],
          backgroundColor: "rgba(16, 185, 129, 0.7)",
          borderColor: "#10b981",
          borderWidth: 1,
          borderRadius: 4,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        y: {
          beginAtZero: true,
          grid: { color: "rgba(51, 65, 85, 0.3)" },
          border: { display: false },
        },
        x: { grid: { display: false }, border: { display: false } },
      },
      plugins: {
        legend: { display: false },
      },
    },
  });
}
