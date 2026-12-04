// Video Game Sales Analytics & Machine Learning Dashboard

let currentFilters = {
    platform: 'All',
    genre: 'All',
    publisher: 'All',
    year_start: '',
    year_end: '',
    search: ''
};

let currentPage = 1;
let currentPerPage = 10;
let currentSortBy = 'global_sales';
let currentSortOrder = 'DESC';

// ApexCharts Instances
let yearlyChart = null;
let platformChart = null;
let genreChart = null;
let regionChart = null;
let publisherChart = null;

// Initialize on DOM Ready
document.addEventListener('DOMContentLoaded', () => {
    initTheme();
    setupNavigation();
    setupEventListeners();
    loadFilterOptions();
    loadDashboardData();
    loadGamesTable();
    loadMLMetrics();
    loadCorrelationData();
    loadEraData();
});

// Theme Management
function initTheme() {
    const savedTheme = localStorage.getItem('vgsales_theme') || 'dark';
    document.documentElement.setAttribute('data-theme', savedTheme);
    updateThemeIcon(savedTheme);
}

function toggleTheme() {
    const current = document.documentElement.getAttribute('data-theme') || 'dark';
    const next = current === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem('vgsales_theme', next);
    updateThemeIcon(next);
    // Reload charts with updated theme colors
    loadCharts();
}

function updateThemeIcon(theme) {
    const btn = document.getElementById('theme-toggle-btn');
    if (btn) {
        btn.innerHTML = theme === 'dark' ? '<i class="bi bi-sun"></i>' : '<i class="bi bi-moon-stars"></i>';
    }
}

// Navigation between Dashboard Tabs
function setupNavigation() {
    const navItems = document.querySelectorAll('.nav-item[data-tab]');
    navItems.forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            navItems.forEach(n => n.classList.remove('active'));
            item.classList.add('active');

            const targetTab = item.getAttribute('data-tab');
            document.querySelectorAll('.tab-view').forEach(view => {
                view.style.display = view.id === `${targetTab}-view` ? 'block' : 'none';
            });

            // Update page title
            const titles = {
                'overview': 'Executive Dashboard & KPIs',
                'explorer': 'Game Data Explorer & Records (CRUD)',
                'predictor': 'AI Sales Predictor & Simulator',
                'insights': 'Market Analysis & Historical Eras'
            };
            document.getElementById('page-header-title').textContent = titles[targetTab] || 'Dashboard';

            if (targetTab === 'overview') {
                setTimeout(() => {
                    if (yearlyChart) yearlyChart.windowResize();
                    if (platformChart) platformChart.windowResize();
                    if (genreChart) genreChart.windowResize();
                    if (regionChart) regionChart.windowResize();
                    if (publisherChart) publisherChart.windowResize();
                }, 100);
            }
        });
    });
}

