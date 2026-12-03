// js/05-render.js
// Logika kalkulasi ringkasan keuangan, runway energi hidup, metrik bulanan, dan sinkronisasi saldo kas

// ===== Filter bulan Ringkasan =====
var ovMonth = null; // null = bulan berjalan
function getOverviewKey() { return ovMonth || monthKey(today()); }
function monthLabel(key) {
  try {
    const [y, m] = key.split('-').map(Number);
    return new Intl.DateTimeFormat(APP_LOCALE, { month: 'long', year: 'numeric' }).format(new Date(y, m - 1, 1));
  } catch (_) { return key; }
}
function monthKeysFromRecords(extra) {
  const set = new Set(records.map(r => monthKey(r.record_date)).filter(k => /^\d{4}-\d{2}$/.test(k)));
  set.add(monthKey(today()));
  if (extra) set.add(extra);
  return Array.from(set).sort().reverse();
}
function shiftMonthKey(key, delta) {
  const [y, m] = key.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
}
function renderOverviewMonthFilter() {
  const sel = document.querySelector('#ov-month-select');
  if (!sel) return;
  const cur = getOverviewKey();
  const keys = monthKeysFromRecords(cur);
  const html = keys.map(k => `<option value="${k}">${monthLabel(k)}</option>`).join('');
  if (sel._html !== html || sel._lang !== currentLang) { sel.innerHTML = html; sel._html = html; sel._lang = currentLang; }
  sel.value = cur;
  const isNow = cur === monthKey(today());
  const nextBtn = document.querySelector('#ov-month-next');
  if (nextBtn) nextBtn.disabled = isNow;
  const nowBtn = document.querySelector('#ov-month-now');
  if (nowBtn) nowBtn.hidden = isNow;
  const lbl = isNow ? 'BULAN INI' : monthLabel(cur).toUpperCase();
  document.querySelectorAll('#view-overview .metric-caption').forEach(el => { if (el.textContent !== lbl) el.textContent = lbl; });
  const sub = document.querySelector('#view-overview .spending-panel .panel-heading p');
  if (sub) sub.textContent = isNow ? 'Pengeluaran bulan ini berdasarkan kategori (Klik bar untuk melihat rincian)' : 'Pengeluaran per kategori (Klik bar untuk melihat rincian)';
  const tot = document.querySelector('.spending-summary-badge span');
  if (tot) tot.textContent = isNow ? 'Total pengeluaran bulan ini:' : 'Total pengeluaran:';
}
function setOverviewMonth(key) {
  ovMonth = key && key !== monthKey(today()) ? key : null;
  render();
}
document.querySelector('#ov-month-select')?.addEventListener('change', e => setOverviewMonth(e.target.value));
document.querySelector('#ov-month-prev')?.addEventListener('click', () => setOverviewMonth(shiftMonthKey(getOverviewKey(), -1)));
document.querySelector('#ov-month-next')?.addEventListener('click', () => { if (getOverviewKey() < monthKey(today())) setOverviewMonth(shiftMonthKey(getOverviewKey(), 1)); });
document.querySelector('#ov-month-now')?.addEventListener('click', () => setOverviewMonth(null));

