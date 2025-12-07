// --- Constants & State ---
const POLLINATIONS_BASE_URL = "https://image.pollinations.ai/prompt";
const STYLES = [
    { id: 'none', name: 'No Style (Raw)', prompt: '' },
    { id: 'cinematic', name: 'Cinematic', prompt: 'cinematic lighting, highly detailed, photorealistic, 8k, dramatic atmosphere, depth of field' },
    { id: 'anime', name: 'Anime/Manga', prompt: 'anime style, studio ghibli, vibrant colors, detailed line art, cel shaded' },
    { id: 'cyberpunk', name: 'Cyberpunk', prompt: 'cyberpunk, neon lights, futuristic, high tech, rain, reflections, dark atmosphere' },
    { id: '3d', name: '3D Render', prompt: '3d render, unreal engine 5, octane render, ray tracing, plastic texture, clay render' },
    { id: 'painting', name: 'Oil Painting', prompt: 'oil painting, heavy strokes, impasto, artstation, classic art style, canvas texture' },
];

let state = {
    prompt: '',
    selectedStyle: STYLES[0],
    isLoading: false,
    currentImage: null,
    history: [],
    // New: Store filter values
    filters: {
        brightness: 100,
        contrast: 100,
        saturate: 100,
        sepia: 0
    }
};

// --- DOM Elements ---
const els = {
    form: document.getElementById('generateForm'),
    input: document.getElementById('promptInput'),
    styleGrid: document.getElementById('styleGrid'),
    submitBtn: document.getElementById('submitBtn'),
    btnText: document.getElementById('btnText'),
    errorBox: document.getElementById('errorBox'),
    errorText: document.getElementById('errorText'),
    placeholder: document.getElementById('placeholderState'),
    resultContainer: document.getElementById('resultContainer'),
    mainImage: document.getElementById('mainImage'),
    downloadBtn: document.getElementById('downloadBtn'),
    loader: document.getElementById('loaderOverlay'),
    historySection: document.getElementById('historySection'),
    historyGrid: document.getElementById('historyGrid'),
    clearHistoryBtn: document.getElementById('clearHistoryBtn'),
    
    // New: Editor Elements
    editorControls: document.getElementById('editorControls'),
    resetFiltersBtn: document.getElementById('resetFiltersBtn'),
    inputs: {
        brightness: document.getElementById('input-brightness'),
        contrast: document.getElementById('input-contrast'),
        saturate: document.getElementById('input-saturate'),
        sepia: document.getElementById('input-sepia')
    },
    labels: {
        brightness: document.getElementById('val-brightness'),
        contrast: document.getElementById('val-contrast'),
        saturate: document.getElementById('val-saturate'),
        sepia: document.getElementById('val-sepia')
    }
};

// --- Initialization ---
function init() {
    renderStyles();
    if(window.lucide) window.lucide.createIcons();
    
    // Core Listeners
    els.form.addEventListener('submit', handleGenerate);
    els.input.addEventListener('input', (e) => state.prompt = e.target.value);
    els.downloadBtn.addEventListener('click', handleDownload);
    els.clearHistoryBtn.addEventListener('click', clearHistory);

    // Filter Listeners (New)
    Object.keys(els.inputs).forEach(key => {
        els.inputs[key].addEventListener('input', (e) => {
            state.filters[key] = e.target.value;
            els.labels[key].innerText = e.target.value + '%';
            applyFilters();
        });
    });

    els.resetFiltersBtn.addEventListener('click', resetFilters);
}

// --- Filter Logic (New) ---
function applyFilters() {
    // This updates the visual preview in CSS
    const filterString = `
        brightness(${state.filters.brightness}%) 
        contrast(${state.filters.contrast}%) 
        saturate(${state.filters.saturate}%) 
        sepia(${state.filters.sepia}%)
    `;
    els.mainImage.style.filter = filterString;
}

function resetFilters() {
    state.filters = { brightness: 100, contrast: 100, saturate: 100, sepia: 0 };
    
    // Reset inputs UI
    Object.keys(els.inputs).forEach(key => {
        els.inputs[key].value = state.filters[key];
        els.labels[key].innerText = state.filters[key] + '%';
    });
    
    applyFilters();
}

// --- Generation Logic ---
function renderStyles() {
    els.styleGrid.innerHTML = STYLES.map(style => `
        <button type="button" 
            onclick="selectStyle('${style.id}')"
            class="text-sm py-2 px-3 rounded-lg border transition-all text-left ${
                state.selectedStyle.id === style.id 
                ? 'bg-purple-900/30 border-purple-500 text-purple-300' 
                : 'bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-700'
            }"
        >
            ${style.name}
        </button>
    `).join('');
}