// Event Listeners for Filters, Search, Modals
function setupEventListeners() {
    // Filter controls
    document.getElementById('filter-platform').addEventListener('change', onFilterChange);
    document.getElementById('filter-genre').addEventListener('change', onFilterChange);
    document.getElementById('filter-year-start').addEventListener('change', onFilterChange);
    document.getElementById('filter-year-end').addEventListener('change', onFilterChange);

    // Reset filters
    document.getElementById('btn-reset-filters').addEventListener('click', resetFilters);

    // Search input debounced
    let debounceTimer = null;
    const searchInput = document.getElementById('table-search-input');
    if (searchInput) {
        searchInput.addEventListener('input', (e) => {
            clearTimeout(debounceTimer);
            debounceTimer = setTimeout(() => {
                currentFilters.search = e.target.value.trim();
                currentPage = 1;
                loadGamesTable();
            }, 350);
        });
    }

    // Per Page Select
    const perPageSelect = document.getElementById('per-page-select');
    if (perPageSelect) {
        perPageSelect.addEventListener('change', (e) => {
            currentPerPage = parseInt(e.target.value);
            currentPage = 1;
            loadGamesTable();
        });
    }

    // Add Game Modal
    document.getElementById('btn-open-add-modal').addEventListener('click', () => openGameModal());
    document.getElementById('btn-close-modal').addEventListener('click', closeGameModal);
    document.getElementById('btn-cancel-modal').addEventListener('click', closeGameModal);

    // Auto-calculate Global Sales in modal inputs
    ['modal-na-sales', 'modal-eu-sales', 'modal-jp-sales', 'modal-other-sales'].forEach(id => {
        const inp = document.getElementById(id);
        if (inp) {
            inp.addEventListener('input', updateModalGlobalSales);
        }
    });

    // Save Game form submit
    document.getElementById('game-modal-form').addEventListener('submit', handleGameFormSubmit);

    // AI Predictor form submit
    document.getElementById('predictor-form').addEventListener('submit', handlePredictorSubmit);

    // Export CSV button
    document.getElementById('btn-export-csv').addEventListener('click', exportCSV);

    // Theme toggle button
    const themeBtn = document.getElementById('theme-toggle-btn');
    if (themeBtn) themeBtn.addEventListener('click', toggleTheme);
}

function onFilterChange() {
    currentFilters.platform = document.getElementById('filter-platform').value;
    currentFilters.genre = document.getElementById('filter-genre').value;
    currentFilters.year_start = document.getElementById('filter-year-start').value;
    currentFilters.year_end = document.getElementById('filter-year-end').value;

    currentPage = 1;
    loadDashboardData();
    loadGamesTable();
}

function resetFilters() {
    document.getElementById('filter-platform').value = 'All';
    document.getElementById('filter-genre').value = 'All';
    document.getElementById('filter-year-start').value = '';
    document.getElementById('filter-year-end').value = '';
    const searchInp = document.getElementById('table-search-input');
    if (searchInp) searchInp.value = '';

    currentFilters = {
        platform: 'All',
        genre: 'All',
        publisher: 'All',
        year_start: '',
        year_end: '',
        search: ''
    };

    currentPage = 1;
    loadDashboardData();
    loadGamesTable();
}

// Build query parameter string
function buildQueryParams() {
    const params = new URLSearchParams();
    if (currentFilters.platform && currentFilters.platform !== 'All') params.append('platform', currentFilters.platform);
    if (currentFilters.genre && currentFilters.genre !== 'All') params.append('genre', currentFilters.genre);
    if (currentFilters.publisher && currentFilters.publisher !== 'All') params.append('publisher', currentFilters.publisher);
    if (currentFilters.year_start) params.append('year_start', currentFilters.year_start);
    if (currentFilters.year_end) params.append('year_end', currentFilters.year_end);
    if (currentFilters.search) params.append('search', currentFilters.search);
    return params.toString();
}

// Load Dropdown Options
async function loadFilterOptions() {
    try {
        const res = await fetch('/api/filters');
        const json = await res.json();
        if (json.success) {
            const { platforms, genres, publishers, min_year, max_year } = json.data;

            // Platforms
            const platSelect = document.getElementById('filter-platform');
            platSelect.innerHTML = '<option value="All">All Platforms</option>';
            platforms.forEach(p => {
                platSelect.innerHTML += `<option value="${p}">${p}</option>`;
            });

            // Genres
            const genreSelect = document.getElementById('filter-genre');
            genreSelect.innerHTML = '<option value="All">All Genres</option>';
            genres.forEach(g => {
                genreSelect.innerHTML += `<option value="${g}">${g}</option>`;
            });

            // Populate Modal & Predictor selects
            const modalPlat = document.getElementById('modal-platform');
            modalPlat.innerHTML = '';
            platforms.forEach(p => {
                modalPlat.innerHTML += `<option value="${p}">${p}</option>`;
            });

            const modalGenre = document.getElementById('modal-genre');
            modalGenre.innerHTML = '';
            genres.forEach(g => {
                modalGenre.innerHTML += `<option value="${g}">${g}</option>`;
            });

            const predPlat = document.getElementById('pred-platform');
            predPlat.innerHTML = '';
            platforms.forEach(p => {
                predPlat.innerHTML += `<option value="${p}">${p}</option>`;
            });

            const predGenre = document.getElementById('pred-genre');
            predGenre.innerHTML = '';
            genres.forEach(g => {
                predGenre.innerHTML += `<option value="${g}">${g}</option>`;
            });

            const predPub = document.getElementById('pred-publisher');
            predPub.innerHTML = '';
            publishers.forEach(pub => {
                predPub.innerHTML += `<option value="${pub}">${pub}</option>`;
            });
        }
    } catch (err) {
        console.error('Failed to load filter options:', err);
    }
}

