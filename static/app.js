// State
let allPantryItems = [];

// Initialize dashboard on page load
document.addEventListener('DOMContentLoaded', () => {
  fetchPantryItems();
  fetchRecipeRecommendations();
});

// ----------------------------------------------------
// 1. Fetch & Render Pantry Items
// ----------------------------------------------------
async function fetchPantryItems(location = 'All') {
  try {
    let url = '/api/items';
    if (location && location !== 'All') {
      url += `?location=${encodeURIComponent(location)}`;
    }

    const response = await fetch(url);
    const items = await response.json();
    allPantryItems = items;

    renderPantryList(items);
    updateSummaryStats(items);
  } catch (error) {
    console.error('Error fetching pantry items:', error);
    document.getElementById('pantryList').innerHTML = `
      <div class="p-6 text-center text-rose-500 bg-rose-50 rounded-xl border border-rose-200">
        Failed to load items. Ensure Flask server is running.
      </div>`;
  }
}

// Render inventory cards with Location and Shelf
function renderPantryList(items) {
  const container = document.getElementById('pantryList');

  if (items.length === 0) {
    container.innerHTML = `
      <div class="bg-white p-8 rounded-xl border border-dashed border-slate-300 text-center text-slate-500">
        No items found in this section. Click "+ Add Pantry Item" to add groceries!
      </div>`;
    return;
  }

  container.innerHTML = items.map(item => {
    // Determine style based on shelf-life
    let badgeClass = 'bg-emerald-100 text-emerald-800 border-emerald-200';
    let borderClass = 'border-urgent-fresh';

    if (item.status === 'expired') {
      badgeClass = 'bg-rose-100 text-rose-800 border-rose-200';
      borderClass = 'border-urgent-expired';
    } else if (item.status === 'expiring_soon') {
      badgeClass = 'bg-amber-100 text-amber-800 border-amber-200';
      borderClass = 'border-urgent-soon';
    }

    // Storage location icon
    let locIcon = '🗄️';
    if (item.storage_location.includes('Refrigerator')) locIcon = '🧊';
    if (item.storage_location.includes('Freezer')) locIcon = '❄️';
    if (item.storage_location.includes('Spice')) locIcon = '🧂';

    return `
      <div class="item-card bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between hover:border-slate-300 transition-all ${borderClass}">
        <div class="space-y-1">
          <div class="flex items-center space-x-2">
            <h4 class="font-bold text-slate-900 text-base">${item.item_name}</h4>
            <span class="text-xs px-2 py-0.5 rounded-full font-medium border ${badgeClass}">
              ${item.status_badge}
            </span>
          </div>
          
          <div class="flex flex-wrap items-center gap-2 text-xs text-slate-500 pt-1">
            <span class="bg-slate-100 px-2 py-0.5 rounded text-slate-700 font-medium">
              ${item.quantity} ${item.unit}
            </span>
            <span class="text-slate-400">•</span>
            <span>Category: <strong class="text-slate-700">${item.category}</strong></span>
            <span class="text-slate-400">•</span>
            <span class="inline-flex items-center text-slate-700 font-medium bg-slate-100/80 px-2 py-0.5 rounded border border-slate-200">
              ${locIcon} ${item.storage_location} <span class="text-emerald-700 ml-1 font-semibold">(${item.shelf_details})</span>
            </span>
          </div>
        </div>

        <button onclick="deleteItem(${item.item_id})" title="Delete item" class="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors">
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg>
        </button>
      </div>
    `;
  }).join('');
}

// ----------------------------------------------------
// 2. Fetch & Render Recipe Suggestions
// ----------------------------------------------------
async function fetchRecipeRecommendations() {
  try {
    const res = await fetch('/api/recipes/recommendations');
    const recipes = await res.json();
    renderRecipeList(recipes);
    document.getElementById('statRecipes').textContent = recipes.filter(r => r.match_percentage > 0).length;
  } catch (error) {
    console.error('Error fetching recipes:', error);
  }
}