function render() {
  const key = getOverviewKey();
  renderOverviewMonthFilter();
  const current = records.filter(r => monthKey(r.record_date) === key);

  const incomeRecords = current.filter(r => r.kind === 'income');
  const expenseRecords = current.filter(r => r.kind === 'expense');

  const income = incomeRecords.reduce((s, r) => s + Number(r.amount), 0);
  const expense = expenseRecords.reduce((s, r) => s + Number(r.amount), 0);
  const monthBalance = income - expense; // Sisa Saldo / Arus Kas Bersih Bulan Ini

  // Akumulasi seluruh arus kas (All-Time) dari transaksi
  const allIncome = records.filter(r => r.kind === 'income').reduce((s, r) => s + Number(r.amount), 0);
  const allExpense = records.filter(r => r.kind === 'expense').reduce((s, r) => s + Number(r.amount), 0);
  const totalCashBalance = allIncome - allExpense; // Saldo Kas Berjalan

  // Pengeluaran bulanan untuk kalkulasi biaya hidup (3 bulan terakhir)
  const expenseByMonth = {};
  records.filter(r => r.kind === 'expense').forEach(r => {
    const mk = monthKey(r.record_date);
    expenseByMonth[mk] = (expenseByMonth[mk] || 0) + Number(r.amount);
  });
  const lastMonths = Object.keys(expenseByMonth).sort().slice(-3);
  const monthlyCost = lastMonths.length ? lastMonths.reduce((s, k) => s + expenseByMonth[k], 0) / lastMonths.length : 0;

  // Nilai aset tercatat
  const liquidAssets = assets.filter(a => parseAssetName(a.name).isLiquid).reduce((s, a) => s + Number(a.amount), 0);
  const nonLiquidAssets = assets.filter(a => !parseAssetName(a.name).isLiquid).reduce((s, a) => s + Number(a.amount), 0);

  // SINKRONISASI SALDO KAS & RUNWAY:
  // Jika aset likuid belum dicatat manual di tab Aset, gunakan saldo kas positif dari transaksi sebagai energi likuid!
  const effectiveLiquid = liquidAssets > 0 ? liquidAssets : Math.max(0, totalCashBalance);
  const totalAssets = (liquidAssets > 0 ? liquidAssets : Math.max(0, totalCashBalance)) + nonLiquidAssets;
  const runway = monthlyCost > 0 ? (effectiveLiquid / monthlyCost) : 0;

  // 1. Kartu Uang Masuk
  const incomeVal = document.querySelector('#income-value');
  const incomeSub = document.querySelector('#income-sub');
  if (incomeVal) incomeVal.textContent = rupiah(income);
  if (incomeSub) incomeSub.textContent = `${incomeRecords.length} transaksi`;

  // 2. Kartu Uang Keluar
  const expenseVal = document.querySelector('#expense-value');
  const expenseSub = document.querySelector('#expense-sub');
  if (expenseVal) expenseVal.textContent = rupiah(expense);
  if (expenseSub) expenseSub.textContent = `${expenseRecords.length} transaksi`;

  // 3. Kartu Sisa Saldo Bulan Ini (Arus Kas Bersih)
  const balanceVal = document.querySelector('#balance-value');
  const balanceSub = document.querySelector('#balance-sub');
  const balanceIcon = document.querySelector('#balance-icon');
  if (balanceVal) {
    const sign = monthBalance > 0 ? '+' : '';
    balanceVal.textContent = `${sign}${rupiah(monthBalance)}`;
    balanceVal.style.color = monthBalance > 0 ? '#497e29' : (monthBalance < 0 ? '#cb5139' : 'inherit');
  }
  if (balanceSub) {
    const statusText = monthBalance >= 0 ? 'Surplus' : 'Defisit';
    const totalSign = totalCashBalance > 0 ? '+' : '';
    balanceSub.innerHTML = `<span class="${monthBalance >= 0 ? 'surplus' : 'deficit'}">[${statusText}]</span> Akumulasi: ${totalSign}${compact(totalCashBalance)}`;
  }
  if (balanceIcon) {
    balanceIcon.textContent = monthBalance >= 0 ? '⚖' : '↘';
    balanceIcon.className = `metric-icon ${monthBalance >= 0 ? 'green' : 'coral'}`;
  }

  // 4. Kartu Total Aset
  const assetsVal = document.querySelector('#assets-value');
  const assetsSub = document.querySelector('#assets-sub');
  if (assetsVal) {
    assetsVal.textContent = rupiah(totalAssets);
  }
  if (assetsSub) {
    assetsSub.textContent = `Cair: ${compact(effectiveLiquid)} · Tetap: ${compact(nonLiquidAssets)}`;
  }

  // Banner Runway Keuangan
  const runwayMonths = document.querySelector('#runway-months');
  if (runwayMonths) runwayMonths.textContent = runway.toLocaleString(APP_LOCALE, { minimumFractionDigits: 1, maximumFractionDigits: 1 });

  const runwayDays = document.querySelector('#runway-days');
  if (runwayDays) runwayDays.textContent = `${Math.round(runway * 30)} hari`;

  const availLabel = document.querySelector('#available-label');
  if (availLabel) availLabel.textContent = compact(effectiveLiquid);

  const costLabel = document.querySelector('#cost-label');
  if (costLabel) costLabel.textContent = compact(monthlyCost);

  const runwayHelp = document.querySelector('.runway-help span');
  if (runwayHelp) {
    runwayHelp.textContent = monthlyCost
      ? (liquidAssets > 0
          ? 'Perkiraan dari aset cair yang Anda catat dan rata-rata pengeluaran hingga 3 bulan terakhir.'
          : 'Perkiraan dari saldo kas transaksi dan rata-rata pengeluaran hingga 3 bulan terakhir.')
      : 'Catat pengeluaran selama beberapa bulan untuk melihat perkiraan kemampuan bertahan.';
  }

  const spendingTotalEl = document.querySelector('#spending-total-amount');
  if (spendingTotalEl) spendingTotalEl.textContent = rupiah(expense);

  renderSpendingBarChart(expense);
  renderRows();
  if (typeof renderDebtsView === 'function') renderDebtsView();
  if (typeof renderAssetsView === 'function') renderAssetsView();
  if (workspace && !workspace.hidden) renderWorkspace(workspace.dataset.view || 'transactions');

  // Jika modal rincian kategori sedang terbuka saat data berubah, perbarui isinya secara otomatis
  const catDetailDialog = document.querySelector('#category-detail-dialog');
  if (catDetailDialog && catDetailDialog.open && currentDetailCategory) {
    openCategoryDetail(currentDetailCategory, currentDetailPeriod);
  }
}