// Load KPIs & Charts
async function loadDashboardData() {
    loadKPIs();
    loadCharts();
}

async function loadKPIs() {
    try {
        const q = buildQueryParams();
        const res = await fetch(`/api/stats?${q}`);
        const json = await res.json();
        if (json.success) {
            const d = json.data;
            document.getElementById('kpi-total-games').textContent = d.total_games.toLocaleString();
            document.getElementById('kpi-global-revenue').textContent = `$${d.total_global_sales.toLocaleString()}M`;
            document.getElementById('kpi-top-platform').textContent = d.top_platform;
            document.getElementById('kpi-top-genre').textContent = d.top_genre;
            document.getElementById('kpi-top-publisher').textContent = d.top_publisher;
            document.getElementById('kpi-na-share').textContent = `${d.na_percentage}%`;

            // Regional pills
            document.getElementById('kpi-na-sub').textContent = `$${d.total_na_sales}M NA`;
            document.getElementById('kpi-eu-sub').textContent = `$${d.total_eu_sales}M EU`;
            document.getElementById('kpi-jp-sub').textContent = `$${d.total_jp_sales}M JP`;
        }
    } catch (err) {
        console.error('Failed to load KPIs:', err);
    }
}

async function loadCharts() {
    const isDark = document.documentElement.getAttribute('data-theme') !== 'light';
    const textColor = isDark ? '#94a3b8' : '#475569';
    const gridColor = isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(0, 0, 0, 0.06)';
    const q = buildQueryParams();

    // 1. Yearly Trend
    try {
        const res = await fetch(`/api/charts/yearly?${q}`);
        const json = await res.json();
        if (json.success && json.data.length > 0) {
            const years = json.data.map(d => d.year);
            const globalData = json.data.map(d => d.global_sales);
            const naData = json.data.map(d => d.na_sales);
            const euData = json.data.map(d => d.eu_sales);
            const jpData = json.data.map(d => d.jp_sales);

            const options = {
                series: [
                    { name: 'Global Sales', data: globalData },
                    { name: 'North America', data: naData },
                    { name: 'Europe', data: euData },
                    { name: 'Japan', data: jpData }
                ],
                chart: {
                    type: 'area',
                    height: 350,
                    toolbar: { show: false },
                    background: 'transparent'
                },
                colors: ['#06b6d4', '#3b82f6', '#8b5cf6', '#f59e0b'],
                fill: {
                    type: 'gradient',
                    gradient: {
                        shadeIntensity: 1,
                        opacityFrom: 0.45,
                        opacityTo: 0.05,
                        stops: [0, 95, 100]
                    }
                },
                stroke: { curve: 'smooth', width: [3, 2, 2, 2] },
                dataLabels: { enabled: false },
                xaxis: {
                    categories: years,
                    labels: { style: { colors: textColor } },
                    axisBorder: { show: false },
                    axisTicks: { show: false }
                },
                yaxis: {
                    labels: {
                        style: { colors: textColor },
                        formatter: val => `${val.toFixed(0)}M`
                    }
                },
                grid: { borderColor: gridColor },
                tooltip: { theme: isDark ? 'dark' : 'light' },
                legend: { labels: { colors: textColor }, position: 'top' }
            };

            if (yearlyChart) yearlyChart.destroy();
            yearlyChart = new ApexCharts(document.querySelector("#chart-yearly-trend"), options);
            yearlyChart.render();
        }
    } catch (e) { console.error('Yearly chart error:', e); }

    // 2. Platform Sales
    try {
        const res = await fetch(`/api/charts/platforms?limit=10&${q}`);
        const json = await res.json();
        if (json.success && json.data.length > 0) {
            const platforms = json.data.map(d => d.platform);
            const sales = json.data.map(d => d.total_sales);

            const options = {
                series: [{ name: 'Global Revenue ($M)', data: sales }],
                chart: {
                    type: 'bar',
                    height: 320,
                    toolbar: { show: false },
                    background: 'transparent'
                },
                colors: ['#3b82f6'],
                plotOptions: {
                    bar: {
                        borderRadius: 6,
                        horizontal: false,
                        columnWidth: '55%',
                        distributed: true
                    }
                },
                colors: ['#06b6d4', '#3b82f6', '#8b5cf6', '#10b981', '#f59e0b', '#ec4899', '#6366f1', '#14b8a6', '#f97316', '#a855f7'],
                dataLabels: { enabled: false },
                legend: { show: false },
                xaxis: {
                    categories: platforms,
                    labels: { style: { colors: textColor } },
                    axisBorder: { show: false }
                },
                yaxis: {
                    labels: {
                        style: { colors: textColor },
                        formatter: val => `${val.toFixed(0)}M`
                    }
                },
                grid: { borderColor: gridColor },
                tooltip: { theme: isDark ? 'dark' : 'light' }
            };

            if (platformChart) platformChart.destroy();
            platformChart = new ApexCharts(document.querySelector("#chart-platform-sales"), options);
            platformChart.render();
        }
    } catch (e) { console.error('Platform chart error:', e); }

    // 3. Genre Market Share Donut
    try {
        const res = await fetch(`/api/charts/genres?${q}`);
        const json = await res.json();
        if (json.success && json.data.length > 0) {
            const genres = json.data.map(d => d.genre);
            const sales = json.data.map(d => d.total_sales);

            const options = {
                series: sales,
                labels: genres,
                chart: {
                    type: 'donut',
                    height: 320,
                    background: 'transparent'
                },
                colors: ['#06b6d4', '#3b82f6', '#8b5cf6', '#10b981', '#f59e0b', '#ec4899', '#6366f1', '#14b8a6', '#f97316', '#a855f7', '#0ea5e9', '#64748b'],
                legend: {
                    position: 'bottom',
                    labels: { colors: textColor }
                },
                stroke: { show: false },
                tooltip: { theme: isDark ? 'dark' : 'light' },
                plotOptions: {
                    pie: {
                        donut: {
                            size: '68%',
                            labels: {
                                show: true,
                                name: { color: textColor },
                                value: {
                                    color: isDark ? '#fff' : '#0f172a',
                                    formatter: val => `${parseFloat(val).toFixed(1)}M`
                                },
                                total: {
                                    show: true,
                                    label: 'Top Genres',
                                    color: textColor
                                }
                            }
                        }
                    }
                }
            };

            if (genreChart) genreChart.destroy();
            genreChart = new ApexCharts(document.querySelector("#chart-genre-distribution"), options);
            genreChart.render();
        }
    } catch (e) { console.error('Genre chart error:', e); }

    // 4. Regional Distribution
    try {
        const res = await fetch(`/api/stats?${q}`);
        const json = await res.json();
        if (json.success) {
            const d = json.data;
            const options = {
                series: [d.total_na_sales, d.total_eu_sales, d.total_jp_sales, d.total_other_sales],
                labels: ['North America', 'Europe', 'Japan', 'Other Regions'],
                chart: {
                    type: 'pie',
                    height: 320,
                    background: 'transparent'
                },
                colors: ['#3b82f6', '#8b5cf6', '#f59e0b', '#10b981'],
                legend: {
                    position: 'bottom',
                    labels: { colors: textColor }
                },
                stroke: { show: false },
                tooltip: { theme: isDark ? 'dark' : 'light' }
            };

            if (regionChart) regionChart.destroy();
            regionChart = new ApexCharts(document.querySelector("#chart-regional-distribution"), options);
            regionChart.render();
        }
    } catch (e) { console.error('Region chart error:', e); }

    // 5. Publisher Rankings
    try {
        const res = await fetch(`/api/charts/publishers?limit=8&${q}`);
        const json = await res.json();
        if (json.success && json.data.length > 0) {
            const pubs = json.data.map(d => d.publisher);
            const sales = json.data.map(d => d.total_sales);

            const options = {
                series: [{ name: 'Global Revenue ($M)', data: sales }],
                chart: {
                    type: 'bar',
                    height: 320,
                    toolbar: { show: false },
                    background: 'transparent'
                },
                plotOptions: {
                    bar: {
                        borderRadius: 6,
                        horizontal: true,
                        barHeight: '60%'
                    }
                },
                colors: ['#06b6d4'],
                dataLabels: { enabled: false },
                xaxis: {
                    categories: pubs,
                    labels: {
                        style: { colors: textColor },
                        formatter: val => `${val.toFixed(0)}M`
                    },
                    axisBorder: { show: false }
                },
                yaxis: {
                    labels: { style: { colors: textColor } }
                },
                grid: { borderColor: gridColor },
                tooltip: { theme: isDark ? 'dark' : 'light' }
            };

            if (publisherChart) publisherChart.destroy();
            publisherChart = new ApexCharts(document.querySelector("#chart-publisher-sales"), options);
            publisherChart.render();
        }
    } catch (e) { console.error('Publisher chart error:', e); }
}