function renderRecipeList(recipes) {
  const container = document.getElementById('recipeList');

  if (recipes.length === 0) {
    container.innerHTML = `
      <div class="bg-white p-6 rounded-xl border border-slate-200 text-center text-slate-500">
        No recipes available in database yet.
      </div>`;
    return;
  }

  container.innerHTML = recipes.map(recipe => {
    return `
      <div class="recipe-card bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-3">
        <div class="flex items-start justify-between">
          <div>
            <div class="flex items-center space-x-2">
              <h3 class="font-bold text-slate-900 text-base">${recipe.title}</h3>
              ${recipe.has_expiring_ingredient ? 
                `<span class="bg-amber-100 text-amber-800 text-[10px] font-bold px-2 py-0.5 rounded-full border border-amber-300">
                   Uses Expiring Food!
                 </span>` : ''}
            </div>
            <p class="text-xs text-slate-500 mt-0.5">⏱️ ${recipe.prep_time_mins} mins • Category: ${recipe.category}</p>
          </div>

          <div class="text-right">
            <span class="text-xs font-bold px-2.5 py-1 rounded-lg ${recipe.match_percentage === 100 ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-700'}">
              ${recipe.match_percentage}% Match
            </span>
          </div>
        </div>

        <!-- Matched Ingredients with Shelf Locations -->
        <div class="space-y-1">
          <p class="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Available in your Kitchen:</p>
          <div class="flex flex-wrap gap-1.5">
            ${recipe.matched_ingredients.map(m => `
              <span class="text-xs bg-emerald-50 text-emerald-800 border border-emerald-200 px-2 py-0.5 rounded-md">
                ✓ ${m.name} <span class="text-[10px] text-emerald-600">(${m.location})</span>
              </span>
            `).join('')}
          </div>
        </div>

        <!-- Missing Ingredients -->
        ${recipe.missing_ingredients.length > 0 ? `
          <div class="space-y-1">
            <p class="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Missing:</p>
            <div class="flex flex-wrap gap-1.5">
              ${recipe.missing_ingredients.map(mis => `
                <span class="text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded-md">
                  ✗ ${mis}
                </span>
              `).join('')}
            </div>
          </div>
        ` : ''}

        <p class="text-xs text-slate-600 bg-slate-50 p-2.5 rounded-lg border border-slate-100">
          <strong>Instructions:</strong> ${recipe.instructions}
        </p>
      </div>
    `;
  }).join('');
}

// ----------------------------------------------------
// 3. Update Summary Stat Counters
// ----------------------------------------------------
function updateSummaryStats(items) {
  document.getElementById('statTotalItems').textContent = items.length;
  
  const expiringSoon = items.filter(i => i.status === 'expiring_soon').length;
  document.getElementById('statExpiringSoon').textContent = expiringSoon;

  const expired = items.filter(i => i.status === 'expired').length;
  document.getElementById('statExpired').textContent = expired;
}

// ----------------------------------------------------
// 4. Modal & Form Submission Handlers
// ----------------------------------------------------
function openModal() {
  document.getElementById('addItemModal').classList.remove('hidden');
}

function closeModal() {
  document.getElementById('addItemModal').classList.add('hidden');
  document.getElementById('addItemForm').reset();
}

function filterByLocation() {
  const selected = document.getElementById('locationFilter').value;
  fetchPantryItems(selected);
}

async function handleAddItem(e) {
  e.preventDefault();

  const payload = {
    user_id: 1,
    item_name: document.getElementById('itemName').value,
    category: document.getElementById('itemCategory').value,
    quantity: parseFloat(document.getElementById('itemQuantity').value),
    unit: document.getElementById('itemUnit').value,
    storage_location: document.getElementById('itemLocation').value,
    shelf_details: document.getElementById('itemShelf').value,
    expiry_date: document.getElementById('itemExpiry').value
  };

  try {
    const res = await fetch('/api/items', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    if (res.ok) {
      closeModal();
      // Reload items & recipes
      fetchPantryItems(document.getElementById('locationFilter').value);
      fetchRecipeRecommendations();
    } else {
      alert('Failed to save item. Check input data.');
    }
  } catch (err) {
    console.error('Error adding item:', err);
  }
}

async function deleteItem(id) {
  if (!confirm('Are you sure you want to remove this item from your pantry?')) return;

  try {
    const res = await fetch(`/api/items/${id}`, { method: 'DELETE' });
    if (res.ok) {
      fetchPantryItems(document.getElementById('locationFilter').value);
      fetchRecipeRecommendations();
    }
  } catch (err) {
    console.error('Error deleting item:', err);
  }
}