let currentDetailCategory = null;
let currentDetailPeriod = 'month';

function renderSpendingBarChart(totalExpense) {
  const chartHost = document.querySelector('#horizontal-bar-chart');
  if (!chartHost) return;

  const currentKey = getOverviewKey();
  const byCategory = {};
  records.filter(r => r.kind === 'expense' && monthKey(r.record_date) === currentKey)
    .forEach(r => byCategory[r.category] = (byCategory[r.category] || 0) + Number(r.amount));

  const sortedCategories = Object.entries(byCategory).sort((a, b) => b[1] - a[1]);
  if (!sortedCategories.length || totalExpense <= 0) {
    chartHost.innerHTML = '<div class="empty-state">'+(getOverviewKey()===monthKey(today())?'Belum ada pengeluaran yang dicatat bulan ini.':'Tidak ada pengeluaran pada bulan ini.')+'</div>';
    return;
  }

  const barColors = ['#5a8c43', '#d97736', '#4a7bb0', '#c2537a', '#79589f', '#c9a13b', '#628e82'];
  chartHost.innerHTML = sortedCategories.map(([catName, amount], index) => {
    const percentage = ((amount / totalExpense) * 100).toFixed(1);
    const color = barColors[index % barColors.length];
    return `
      <div class="h-bar-item" data-category="${escapeHtml(catName)}" data-color="${color}" role="button" tabindex="0" title="Klik untuk melihat seluruh rincian transaksi ${escapeHtml(catName)}">
        <div class="h-bar-top">
          <span class="h-bar-title-wrap">
            <i class="h-bar-color-dot" style="background: ${color};"></i>
            <span style="font-weight: 500; color: #27382f;">${escapeHtml(catName)}</span>
          </span>
          <b style="font-family: var(--mono); color: #27382f;">${rupiah(amount)}</b>
        </div>
        <div class="h-bar-track">
          <div class="h-bar-fill" style="width: ${percentage}%; background: ${color};"></div>
        </div>
        <div class="h-bar-bottom">
          <span class="h-bar-label"><span class="h-bar-view-hint">· Lihat rincian ↗</span></span>
          <span class="h-bar-percentage">${percentage}% dari total pengeluaran</span>
        </div>
      </div>
    `;
  }).join('');

  // Event listener klik & keyboard pada tiap bar kategori untuk membuka rincian
  chartHost.querySelectorAll('.h-bar-item').forEach(item => {
    const catName = item.dataset.category;
    item.addEventListener('click', () => openCategoryDetail(catName, 'month'));
    item.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openCategoryDetail(catName, 'month');
      }
    });
  });
}