// Data Explorer & CRUD Table
async function loadGamesTable() {
    try {
        const q = buildQueryParams();
        const url = `/api/games?page=${currentPage}&per_page=${currentPerPage}&sort_by=${currentSortBy}&sort_order=${currentSortOrder}&${q}`;
        const res = await fetch(url);
        const json = await res.json();

        if (json.success) {
            const { games, total, page, total_pages } = json.data;
            renderGamesTable(games);
            renderPagination(total, page, total_pages);
        }
    } catch (err) {
        console.error('Failed to load games table:', err);
    }
}

function renderGamesTable(games) {
    const tbody = document.getElementById('games-table-body');
    if (!tbody) return;

    if (games.length === 0) {
        tbody.innerHTML = `<tr><td colspan="9" style="text-align:center; padding: 2.5rem; color: var(--text-muted);">No video games match the selected filters.</td></tr>`;
        return;
    }

    tbody.innerHTML = games.map(g => `
        <tr>
            <td><strong style="color: var(--accent-cyan);">#${g.rank || g.id}</strong></td>
            <td>
                <div class="game-title-cell">${escapeHtml(g.name)}</div>
            </td>
            <td><span class="badge badge-platform">${escapeHtml(g.platform)}</span></td>
            <td>${g.year || 'N/A'}</td>
            <td><span class="badge badge-genre">${escapeHtml(g.genre)}</span></td>
            <td style="color: var(--text-muted); font-size: 0.85rem;">${escapeHtml(g.publisher)}</td>
            <td style="font-weight: 500;">$${(g.na_sales || 0).toFixed(2)}M</td>
            <td><strong style="color: var(--accent-green);">$${(g.global_sales || 0).toFixed(2)}M</strong></td>
            <td>
                <div class="actions-cell">
                    <button class="btn-action edit" title="Edit Game" onclick="openEditModal(${g.id})">
                        <i class="bi bi-pencil"></i>
                    </button>
                    <button class="btn-action delete" title="Delete Game" onclick="confirmDeleteGame(${g.id}, '${escapeJs(g.name)}')">
                        <i class="bi bi-trash"></i>
                    </button>
                </div>
            </td>
        </tr>
    `).join('');
}

