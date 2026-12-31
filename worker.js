<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>MTG Vault Prototype</title>
    <script src="https://cdn.tailwindcss.com"></script>
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
    <style>
        body { font-family: 'Inter', sans-serif; }
        .mtg-card { transition: transform 0.2s ease, box-shadow 0.2s ease; }
        .mtg-card:hover { transform: translateY(-4px); box-shadow: 0 12px 24px -8px rgba(0, 0, 0, 0.5); }
    </style>
</head>
<body class="bg-slate-950 text-slate-100 min-h-screen flex flex-col">

    <!-- Dedicated Landing / Auth Gate (shown when signed out) -->
    <div id="landingGate" class="min-h-screen flex flex-col items-center justify-center p-4 bg-slate-950">
        <div class="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-6 sm:p-8 shadow-2xl space-y-6">
            <!-- Brand Header -->
            <div class="text-center space-y-2">
                <div class="w-12 h-12 mx-auto rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center shadow-lg">
                    <svg class="w-7 h-7 text-white" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"></path>
                    </svg>
                </div>
                <h1 class="text-2xl font-bold tracking-tight text-white">MTG Vault</h1>
                <p class="text-xs text-slate-400">Sign in to manage your personal collection, scan cards, and sync listings with your storefront.</p>
            </div>

            <!-- Mode Toggle -->
            <div class="flex gap-2 bg-slate-950 p-1 rounded-xl border border-slate-800">
                <button id="landingModeLogin" type="button" class="flex-1 py-2 rounded-lg text-xs font-semibold bg-indigo-600 text-white transition">Sign In</button>
                <button id="landingModeRegister" type="button" class="flex-1 py-2 rounded-lg text-xs font-semibold text-slate-400 hover:text-white transition">Create Account</button>
            </div>

            <!-- Landing Auth Form -->
            <form id="landingAuthForm" class="space-y-3">
                <input id="landingSellerId" type="text" required placeholder="Seller ID (e.g., default)" class="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500" />
                <input id="landingDisplayName" type="text" placeholder="Display Name (optional)" class="hidden w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500" />
                <input id="landingPassword" type="password" required placeholder="Password (min 4 chars)" class="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500" />
                <button id="landingSubmitBtn" type="submit" class="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-bold transition">
                    Enter Vault
                </button>
            </form>
            <p id="landingAuthError" class="hidden text-xs text-rose-400 text-center"></p>

            <!-- Public Store Link -->
            <div class="pt-4 border-t border-slate-800 text-center">
                <p class="text-xs text-slate-500 mb-2">Just looking to buy singles?</p>
                <a href="/store.html?seller=default" class="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-400 hover:text-amber-300 transition">
                    Browse Public Store →
                </a>
            </div>
        </div>
    </div>

    <!-- Main Vault App Container (shown when signed in) -->
    <div id="vaultApp" class="hidden min-h-screen flex flex-col">

    <!-- Top Header -->
    <header class="bg-slate-900/90 backdrop-blur border-b border-slate-800 sticky top-0 z-30">
        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-wrap items-center justify-between gap-4">
            <div class="flex items-center gap-3">
                <div class="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center shadow-lg">
                    <svg class="w-6 h-6 text-white" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"></path>
                    </svg>
                </div>
                <div>
                    <h1 class="text-lg sm:text-xl font-bold tracking-tight text-white">MTG Vault Prototype</h1>
                    <p class="text-xs text-slate-400">Scryfall Lookup • Cloudflare D1 • CSV Export</p>
                </div>
            </div>

            <div class="flex flex-wrap items-center gap-2">
                <a id="storeLink" href="/store.html?seller=default" class="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs sm:text-sm font-semibold transition flex items-center gap-1.5">
                    🛒 View Store
                </a>
                <button id="authBtn" type="button" class="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs sm:text-sm font-semibold transition">
                    Sign In
                </button>
                <button id="importCsvBtn" type="button" class="px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs sm:text-sm font-semibold transition">
                    ↑ Import CSV
                </button>
                <input id="csvFileInput" type="file" accept=".csv,text/csv" class="hidden" />
                <button id="exportCsvBtn" type="button" class="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-semibold transition">
                    ↓ Export CSV
                </button>
                <button id="clearAllBtn" type="button" class="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-rose-900/70 text-slate-200 text-xs sm:text-sm font-semibold transition">
                    Clear All
                </button>
            </div>
        </div>
    </header>

    <main class="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 flex-1 space-y-6">

        <!-- Stats Cards -->
        <section class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <!-- Total Cards -->
            <div class="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col justify-between gap-2">
                <div class="flex items-center justify-between">
                    <span class="text-xs font-medium text-slate-400">Total Cards</span>
                    <span class="text-[11px] font-semibold text-indigo-400 bg-indigo-500/10 px-2 py-0.5 rounded-full">Vault</span>
                </div>
                <div class="flex items-baseline gap-2">
                    <p id="statCards" class="text-2xl sm:text-3xl font-bold text-white">0</p>
                    <span id="statUniqueLabel" class="text-xs text-slate-400">0 Unique</span>
                </div>
                <div class="space-y-1 pt-1">
                    <div class="flex items-center justify-between text-[11px]">
                        <span class="text-slate-400">Catalog Completion</span>
                        <span id="statPercent" class="font-semibold text-indigo-300">0.00%</span>
                    </div>
                    <div class="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                        <div id="statProgressBar" class="h-full bg-indigo-500 rounded-full transition-all duration-300" style="width: 0%"></div>
                    </div>
                </div>
            </div>

            <!-- Vault Market Value -->
            <div class="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col justify-between gap-2">
                <div class="flex items-center justify-between">
                    <span class="text-xs font-medium text-slate-400">Vault Market Value</span>
                    <span class="text-[11px] font-semibold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full">USD</span>
                </div>
                <p id="statValue" class="text-2xl sm:text-3xl font-bold text-emerald-400">$0.00</p>
                <div class="flex items-center justify-between text-[11px] text-slate-400 pt-1">
                    <span>Foils: <strong id="statFoilValue" class="text-slate-200">$0.00</strong></span>
                    <span>Avg: <strong id="statAvgValue" class="text-slate-200">$0.00</strong></span>
                </div>
            </div>

            <!-- For Sale on Store -->
            <div class="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col justify-between gap-2">
                <div class="flex items-center justify-between">
                    <span class="text-xs font-medium text-slate-400">For Sale on Store</span>
                    <span class="text-[11px] font-semibold text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-full">Live Sync</span>
                </div>
                <p class="text-2xl sm:text-3xl font-bold text-white"><span id="statStoreCount">0</span> <span class="text-sm font-medium text-slate-400">Cards</span></p>
                <div class="flex items-center justify-between text-[11px] text-slate-400 pt-1">
                    <span>Listed Value: <strong id="statStoreValue" class="text-amber-300">$0.00</strong></span>
                    <a href="/store.html?seller=default" id="statStoreLink" class="text-amber-400 hover:underline font-medium">Open Store →</a>
                </div>
            </div>

            <!-- Recent Activity -->
            <div class="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col justify-between gap-2">
                <div class="flex items-center justify-between">
                    <span class="text-xs font-medium text-slate-400">Recent Activity</span>
                    <span class="text-[11px] font-semibold text-sky-400 bg-sky-500/10 px-2 py-0.5 rounded-full">7 Days</span>
                </div>
                <p class="text-2xl sm:text-3xl font-bold text-white"><span id="statRecentCount">0</span> <span class="text-sm font-medium text-slate-400">Added</span></p>
                <div class="flex items-center justify-between text-[11px] text-slate-400 pt-1">
                    <span>Unique Sets: <strong id="statSetCount" class="text-slate-200">0</strong></span>
                    <span id="statLastUpdated" class="text-slate-500">Just now</span>
                </div>
            </div>
        </section>

        <!-- Mode Tabs: Search Scryfall vs Camera Scan vs Add Product -->
        <div class="bg-slate-900 border border-slate-800 rounded-2xl p-1.5 grid grid-cols-3 gap-1.5">
            <button id="tabSearchBtn" type="button" class="py-2.5 rounded-xl text-xs sm:text-sm font-semibold bg-amber-500 text-slate-950 transition">
                🔍 Search Scryfall
            </button>
            <button id="tabScannerBtn" type="button" class="py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-slate-300 hover:bg-slate-800 transition">
                📷 Camera Scan
            </button>
            <button id="tabSealedBtn" type="button" class="py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-slate-300 hover:bg-slate-800 transition">
                📦 Add Sealed / Product
            </button>
        </div>

        <!-- Search Scryfall Panel -->
        <section id="searchPanel" class="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
            <div>
                <h2 class="text-base font-semibold text-white">Add Card via Scryfall</h2>
                <p class="text-xs text-slate-400 mt-0.5">Search by card name, or use set &amp; collector number (e.g., <code class="text-amber-400">set:sld</code> or <code class="text-amber-400">Sol Ring</code>).</p>
            </div>
            <form id="searchForm" class="flex flex-col sm:flex-row gap-3">
                <input
                    id="searchInput"
                    type="text"
                    placeholder="Search card name (e.g., Lightning Bolt, Black Lotus, set:sld)..."
                    class="flex-1 px-4 py-3 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
                <button id="searchBtn" type="submit" class="px-6 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-semibold transition">
                    🔍 Search Scryfall
                </button>
            </form>
            <p id="searchStatus" class="hidden text-xs text-slate-400"></p>
            <div id="searchResults" class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4"></div>
        </section>

        <!-- Camera Scanner Panel -->
        <section id="scannerPanel" class="hidden bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-2">
                <div>
                    <h2 class="text-base font-semibold text-white">Camera Card Scanner</h2>
                    <p class="text-xs text-slate-400">Point your camera at a card and tap Capture &amp; Identify.</p>
                </div>
                <div class="flex gap-2">
                    <button id="startCamBtn" type="button" class="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition">Start Camera</button>
                    <button id="captureBtn" type="button" disabled class="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 text-xs font-semibold transition">Capture &amp; Identify</button>
                    <button id="stopCamBtn" type="button" class="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition">Stop</button>
                </div>
            </div>
            <div class="relative bg-slate-950 rounded-2xl overflow-hidden border border-slate-800 max-w-md mx-auto">
                <video id="cameraVideo" autoplay playsinline class="w-full h-auto block"></video>
                <canvas id="cameraCanvas" class="hidden"></canvas>
            </div>
            <p id="scanStatus" class="text-xs text-center text-slate-400"></p>
        </section>

        <!-- Add Sealed Product / Accessories Panel -->
        <section id="sealedPanel" class="hidden bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
            <div>
                <h2 class="text-base font-semibold text-white">Add Sealed Product, Accessory, or Lot</h2>
                <p class="text-xs text-slate-400 mt-0.5">Add booster boxes, bundles, commander decks, sleeves, or lots straight to your Vault &amp; Storefront.</p>
            </div>
            <form id="sealedForm" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div class="sm:col-span-2">
                    <label for="sealedName" class="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">Product Name *</label>
                    <input id="sealedName" type="text" required placeholder="e.g., Modern Horizons 3 Play Booster Box" class="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500" />
                </div>
                <div>
                    <label for="sealedCategory" class="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">Category *</label>
                    <select id="sealedCategory" class="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:ring-2 focus:ring-amber-500">
                        <option value="sealed">Sealed Product</option>
                        <option value="accessories">Accessories</option>
                        <option value="lots">Lots &amp; Collections</option>
                    </select>
                </div>
                <div>
                    <label for="sealedSetCode" class="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">Set Code</label>
                    <input id="sealedSetCode" type="text" placeholder="e.g., MH3" class="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white uppercase placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500" />
                </div>
                <div>
                    <label for="sealedSetName" class="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">Set / Expansion Name</label>
                    <input id="sealedSetName" type="text" placeholder="e.g., Modern Horizons 3" class="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500" />
                </div>
                <div>
                    <label for="sealedPrice" class="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">Price (USD) *</label>
                    <input id="sealedPrice" type="number" step="0.01" min="0" required placeholder="249.99" class="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500" />
                </div>
                <div>
                    <label for="sealedQty" class="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">Quantity *</label>
                    <input id="sealedQty" type="number" min="1" value="1" required class="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:ring-2 focus:ring-amber-500" />
                </div>
                <div>
                    <label for="sealedImage" class="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">Image URL (optional)</label>
                    <input id="sealedImage" type="url" placeholder="https://..." class="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500" />
                </div>
                <div class="sm:col-span-2 lg:col-span-4 flex flex-wrap items-center justify-between gap-3 pt-2">
                    <label class="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                        <input id="sealedForSale" type="checkbox" checked class="accent-amber-500 rounded w-4 h-4" />
                        <span>Immediately list for sale on my Storefront</span>
                    </label>
                    <button id="sealedSubmitBtn" type="submit" class="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold transition">
                        + Save Product to Vault
                    </button>
                </div>
            </form>
            <p id="sealedStatus" class="hidden text-xs text-center"></p>
        </section>

        <!-- Saved Collection Section with Faceted Sidebar -->
        <div class="flex flex-col lg:flex-row gap-6">
            <!-- Mobile Filter Toggle -->
            <button id="mobileVaultFilterBtn" type="button" class="lg:hidden w-full py-2.5 px-4 rounded-xl bg-slate-900 border border-slate-800 text-sm font-semibold text-white flex items-center justify-between">
                <span>Search Options &amp; Filters</span>
                <span class="text-xs text-amber-400">Show / Hide</span>
            </button>

            <!-- Left Faceted Search Sidebar -->
            <aside id="vaultSidebar" class="hidden lg:block w-full lg:w-64 shrink-0 bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-5 h-fit">
                <!-- View Mode Switcher -->
                <div class="flex gap-1.5 bg-slate-950 p-1 rounded-xl border border-slate-800">
                    <button id="sidebarViewCards" type="button" class="flex-1 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600 text-white transition">Cards</button>
                    <button id="sidebarViewSets" type="button" class="flex-1 py-1.5 rounded-lg text-xs font-semibold text-slate-400 hover:text-white transition">Sets</button>
                </div>

                <button id="resetVaultFiltersBtn" type="button" class="w-full py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 transition">
                    ↺ Reset Search
                </button>

                <!-- Search Name & Set Code -->
                <div class="space-y-3 pt-2 border-t border-slate-800">
                    <div>
                        <label for="filterInput" class="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">Card Name</label>
                        <input id="filterInput" type="text" placeholder="Search card name..." class="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500" />
                    </div>
                    <div>
                        <label for="setCodeInput" class="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">Set Code</label>
                        <input id="setCodeInput" type="text" placeholder="e.g., MH3, LTR, SLD..." class="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white placeholder-slate-500 uppercase focus:outline-none focus:ring-2 focus:ring-amber-500" />
                    </div>
                    <div>
                        <label for="setFilterSelect" class="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">Saved Sets</label>
                        <select id="setFilterSelect" class="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white focus:outline-none focus:ring-2 focus:ring-amber-500">
                            <option value="all">All Sets (0)</option>
                        </select>
                    </div>
                </div>

                <!-- Color Chips -->
                <div class="space-y-2 pt-3 border-t border-slate-800">
                    <h3 class="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Color</h3>
                    <div id="vaultColorChips" class="flex flex-wrap gap-1.5">
                        <button type="button" data-color="W" class="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-slate-950 border border-slate-700 text-slate-300 hover:border-amber-400 transition">W</button>
                        <button type="button" data-color="U" class="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-slate-950 border border-slate-700 text-slate-300 hover:border-sky-400 transition">U</button>
                        <button type="button" data-color="B" class="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-slate-950 border border-slate-700 text-slate-300 hover:border-slate-400 transition">B</button>
                        <button type="button" data-color="R" class="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-slate-950 border border-slate-700 text-slate-300 hover:border-rose-400 transition">R</button>
                        <button type="button" data-color="G" class="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-slate-950 border border-slate-700 text-slate-300 hover:border-emerald-400 transition">G</button>
                        <button type="button" data-color="M" class="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-slate-950 border border-slate-700 text-slate-300 hover:border-amber-400 transition">Multi</button>
                        <button type="button" data-color="C" class="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-slate-950 border border-slate-700 text-slate-300 hover:border-slate-400 transition">C</button>
                        <button type="button" data-color="Land" class="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-slate-950 border border-slate-700 text-slate-300 hover:border-emerald-400 transition">Land</button>
                    </div>
                </div>

                <!-- Finish & Condition Filters -->
                <div class="space-y-3 pt-3 border-t border-slate-800">
                    <div>
                        <label for="finishFilterSelect" class="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">Finish</label>
                        <select id="finishFilterSelect" class="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white focus:outline-none focus:ring-2 focus:ring-amber-500">
                            <option value="all">All Finishes</option>
                            <option value="nonfoil">Nonfoil</option>
                            <option value="foil">Foil</option>
                            <option value="etched">Etched Foil</option>
                        </select>
                    </div>
                    <div>
                        <label for="conditionFilterSelect" class="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">Condition</label>
                        <select id="conditionFilterSelect" class="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white focus:outline-none focus:ring-2 focus:ring-amber-500">
                            <option value="all">All Conditions</option>
                            <option value="NM">Near Mint (NM)</option>
                            <option value="LP">Lightly Played (LP)</option>
                            <option value="MP">Moderately Played (MP)</option>
                            <option value="HP">Heavily Played (HP)</option>
                        </select>
                    </div>
                    <div>
                        <label for="tierFilterSelect" class="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">Value Tier</label>
                        <select id="tierFilterSelect" class="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white focus:outline-none focus:ring-2 focus:ring-amber-500">
                            <option value="all">All Values</option>
                            <option value="money">Money ($20+)</option>
                            <option value="mid">Mid-Range ($1–$19.99)</option>
                            <option value="bulk">Bulk (&lt;$1)</option>
                        </select>
                    </div>
                    <div>
                        <label for="sortSelect" class="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">Sort By</label>
                        <select id="sortSelect" class="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white focus:outline-none focus:ring-2 focus:ring-amber-500">
                            <option value="recent">Recently Added</option>
                            <option value="price_desc">Highest Value</option>
                            <option value="price_asc">Lowest Value</option>
                            <option value="qty_desc">Most Collected</option>
                            <option value="name_asc">Name (A–Z)</option>
                        </select>
                    </div>
                </div>
            </aside>

            <!-- Main Collection Content -->
            <section class="flex-1 min-w-0 space-y-4">
                <div class="flex flex-wrap items-center justify-between gap-3">
                    <div class="flex flex-wrap items-center gap-3">
                        <h2 class="text-lg font-semibold text-white">Your Saved Collection</h2>
                        <!-- View Cards / View Sets Mode Switcher -->
                        <div class="inline-flex bg-slate-900 border border-slate-800 rounded-xl p-1 gap-1">
                            <button id="viewCardsTab" type="button" class="px-3 py-1 rounded-lg text-xs font-semibold bg-amber-500 text-slate-950 transition">
                                Cards
                            </button>
                            <button id="viewSetsTab" type="button" class="px-3 py-1 rounded-lg text-xs font-semibold text-slate-300 hover:bg-slate-800 transition">
                                Browse Sets
                            </button>
                        </div>
                    </div>
                    <!-- Grid / Table Layout Toggle -->
                    <div class="inline-flex bg-slate-900 border border-slate-800 rounded-xl p-1 gap-1">
                        <button id="layoutGridBtn" type="button" class="px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-700 text-white transition" title="Grid View">
                            Grid
                        </button>
                        <button id="layoutTableBtn" type="button" class="px-2.5 py-1 rounded-lg text-xs font-semibold text-slate-400 hover:text-white transition" title="Table View">
                            Table
                        </button>
                    </div>
                </div>

                <!-- Saved Cards View Container -->
                <div id="cardsViewContainer" class="space-y-4">
                    <!-- Empty State -->
                    <div id="emptyState" class="hidden bg-slate-900/60 border border-dashed border-slate-800 rounded-2xl p-10 text-center text-slate-400">
                        No cards match your current filters. Try searching Scryfall above or resetting your search options.
                    </div>

                    <!-- Cards Grid View -->
                    <div id="collectionGrid" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4"></div>

                    <!-- Cards Dense Interactive Table View -->
                    <div id="collectionTableWrap" class="hidden bg-slate-900 border border-slate-800 rounded-2xl overflow-x-auto">
                        <table class="w-full text-left text-sm">
                            <thead class="bg-slate-950/70 text-[11px] uppercase tracking-wider text-slate-400 border-b border-slate-800">
                                <tr>
                                    <th class="px-4 py-3">Card Name</th>
                                    <th class="px-3 py-3">Set</th>
                                    <th class="px-3 py-3">Finish / #</th>
                                    <th class="px-3 py-3 text-center">Cond.</th>
                                    <th class="px-3 py-3 text-right">Market Price</th>
                                    <th class="px-3 py-3 text-center">Qty</th>
                                    <th class="px-4 py-3">Listed on Store</th>
                                    <th class="px-4 py-3 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody id="collectionTableBody" class="divide-y divide-slate-800"></tbody>
                        </table>
                    </div>
                </div>

                <!-- Browse Sets View Container -->
                <div id="setsViewContainer" class="hidden space-y-4">
                    <div class="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-wrap items-center gap-3">
                        <input id="setSearchInput" type="text" placeholder="Search set name or code (e.g., MH3, LTR)..." class="flex-1 min-w-[200px] px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500" />
                        <select id="setTypeFilter" class="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white">
                            <option value="all">All Types</option>
                            <option value="expansion">Expansion</option>
                            <option value="commander">Commander</option>
                            <option value="core">Core</option>
                            <option value="masters">Masters</option>
                            <option value="box">Secret Lair / Box</option>
                            <option value="promo">Promo</option>
                        </select>
                        <select id="setSortSelect" class="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white">
                            <option value="date_desc">Release Date (Newest)</option>
                            <option value="date_asc">Release Date (Oldest)</option>
                            <option value="name_asc">Name (A–Z)</option>
                            <option value="cards_desc">Card Count (High–Low)</option>
                        </select>
                        <select id="setPageSize" class="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white">
                            <option value="20">20 / page</option>
                            <option value="50">50 / page</option>
                        </select>
                    </div>
                    <div class="flex items-center justify-between text-xs text-slate-400 px-1">
                        <span id="setsStatusText">Loading sets...</span>
                        <div class="flex items-center gap-2">
                            <button id="setsPrevBtn" type="button" class="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-white">← Prev</button>
                            <span id="setsPageLabel">Page 1 / 1</span>
                            <button id="setsNextBtn" type="button" class="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-white">Next →</button>
                        </div>
                    </div>
                    <div id="setsTableWrap" class="hidden bg-slate-900 border border-slate-800 rounded-2xl overflow-x-auto">
                        <table class="w-full text-left text-sm">
                            <thead class="bg-slate-950/70 text-xs uppercase tracking-wider text-slate-400 border-b border-slate-800">
                                <tr>
                                    <th class="px-4 py-3">Set Name</th>
                                    <th class="px-4 py-3 text-right">Collected / Total</th>
                                    <th class="px-4 py-3">Release Date</th>
                                    <th class="px-4 py-3">Type</th>
                                    <th class="px-4 py-3 text-right">Action</th>
                                </tr>
                            </thead>
                            <tbody id="setsTableBody" class="divide-y divide-slate-800"></tbody>
                        </table>
                    </div>
                    <!-- Sets Grid View -->
                    <div id="setsGrid" class="hidden grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"></div>
                </div>
            </section>
        </div>
    </main>
    </div> <!-- /#vaultApp -->

    <script>
        // Landing Gate (Sign In / Create Account) Handlers
        const landingGate = document.getElementById('landingGate');
        const vaultApp = document.getElementById('vaultApp');
        const landingModeLogin = document.getElementById('landingModeLogin');
        const landingModeRegister = document.getElementById('landingModeRegister');
        const landingAuthForm = document.getElementById('landingAuthForm');
        const landingSellerId = document.getElementById('landingSellerId');
        const landingDisplayName = document.getElementById('landingDisplayName');
        const landingPassword = document.getElementById('landingPassword');
        const landingSubmitBtn = document.getElementById('landingSubmitBtn');
        const landingAuthError = document.getElementById('landingAuthError');

        let landingAuthMode = 'login';

        function setLandingMode(mode) {
            landingAuthMode = mode;
            landingAuthError.classList.add('hidden');

            if (mode === 'register') {
                landingModeRegister.className = 'flex-1 py-2 rounded-lg text-xs font-semibold bg-indigo-600 text-white transition';
                landingModeLogin.className = 'flex-1 py-2 rounded-lg text-xs font-semibold text-slate-400 hover:text-white transition';
                landingDisplayName.classList.remove('hidden');
                landingSubmitBtn.textContent = 'Create Account & Enter Vault';
            } else {
                landingModeLogin.className = 'flex-1 py-2 rounded-lg text-xs font-semibold bg-indigo-600 text-white transition';
                landingModeRegister.className = 'flex-1 py-2 rounded-lg text-xs font-semibold text-slate-400 hover:text-white transition';
                landingDisplayName.classList.add('hidden');
                landingSubmitBtn.textContent = 'Enter Vault';
            }
        }

        if (landingModeLogin && landingModeRegister) {
            landingModeLogin.addEventListener('click', () => setLandingMode('login'));
            landingModeRegister.addEventListener('click', () => setLandingMode('register'));
        }

        if (landingAuthForm) {
            landingAuthForm.addEventListener('submit', async (e) => {
                e.preventDefault();
                landingAuthError.classList.add('hidden');
                landingSubmitBtn.disabled = true;

                const seller_id = landingSellerId.value.trim().toLowerCase();
                const display_name = landingDisplayName.value.trim();
                const password = landingPassword.value;
                const endpoint = landingAuthMode === 'register' ? '/api/auth/register' : '/api/auth/login';

                try {
                    const res = await fetch(endpoint, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(
                            landingAuthMode === 'register'
                                ? { seller_id, display_name: display_name || seller_id, password }
                                : { seller_id, password }
                        )
                    });
                    const data = await res.json();
                    if (!res.ok || !data.token) {
                        throw new Error(data.error || 'Authentication failed.');
                    }

                    // Persist session token & seller info
                    localStorage.setItem('mtg_vault_token', data.token);
                    localStorage.setItem('mtg_vault_seller', data.seller_id);
                    localStorage.setItem('mtg_vault_display_name', data.display_name || data.seller_id);

                    // Reveal the main Vault app and update store links
                    landingGate.classList.add('hidden');
                    vaultApp.classList.remove('hidden');

                    const storeUrl = `/store.html?seller=${encodeURIComponent(data.seller_id)}`;
                    const storeLinkEl = document.getElementById('storeLink');
                    const statStoreLinkEl = document.getElementById('statStoreLink');
                    if (storeLinkEl) storeLinkEl.href = storeUrl;
                    if (statStoreLinkEl) statStoreLinkEl.href = storeUrl;

                    const authBtnEl = document.getElementById('authBtn');
                    if (authBtnEl) authBtnEl.textContent = `${data.display_name || data.seller_id} (Sign Out)`;

                    // Trigger collection reload if defined
                    if (typeof loadCollection === 'function') {
                        loadCollection();
                    }
                } catch (err) {
                    landingAuthError.textContent = err.message;
                    landingAuthError.classList.remove('hidden');
                } finally {
                    landingSubmitBtn.disabled = false;
                }
            });
        }

        // Sign Out Handler (#authBtn in top header)
        const authBtn = document.getElementById('authBtn');
        if (authBtn) {
            authBtn.addEventListener('click', () => {
                localStorage.removeItem('mtg_vault_token');
                localStorage.removeItem('mtg_vault_seller');
                localStorage.removeItem('mtg_vault_display_name');

                if (landingAuthForm) landingAuthForm.reset();
                setLandingMode('login');

                vaultApp.classList.add('hidden');
                landingGate.classList.remove('hidden');
                authBtn.textContent = 'Sign In';
            });
        }

        // Auto-enter Vault if a valid session already exists
        (function checkExistingSession() {
            const token = localStorage.getItem('mtg_vault_token');
            const seller = localStorage.getItem('mtg_vault_seller');
            const displayName = localStorage.getItem('mtg_vault_display_name') || seller;
            if (token && seller && landingGate && vaultApp) {
                landingGate.classList.add('hidden');
                vaultApp.classList.remove('hidden');
                const authBtnEl = document.getElementById('authBtn');
                if (authBtnEl) authBtnEl.textContent = `${displayName} (Sign Out)`;
            }
        })();

        // Mode Tab Switching (Search Scryfall / Camera Scan / Add Sealed)
        const tabSearchBtn = document.getElementById('tabSearchBtn');
        const tabScannerBtn = document.getElementById('tabScannerBtn');
        const tabSealedBtn = document.getElementById('tabSealedBtn');
        const searchPanel = document.getElementById('searchPanel');
        const scannerPanel = document.getElementById('scannerPanel');
        const sealedPanel = document.getElementById('sealedPanel');

        function setInputMode(mode) {
            const activeCls = 'py-2.5 rounded-xl text-xs sm:text-sm font-semibold bg-amber-500 text-slate-950 transition';
            const idleCls = 'py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-slate-300 hover:bg-slate-800 transition';

            if (tabSearchBtn) tabSearchBtn.className = mode === 'search' ? activeCls : idleCls;
            if (tabScannerBtn) tabScannerBtn.className = mode === 'scanner' ? activeCls : idleCls;
            if (tabSealedBtn) tabSealedBtn.className = mode === 'sealed' ? activeCls : idleCls;

            if (searchPanel) searchPanel.classList.toggle('hidden', mode !== 'search');
            if (scannerPanel) scannerPanel.classList.toggle('hidden', mode !== 'scanner');
            if (sealedPanel) sealedPanel.classList.toggle('hidden', mode !== 'sealed');
        }

        if (tabSearchBtn) tabSearchBtn.addEventListener('click', () => setInputMode('search'));
        if (tabScannerBtn) tabScannerBtn.addEventListener('click', () => setInputMode('scanner'));
        if (tabSealedBtn) tabSealedBtn.addEventListener('click', () => setInputMode('sealed'));

        // Add Sealed Product / Accessory / Lot Form Submit Handler
        const sealedForm = document.getElementById('sealedForm');
        const sealedStatus = document.getElementById('sealedStatus');
        const sealedSubmitBtn = document.getElementById('sealedSubmitBtn');

        if (sealedForm) {
            sealedForm.addEventListener('submit', async (e) => {
                e.preventDefault();
                sealedStatus.classList.add('hidden');

                const token = localStorage.getItem('mtg_vault_token');
                if (!token) {
                    sealedStatus.textContent = 'Please sign in first to add products.';
                    sealedStatus.className = 'text-xs text-center text-rose-400';
                    return;
                }

                const name = document.getElementById('sealedName').value.trim();
                const category = document.getElementById('sealedCategory').value;
                const set_code = (document.getElementById('sealedSetCode').value.trim() || 'SEALED').toUpperCase();
                const set_name = document.getElementById('sealedSetName').value.trim() || set_code;
                const price_usd = Math.max(0, parseFloat(document.getElementById('sealedPrice').value) || 0);
                const quantity = Math.max(1, parseInt(document.getElementById('sealedQty').value, 10) || 1);
                const image_url = document.getElementById('sealedImage').value.trim() ||
                    `https://placehold.co/336x468/1e293b/fbbf24?text=${encodeURIComponent(name.slice(0, 18))}`;
                const for_sale = document.getElementById('sealedForSale').checked ? 1 : 0;

                const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 32);
                const key = `${category}-${set_code.toLowerCase()}-${slug}-${Date.now()}`;

                const payload = {
                    key,
                    scryfall_id: key,
                    name,
                    set_code,
                    set_name,
                    collector_number: category.toUpperCase(),
                    finish: 'nonfoil',
                    quantity,
                    price_usd,
                    sale_price: for_sale ? price_usd : null,
                    for_sale,
                    condition: 'NM',
                    category,
                    colors: 'C',
                    image_url,
                    added_at: new Date().toISOString()
                };

                sealedSubmitBtn.disabled = true;
                sealedSubmitBtn.textContent = 'Saving...';

                try {
                    const res = await fetch('/api/cards', {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            'Authorization': `Bearer ${token}`
                        },
                        body: JSON.stringify(payload)
                    });
                    const data = await res.json();
                    if (!res.ok) throw new Error(data.error || 'Could not save product.');

                    sealedForm.reset();
                    document.getElementById('sealedQty').value = 1;
                    document.getElementById('sealedForSale').checked = true;

                    sealedStatus.textContent = `Saved "${name}" to your Vault${for_sale ? ' and listed it on your Store!' : '!'}`;
                    sealedStatus.className = 'text-xs text-center text-emerald-400';

                    if (typeof loadCollection === 'function') {
                        loadCollection();
                    }
                } catch (err) {
                    sealedStatus.textContent = err.message;
                    sealedStatus.className = 'text-xs text-center text-rose-400';
                } finally {
                    sealedSubmitBtn.disabled = false;
                    sealedSubmitBtn.textContent = '+ Save Product to Vault';
                }
            });
        }
    </script>