function openCategoryDetail(catName, period = 'month') {
  currentDetailCategory = catName;
  currentDetailPeriod = period;

  const dialog = document.querySelector('#category-detail-dialog');
  if (!dialog) return;

  const currentKey = getOverviewKey();
  let filtered = [];
  if (period === 'month') {
    filtered = records.filter(r => r.kind === 'expense' && r.category === catName && monthKey(r.record_date) === currentKey);
  } else {
    filtered = records.filter(r => r.kind === 'expense' && r.category === catName);
  }

  // Urutkan transaksi terbaru lebih dahulu (tanggal dan created_at)
  filtered.sort((a, b) => b.record_date.localeCompare(a.record_date) || (new Date(b.created_at || 0) - new Date(a.created_at || 0)));

  const totalCat = filtered.reduce((s, r) => s + Number(r.amount), 0);

  // Total pengeluaran pada periode yang dipilih untuk persentase
  let periodTotalExpense = 0;
  if (period === 'month') {
    periodTotalExpense = records.filter(r => r.kind === 'expense' && monthKey(r.record_date) === currentKey).reduce((s, r) => s + Number(r.amount), 0);
  } else {
    periodTotalExpense = records.filter(r => r.kind === 'expense').reduce((s, r) => s + Number(r.amount), 0);
  }
  const pct = periodTotalExpense > 0 ? ((totalCat / periodTotalExpense) * 100).toFixed(1) : '0.0';

  // Dapatkan warna bar yang sesuai untuk kategori ini
  const barEl = document.querySelector(`.h-bar-item[data-category="${CSS.escape(catName)}"]`);
  const catColor = (barEl && barEl.dataset.color) ? barEl.dataset.color : '#5a8c43';

  // Isi teks header modal
  const titleEl = document.querySelector('#cat-detail-title');
  if (titleEl) titleEl.textContent = catName;

  const colorPill = document.querySelector('#cat-detail-color-pill');
  if (colorPill) colorPill.style.background = catColor;

  const totalEl = document.querySelector('#cat-detail-total');
  if (totalEl) totalEl.textContent = rupiah(totalCat);

  const metaEl = document.querySelector('#cat-detail-meta');
  if (metaEl) {
    metaEl.textContent = `${filtered.length} transaksi · ${pct}% dari total pengeluaran${period === 'month' ? (currentKey === monthKey(today()) ? ' bulan ini' : ` (${monthLabel(currentKey)})`) : ' sepanjang waktu'}`;
  }

  // Update status tab aktif
  const monthTab = document.querySelector('#tab-cat-month');
  const allTab = document.querySelector('#tab-cat-all');
  if (monthTab) monthTab.classList.toggle('active', period === 'month');
  if (allTab) allTab.classList.toggle('active', period === 'all');

  // Render daftar item transaksi kategori
  const listEl = document.querySelector('#cat-detail-tx-list');
  if (listEl) {
    if (!filtered.length) {
      listEl.innerHTML = `<div class="empty-state" style="padding:32px 16px;">Belum ada catatan transaksi untuk kategori <b>${escapeHtml(catName)}</b> ${period === 'month' ? 'di bulan ini' : 'sepanjang waktu'}.</div>`;
    } else {
      listEl.innerHTML = filtered.map(tx => {
        let dateFormatted = tx.record_date;
        try {
          dateFormatted = new Intl.DateTimeFormat(APP_LOCALE, { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(tx.record_date + 'T00:00:00'));
        } catch (e) {}
        return `
          <div class="cat-tx-row">
            <div class="cat-tx-info">
              <span class="cat-tx-icon">↗</span>
              <div>
                <strong class="cat-tx-title">${escapeHtml(tx.title)}</strong>
                <span class="cat-tx-date">${escapeHtml(dateFormatted)}</span>
              </div>
            </div>
            <div class="cat-tx-meta-right">
              <strong class="cat-tx-amount">− ${rupiah(tx.amount)}</strong>
              <div class="cat-tx-actions">
                <button type="button" class="text-button" data-edit-detail-tx="${tx.id}">Edit</button>
                <button type="button" class="text-button danger" data-delete-detail-tx="${tx.id}">Hapus</button>
              </div>
            </div>
          </div>
        `;
      }).join('');

      // Hubungkan tombol edit
      listEl.querySelectorAll('[data-edit-detail-tx]').forEach(btn => {
        btn.addEventListener('click', () => {
          dialog.close();
          if (typeof openEditTransaction === 'function') {
            openEditTransaction(btn.dataset.editDetailTx);
          }
        });
      });

      // Hubungkan tombol hapus
      listEl.querySelectorAll('[data-delete-detail-tx]').forEach(btn => {
        btn.addEventListener('click', async () => {
          const txId = btn.dataset.deleteDetailTx;
          if (typeof deleteRecord === 'function') {
            await deleteRecord(txId);
            if (currentDetailCategory && dialog.open) {
              openCategoryDetail(currentDetailCategory, currentDetailPeriod);
            }
          }
        });
      });
    }
  }

  // Hubungkan event klik Tab
  if (monthTab && !monthTab._boundCat) {
    monthTab._boundCat = true;
    monthTab.addEventListener('click', () => {
      if (currentDetailCategory) openCategoryDetail(currentDetailCategory, 'month');
    });
  }
  if (allTab && !allTab._boundCat) {
    allTab._boundCat = true;
    allTab.addEventListener('click', () => {
      if (currentDetailCategory) openCategoryDetail(currentDetailCategory, 'all');
    });
  }

  // Hubungkan tombol tambah transaksi baru di kategori ini
  const addTxBtn = document.querySelector('#cat-detail-add-tx');
  if (addTxBtn && !addTxBtn._boundCat) {
    addTxBtn._boundCat = true;
    addTxBtn.addEventListener('click', () => {
      dialog.close();
      if (typeof openAddTransactionDialog === 'function') {
        openAddTransactionDialog();
        const catSelect = document.querySelector('#transaction-category-select');
        if (catSelect && currentDetailCategory) {
          catSelect.value = currentDetailCategory;
        }
      }
    });
  }

  // Hubungkan tombol filter di tabel utama
  const filterTableBtn = document.querySelector('#cat-detail-filter-table');
  if (filterTableBtn && !filterTableBtn._boundCat) {
    filterTableBtn._boundCat = true;
    filterTableBtn.addEventListener('click', () => {
      dialog.close();
      const searchInput = document.querySelector('#tx-search-input');
      if (searchInput && currentDetailCategory) {
        searchInput.value = currentDetailCategory;
        txSearchQuery = currentDetailCategory;
        if (typeof switchTab === 'function') {
          switchTab('transactions');
        }
        if (typeof renderRows === 'function') renderRows();
      }
    });
  }

  // Hubungkan tombol tutup dialog
  dialog.querySelectorAll('.close-cat-dialog, .close-button').forEach(btn => {
    if (!btn._boundCatClose) {
      btn._boundCatClose = true;
      btn.addEventListener('click', () => dialog.close());
    }
  });

  if (!dialog.open) {
    dialog.showModal();
  }
}