function renderPagination(total, page, totalPages) {
    const info = document.getElementById('pagination-info');
    if (info) {
        const start = total === 0 ? 0 : (page - 1) * currentPerPage + 1;
        const end = Math.min(page * currentPerPage, total);
        info.textContent = `Showing ${start} to ${end} of ${total.toLocaleString()} games`;
    }

    const controls = document.getElementById('pagination-controls');
    if (!controls) return;

    let html = '';
    // Previous button
    html += `<button class="btn-page" ${page <= 1 ? 'disabled' : ''} onclick="changePage(${page - 1})"><i class="bi bi-chevron-left"></i></button>`;

    // Page range logic
    let startPage = Math.max(1, page - 2);
    let endPage = Math.min(totalPages, page + 2);

    if (startPage > 1) {
        html += `<button class="btn-page" onclick="changePage(1)">1</button>`;
        if (startPage > 2) html += `<span style="padding: 0 4px; color: var(--text-muted);">...</span>`;
    }

    for (let p = startPage; p <= endPage; p++) {
        html += `<button class="btn-page ${p === page ? 'active' : ''}" onclick="changePage(${p})">${p}</button>`;
    }

    if (endPage < totalPages) {
        if (endPage < totalPages - 1) html += `<span style="padding: 0 4px; color: var(--text-muted);">...</span>`;
        html += `<button class="btn-page" onclick="changePage(${totalPages})">${totalPages}</button>`;
    }

    // Next button
    html += `<button class="btn-page" ${page >= totalPages ? 'disabled' : ''} onclick="changePage(${page + 1})"><i class="bi bi-chevron-right"></i></button>`;

    controls.innerHTML = html;
}

