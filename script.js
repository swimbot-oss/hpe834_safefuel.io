const fileInput = document.getElementById('fileInput');
const statusArea = document.getElementById('statusArea');
const grid = document.getElementById('resultsGrid');

// --- DATABASE ---
const SAFE_LIST = ["WHEY", "CREATINE", "CAFFEINE", "BCAA", "GLUTAMINE", "LEUCINE", "VITAMIN", "MAGNESIUM", "ZINC", "IRON", "PROTEIN", "ISOLATE", "CASEIN", "BETA-ALANINE", "CITRULLINE", "ARGININE", "TAURINE", "ALANINE", "STEARATE", "SILICA", "FLAVOR", "SUCRALOSE", "STEVIA"];
const BANNED_LIST = ["DHEA", "DMAA", "SARMS", "STANOZOLOL", "EPHEDRINE", "CLENBUTEROL", "ANDROSTENDIONE", "IBUTAMOREN", "TRENBOLONE", "GERANIUM", "SARM", "LIGANDROL", "OSTALINE"];

fileInput.onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    grid.innerHTML = "";
    statusArea.style.display = "block";
    statusArea.className = "report-box loading";
    statusArea.innerHTML = "<b>AI Scanning Label...</b><p>Identifying and analyzing individual ingredients.</p>";

    try {
        const worker = await Tesseract.createWorker();
        await worker.loadLanguage('eng');
        await worker.initialize('eng');
        const { data: { text } } = await worker.recognize(file);
        await worker.terminate();

        analyzeEachIngredient(text.toUpperCase());
    } catch (err) {
        statusArea.innerHTML = "<b>Error:</b> Scan failed. Please try a clearer photo.";
    }
};

function analyzeEachIngredient(rawText) {
    // 1. Clean the text and split it into an array of words/ingredients
    // We remove punctuation and split by spaces, commas, or new lines
    const words = rawText.replace(/[.,:;()]/g, "").split(/\s+/);
    
    // Filter out very short words (like 'and', 'the', 'of') to keep the list clean
    const filteredWords = [...new Set(words)].filter(word => word.length > 3);

    let foundBannedCount = 0;
    let ingredientHtml = `<ul class="ing-list">`;

    // 2. Loop through every detected word and analyze it
    filteredWords.forEach(word => {
        if (BANNED_LIST.includes(word)) {
            ingredientHtml += `<li class="ing-item cross">❌ ${word} <span>(WADA PROHIBITED)</span></li>`;
            foundBannedCount++;
        } else if (SAFE_LIST.includes(word)) {
            ingredientHtml += `<li class="ing-item tick">✅ ${word} <span>(Safe / Accepted)</span></li>`;
        } else {
            // Per your request, unknown items also get a cross
            ingredientHtml += `<li class="ing-item unknown">❌ ${word} <span>(Unknown / Not Verified)</span></li>`;
        }
    });

    ingredientHtml += `</ul>`;

    // 3. Overall Status Summary
    let statusClass = "caution";
    let statusTitle = "MANUAL VERIFICATION REQUIRED";
    
    if (foundBannedCount > 0) {
        statusClass = "illegal";
        statusTitle = "WADA PROHIBITED SUBSTANCES DETECTED";
    } else if (filteredWords.some(w => SAFE_LIST.includes(w))) {
        statusClass = "safe";
        statusTitle = "POTENTIALLY SAFE - CHECK UNKNOWN ITEMS";
    }

    // 4. Update UI
    statusArea.className = `report-box ${statusClass}`;
    statusArea.innerHTML = `
        <div class="report-header">
            <h2>${statusTitle}</h2>
            <p>The AI has detected <b>${filteredWords.length}</b> unique terms on the label. Please review the itemized list below:</p>
        </div>
        ${ingredientHtml}
        <div class="report-footer">
            <p><b>Disclaimer:</b> Crosses (❌) indicate either a confirmed banned substance or an unverified ingredient. Ticks (✅) are confirmed WADA-accepted supplements.</p>
        </div>
        <details>
            <summary>View Full AI Text Output</summary>
            <pre>${rawText}</pre>
        </details>
    `;
}

// --- Manual Search ---
async function searchAPI() {
    const q = document.getElementById('searchInput').value;
    if (!q) return;
    statusArea.style.display = "none";
    grid.innerHTML = "Searching...";
    try {
        const res = await fetch(`https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&action=process&json=1&page_size=12`);
        const data = await res.json();
        grid.innerHTML = data.products.length ? data.products.map(p => `
            <div class="prod-card">
                <img src="${p.image_front_small_url || 'https://via.placeholder.com/100'}">
                <h4>${p.product_name || 'Supplement'}</h4>
                <p>${p.brands || 'Unknown Brand'}</p>
            </div>
        `).join('') : "No products found.";
    } catch (e) { grid.innerHTML = "Error fetching data."; }
}

function quickSearch(val) {
    document.getElementById('searchInput').value = val;
    searchAPI();
}