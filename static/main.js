// Initialize map
const map = L.map('map').setView([42.2808, -83.7430], 15);

L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://openstreetmap.org/copyright">OpenStreetMap</a> contributors'
}).addTo(map);

// State
let markers = {};       // id -> L.marker
let pointsData = [];    // full array of points
let selectedId = null;

// DOM refs
const listEl = document.getElementById('list-items');
const filterEl = document.getElementById('category-filter');
const searchEl = document.getElementById('search');
const newPointForm = document.getElementById('new-point-form');
const newLatInput = document.getElementById('new-lat');
const newLngInput = document.getElementById('new-lng');
const formStatus = document.getElementById('form-status');

// --- Fetch and render ---
function fetchPoints() {
    const category = filterEl.value;
    const url = category ? `/api/points?category=${category}` : '/api/points';
    fetch(url)
        .then(res => res.json())
        .then(data => {
            pointsData = data;
            renderList();
            renderMarkers();
        });
}

function renderList() {
    const searchTerm = searchEl.value.toLowerCase();
    const filtered = pointsData.filter(p => 
        p.title.toLowerCase().includes(searchTerm)
    );
    listEl.innerHTML = '';
    filtered.forEach(p => {
        const li = document.createElement('li');
        li.dataset.id = p.id;
        li.className = p.id === selectedId ? 'selected' : '';
        li.innerHTML = `
            <strong>${p.title}</strong>
            <span class="badge ${p.category}">${p.category}</span>
            <span class="status ${p.status}">${p.status}</span>
            <button class="upvote-btn" data-id="${p.id}">▲ ${p.upvotes}</button>
        `;
        li.addEventListener('click', () => highlightPoint(p.id));
        li.querySelector('.upvote-btn').addEventListener('click', (e) => {
            e.stopPropagation();
            upvotePoint(p.id);
        });
        listEl.appendChild(li);
    });
}

function renderMarkers() {
    // Remove markers not in data
    const currentIds = new Set(pointsData.map(p => p.id));
    Object.keys(markers).forEach(id => {
        if (!currentIds.has(Number(id))) {
            map.removeLayer(markers[id]);
            delete markers[id];
        }
    });
    // Add/update markers
    pointsData.forEach(p => {
        if (markers[p.id]) {
            // Could update icon/popup, but for simplicity skip
            return;
        }
        const iconColor = p.category === 'barrier' ? 'red' : 'green';
        const icon = L.icon({
            iconUrl: `https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-${iconColor}.png`,
            shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
            iconSize: [25, 41],
            iconAnchor: [12, 41],
            popupAnchor: [1, -34],
            shadowSize: [41, 41]
        });
        const marker = L.marker([p.lat, p.lng], {icon}).addTo(map);
        marker.bindPopup(`
            <strong>${p.title}</strong><br>
            ${p.description || ''}<br>
            <em>${p.category}</em> · ${p.status}<br>
            👍 ${p.upvotes}
        `);
        marker.on('click', () => highlightPoint(p.id));
        markers[p.id] = marker;
    });
}

function highlightPoint(id) {
    selectedId = id;
    renderList();
    // Open popup if marker exists
    if (markers[id]) {
        map.flyTo(markers[id].getLatLng(), map.getZoom());
        markers[id].openPopup();
    }
    // Scroll list item into view
    const li = listEl.querySelector(`li[data-id="${id}"]`);
    if (li) li.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function upvotePoint(id) {
    fetch(`/api/points/${id}/upvote`, { method: 'POST' })
        .then(res => res.json())
        .then(data => {
            const pt = pointsData.find(p => p.id === id);
            if (pt) pt.upvotes = data.upvotes;
            renderList();
            // Update marker popup is complex; just refresh
        });
}

// --- Filter / search ---
filterEl.addEventListener('change', fetchPoints);
searchEl.addEventListener('input', renderList);

// --- Add point: map click sets lat/lng ---
map.on('click', function(e) {
    newLatInput.value = e.latlng.lat.toFixed(6);
    newLngInput.value = e.latlng.lng.toFixed(6);
    formStatus.textContent = 'Location set. Fill in the form and submit.';
});

newPointForm.addEventListener('submit', function(e) {
    e.preventDefault();
    const lat = parseFloat(newLatInput.value);
    const lng = parseFloat(newLngInput.value);
    if (!lat || !lng) {
        formStatus.textContent = 'Please click the map to set location.';
        return;
    }
    const data = {
        title: newPointForm.querySelector('#new-title').value,
        description: newPointForm.querySelector('#new-description').value,
        category: newPointForm.querySelector('#new-category').value,
        lat: lat,
        lng: lng,
        status: 'open'
    };
    fetch('/api/points', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(data)
    })
    .then(res => {
        if (!res.ok) throw new Error('Failed to add');
        return res.json();
    })
    .then(point => {
        // Clear form
        newPointForm.reset();
        newLatInput.value = '';
        newLngInput.value = '';
        formStatus.textContent = 'Point added!';            
        fetchPoints(); // reload all
    })
    .catch(err => {
        formStatus.textContent = 'Error: ' + err.message;
    });
});

// Initial load
fetchPoints();