function changePage(page) {
    currentPage = page;
    loadGamesTable();
}

// Modal Handlers (Add / Edit)
function openGameModal(game = null) {
    const modal = document.getElementById('game-modal');
    const title = document.getElementById('modal-title');
    const gameIdInput = document.getElementById('modal-game-id');

    if (game) {
        title.textContent = 'Edit Game Record';
        gameIdInput.value = game.id;
        document.getElementById('modal-name').value = game.name;
        document.getElementById('modal-platform').value = game.platform;
        document.getElementById('modal-genre').value = game.genre;
        document.getElementById('modal-publisher').value = game.publisher;
        document.getElementById('modal-year').value = game.year || '';
        document.getElementById('modal-na-sales').value = game.na_sales;
        document.getElementById('modal-eu-sales').value = game.eu_sales;
        document.getElementById('modal-jp-sales').value = game.jp_sales;
        document.getElementById('modal-other-sales').value = game.other_sales;
        document.getElementById('modal-global-sales').value = game.global_sales;
    } else {
        title.textContent = 'Add New Game Entry';
        gameIdInput.value = '';
        document.getElementById('game-modal-form').reset();
        document.getElementById('modal-year').value = new Date().getFullYear();
        document.getElementById('modal-na-sales').value = '0.00';
        document.getElementById('modal-eu-sales').value = '0.00';
        document.getElementById('modal-jp-sales').value = '0.00';
        document.getElementById('modal-other-sales').value = '0.00';
        document.getElementById('modal-global-sales').value = '0.00';
    }

    modal.classList.add('active');
}

function closeGameModal() {
    document.getElementById('game-modal').classList.remove('active');
}

function updateModalGlobalSales() {
    const na = parseFloat(document.getElementById('modal-na-sales').value) || 0;
    const eu = parseFloat(document.getElementById('modal-eu-sales').value) || 0;
    const jp = parseFloat(document.getElementById('modal-jp-sales').value) || 0;
    const ot = parseFloat(document.getElementById('modal-other-sales').value) || 0;
    const tot = (na + eu + jp + ot).toFixed(2);
    document.getElementById('modal-global-sales').value = tot;
}