window.selectStyle = (id) => {
    state.selectedStyle = STYLES.find(s => s.id === id);
    renderStyles();
};

async function handleGenerate(e) {
    e.preventDefault();
    if (!state.prompt || state.isLoading) return;

    state.isLoading = true;
    updateUI();
    
    const finalPrompt = state.selectedStyle.id === 'none' 
        ? state.prompt 
        : `${state.prompt}, ${state.selectedStyle.prompt}`;
    
    const seed = Math.floor(Math.random() * 1000000);
    const encodedPrompt = encodeURIComponent(finalPrompt);
    const imageUrl = `${POLLINATIONS_BASE_URL}/${encodedPrompt}?width=1024&height=1024&seed=${seed}&model=flux&nologo=true`;

    try {
        const response = await fetch(imageUrl);
        if (!response.ok) throw new Error("Service busy, please try again.");
        
        const blob = await response.blob();
        const objectUrl = URL.createObjectURL(blob);

        const newEntry = {
            id: Date.now(),
            url: objectUrl,
            prompt: state.prompt,
            style: state.selectedStyle.name
        };

        state.currentImage = newEntry;
        state.history.unshift(newEntry);
        
        // Reset filters for new image
        resetFilters();
        
        els.mainImage.src = objectUrl;
        renderHistory();

    } catch (err) {
        showError(err.message);
    } finally {
        state.isLoading = false;
        updateUI();
    }
}

function updateUI() {
    els.submitBtn.disabled = state.isLoading;
    els.btnText.textContent = state.isLoading ? "Generating..." : "Generate Artwork";
    state.isLoading ? els.loader.classList.remove('hidden') : els.loader.classList.add('hidden');
    
    if (state.currentImage) {
        els.placeholder.classList.add('hidden');
        els.resultContainer.classList.remove('hidden');
        els.editorControls.classList.remove('hidden'); // Show Editor
    } else {
        els.placeholder.classList.remove('hidden');
        els.resultContainer.classList.add('hidden');
        els.editorControls.classList.add('hidden'); // Hide Editor
    }
    els.errorBox.classList.add('hidden');
}

function showError(msg) {
    els.errorText.textContent = msg;
    els.errorBox.classList.remove('hidden');
}

function renderHistory() {
    if (state.history.length === 0) {
        els.historySection.classList.add('hidden');
        return;
    }

    els.historySection.classList.remove('hidden');
    els.historyGrid.innerHTML = state.history.map(item => `
        <button 
            onclick="loadFromHistory(${item.id})"
            class="relative flex-shrink-0 w-24 h-24 rounded-lg overflow-hidden border-2 transition-all ${
                state.currentImage?.id === item.id 
                ? 'border-purple-500 ring-2 ring-purple-500/20' 
                : 'border-slate-800 hover:border-slate-600'
            }"
        >
            <img src="${item.url}" class="w-full h-full object-cover">
        </button>
    `).join('');
}

window.loadFromHistory = (id) => {
    const item = state.history.find(i => i.id === id);
    if (item) {
        state.currentImage = item;
        els.mainImage.src = item.url;
        resetFilters(); // Reset filters when loading history
        renderHistory();
    }
};

// --- Advanced Download Logic (Canvas) ---
function handleDownload() {
    if (!state.currentImage) return;

    // We use Canvas to "burn" the CSS filters into the actual image file
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const img = new Image();
    
    // Must set crossOrigin for canvas manipulation if url is not local blob (ours is blob, so it's safe)
    img.crossOrigin = "anonymous"; 
    img.src = state.currentImage.url;

    img.onload = () => {
        canvas.width = img.width;
        canvas.height = img.height;

        // Apply the same filters to the context
        ctx.filter = `
            brightness(${state.filters.brightness}%) 
            contrast(${state.filters.contrast}%) 
            saturate(${state.filters.saturate}%) 
            sepia(${state.filters.sepia}%)
        `;

        ctx.drawImage(img, 0, 0);

        // Create download link from canvas
        const link = document.createElement('a');
        link.download = `Op-${Date.now()}.jpg`;
        link.href = canvas.toDataURL("image/jpeg", 0.9);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };
}

function clearHistory() {
    state.history = [];
    state.currentImage = null;
    els.mainImage.src = "";
    renderHistory();
    updateUI();
}

// Start
document.addEventListener('DOMContentLoaded', init);