async function openEditModal(gameId) {
    try {
        const res = await fetch(`/api/games/${gameId}`);
        const json = await res.json();
        if (json.success) {
            openGameModal(json.data);
        } else {
            showToast('Game not found', 'error');
        }
    } catch (e) {
        showToast('Failed to fetch game details', 'error');
    }
}

async function handleGameFormSubmit(e) {
    e.preventDefault();
    const gameId = document.getElementById('modal-game-id').value;
    const isEdit = !!gameId;

    const payload = {
        name: document.getElementById('modal-name').value.trim(),
        platform: document.getElementById('modal-platform').value,
        genre: document.getElementById('modal-genre').value,
        publisher: document.getElementById('modal-publisher').value.trim(),
        year: parseInt(document.getElementById('modal-year').value) || null,
        na_sales: parseFloat(document.getElementById('modal-na-sales').value) || 0,
        eu_sales: parseFloat(document.getElementById('modal-eu-sales').value) || 0,
        jp_sales: parseFloat(document.getElementById('modal-jp-sales').value) || 0,
        other_sales: parseFloat(document.getElementById('modal-other-sales').value) || 0,
        global_sales: parseFloat(document.getElementById('modal-global-sales').value) || 0
    };

    if (!payload.name) {
        showToast('Please enter game title', 'error');
        return;
    }

    try {
        const url = isEdit ? `/api/games/${gameId}` : '/api/games';
        const method = isEdit ? 'PUT' : 'POST';

        const res = await fetch(url, {
            method: method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        const json = await res.json();
        if (json.success) {
            showToast(isEdit ? 'Game updated successfully!' : 'Game added successfully!', 'success');
            closeGameModal();
            loadGamesTable();
            loadDashboardData();
        } else {
            showToast(json.error || 'Operation failed', 'error');
        }
    } catch (err) {
        showToast('Network error while saving game', 'error');
    }
}

async function confirmDeleteGame(gameId, gameName) {
    if (confirm(`Are you sure you want to permanently delete "${gameName}" from the database?`)) {
        try {
            const res = await fetch(`/api/games/${gameId}`, { method: 'DELETE' });
            const json = await res.json();
            if (json.success) {
                showToast(`Deleted "${gameName}" successfully`, 'success');
                loadGamesTable();
                loadDashboardData();
            } else {
                showToast(json.error || 'Failed to delete game', 'error');
            }
        } catch (err) {
            showToast('Network error deleting game', 'error');
        }
    }
}

// AI Sales Predictor
async function handlePredictorSubmit(e) {
    e.preventDefault();
    const btn = document.getElementById('btn-run-prediction');
    btn.disabled = true;
    btn.innerHTML = '<i class="bi bi-hourglass-split"></i> Simulating Market...';

    const payload = {
        platform: document.getElementById('pred-platform').value,
        genre: document.getElementById('pred-genre').value,
        publisher: document.getElementById('pred-publisher').value,
        na_sales: parseFloat(document.getElementById('pred-na-sales').value) || 0,
        eu_sales: parseFloat(document.getElementById('pred-eu-sales').value) || 0,
        jp_sales: parseFloat(document.getElementById('pred-jp-sales').value) || 0
    };

    try {
        const res = await fetch('/api/predict', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        const json = await res.json();
        if (json.success) {
            const d = json.data;
            document.getElementById('pred-result-val').textContent = `${d.predicted_global_sales_millions}M Units`;
            document.getElementById('pred-revenue-val').textContent = `$${d.estimated_revenue_millions_usd.toLocaleString()}M USD`;
            document.getElementById('pred-badge').textContent = d.category;
            document.getElementById('pred-desc').textContent = d.description;

            document.getElementById('pred-other-est').textContent = `$${d.regional_breakdown.estimated_other_sales}M`;
            document.getElementById('prediction-card-result').style.display = 'flex';
            showToast('AI Revenue Simulation Completed!', 'success');
        } else {
            showToast(json.error || 'Prediction failed', 'error');
        }
    } catch (err) {
        showToast('Error during ML simulation', 'error');
    } finally {
        btn.disabled = false;
        btn.innerHTML = '<i class="bi bi-cpu"></i> Predict Worldwide Revenue';
    }
}

async function loadMLMetrics() {
    try {
        const res = await fetch('/api/ml/metrics');
        const json = await res.json();
        if (json.success) {
            const m = json.data;
            document.getElementById('ml-r2-val').textContent = `${(m.r2_score * 100).toFixed(1)}%`;
            document.getElementById('ml-mae-val').textContent = `±${m.mae}M`;
            document.getElementById('ml-samples-val').textContent = `${(m.train_samples + m.test_samples).toLocaleString()}`;
            document.getElementById('ml-algo-val').textContent = m.algorithm;
        }
    } catch (e) {
        console.error('Failed to load ML metrics:', e);
    }
}

// Insights & Eras
async function loadCorrelationData() {
    try {
        const res = await fetch('/api/charts/correlations');
        const json = await res.json();
        if (json.success) {
            const { columns, matrix } = json.data;
            const container = document.getElementById('correlation-table-container');
            if (!container) return;

            let html = `<table class="custom-table" style="font-size: 0.84rem;"><thead><tr><th>Region</th>`;
            columns.forEach(c => { html += `<th>${c}</th>`; });
            html += `</tr></thead><tbody>`;

            matrix.forEach((row, i) => {
                html += `<tr><td><strong>${columns[i]}</strong></td>`;
                row.forEach(val => {
                    const color = val >= 0.75 ? 'var(--accent-green)' : val >= 0.4 ? 'var(--accent-blue)' : 'var(--text-muted)';
                    html += `<td style="color: ${color}; font-weight: 600;">${val.toFixed(2)}</td>`;
                });
                html += `</tr>`;
            });
            html += `</tbody></table>`;
            container.innerHTML = html;
        }
    } catch (e) {
        console.error('Failed to load correlation matrix:', e);
    }
}

async function loadEraData() {
    try {
        const res = await fetch('/api/charts/eras');
        const json = await res.json();
        if (json.success) {
            const container = document.getElementById('era-table-container');
            if (!container) return;

            let html = `<table class="custom-table"><thead><tr>
                <th>Historical Gaming Era</th>
                <th>Total Games</th>
                <th>Total Global Sales</th>
                <th>Avg Sales / Game</th>
            </tr></thead><tbody>`;

            json.data.forEach(era => {
                html += `<tr>
                    <td><strong>${escapeHtml(era.era)}</strong></td>
                    <td>${era.total_games.toLocaleString()}</td>
                    <td style="color: var(--accent-cyan); font-weight: 700;">$${era.total_sales.toLocaleString()}M</td>
                    <td>$${era.avg_sales.toFixed(2)}M</td>
                </tr>`;
            });
            html += `</tbody></table>`;
            container.innerHTML = html;
        }
    } catch (e) {
        console.error('Failed to load era data:', e);
    }
}

// Export CSV
function exportCSV() {
    const q = buildQueryParams();
    window.location.href = `/api/export?${q}`;
    showToast('Preparing your CSV export...', 'success');
}

// Toast Notifications
function showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    const icon = type === 'success' ? 'check-circle' : type === 'error' ? 'exclamation-circle' : 'info-circle';
    toast.innerHTML = `<i class="bi bi-${icon}"></i> <span>${escapeHtml(message)}</span>`;

    container.appendChild(toast);
    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateX(100%)';
        setTimeout(() => toast.remove(), 300);
    }, 3500);
}

// Helpers
function escapeHtml(str) {
    if (!str) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

function escapeJs(str) {
    if (!str) return '';
    return String(str).replace(/'/g, "\\'").replace(/"/g, '\\"');
}
