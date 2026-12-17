const form = document.getElementById('workout-form');
const formStatus = document.getElementById('form-status');
const workoutsList = document.getElementById('workouts-list');
const filterInput = document.getElementById('filter-muscle');
const applyFilterBtn = document.getElementById('apply-filter');
const resetFilterBtn = document.getElementById('reset-filter');
const detailPanel = document.getElementById('detail-panel');
const detailJson = document.getElementById('detail-json');
const closeDetailBtn = document.getElementById('close-detail');

function setTodayDate() {
  if (form && form.elements.date) {
    form.elements.date.value = new Date().toISOString().slice(0, 10);
  }
}

function setStatus(message, type = '') {
  formStatus.textContent = message;
  formStatus.className = `status ${type}`.trim();
}

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

async function fetchWorkouts(muscleGroup = '') {
  const query = muscleGroup.trim()
    ? `?muscleGroup=${encodeURIComponent(muscleGroup.trim())}`
    : '';
  const res = await fetch(`/api/workouts${query}`);
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || `Failed to load workouts (${res.status})`);
  }
  return data;
}

async function inspectWorkout(id) {
  try {
    const res = await fetch(`/api/workouts/${encodeURIComponent(id)}`);
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || `Failed to fetch workout (${res.status})`);
    }
    detailJson.textContent = JSON.stringify(data, null, 2);
    detailPanel.classList.remove('hidden');
  } catch (err) {
    setStatus(err.message, 'error');
  }
}

function renderWorkouts(workouts) {
  if (!Array.isArray(workouts) || workouts.length === 0) {
    workoutsList.innerHTML = '<p class="subtitle">No workouts found.</p>';
    return;
  }

  workoutsList.innerHTML = workouts
    .map(
      (w) => `
      <article class="workout-item">
        <div class="workout-header">
          <strong>${escapeHtml(w.exercise)}</strong>
          <div>
            <span class="badge">${escapeHtml(w.muscleGroup)}</span>
            <button type="button" class="link-btn inspect-btn" data-id="${escapeHtml(w.id)}">Details</button>
          </div>
        </div>
        <div class="meta">
          Weight: <strong>${Number(w.weightKg)} kg</strong> ·
          Sets: <strong>${Number(w.sets)}</strong> ·
          Reps: <strong>${Number(w.reps)}</strong> ·
          Date: <strong>${escapeHtml(w.date)}</strong> ·
          Completed: <strong>${w.completed ? 'Yes' : 'No'}</strong>
        </div>
        <div class="meta">
          Tags: ${Array.isArray(w.tags) && w.tags.length ? w.tags.map(escapeHtml).join(', ') : '—'} ·
          ID: <code>${escapeHtml(w.id)}</code>
        </div>
      </article>
    `
    )
    .join('');
}

async function loadAndRender() {
  try {
    const workouts = await fetchWorkouts(filterInput.value);
    renderWorkouts(workouts);
  } catch (err) {
    workoutsList.innerHTML = `<p class="status error">${escapeHtml(err.message)}</p>`;
  }
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  setStatus('Saving...', '');

  const formData = new FormData(form);
  const rawTags = String(formData.get('tags') || '');
  const payload = {
    exercise: String(formData.get('exercise') || '').trim(),
    muscleGroup: String(formData.get('muscleGroup') || '').trim(),
    weightKg: Number(formData.get('weightKg')),
    sets: Number(formData.get('sets')),
    reps: Number(formData.get('reps')),
    date: String(formData.get('date') || '').trim(),
    completed: formData.get('completed') === 'on',
    tags: rawTags
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean)
  };

  try {
    const res = await fetch('/api/workouts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json();

    if (!res.ok) {
      setStatus(`Error: ${data.error || res.statusText}`, 'error');
      return;
    }

    setStatus(`Saved "${data.exercise}" (ID: ${data.id})`, 'success');
    form.reset();
    setTodayDate();
    if (form.elements.completed) {
      form.elements.completed.checked = true;
    }
    await loadAndRender();
  } catch (err) {
    setStatus(`Network error: ${err.message}`, 'error');
  }
});

workoutsList.addEventListener('click', (event) => {
  const btn = event.target.closest('.inspect-btn');
  if (btn && btn.dataset.id) {
    inspectWorkout(btn.dataset.id);
  }
});

closeDetailBtn.addEventListener('click', () => {
  detailPanel.classList.add('hidden');
});

filterInput.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') {
    event.preventDefault();
    loadAndRender();
  }
});

applyFilterBtn.addEventListener('click', loadAndRender);
resetFilterBtn.addEventListener('click', () => {
  filterInput.value = '';
  loadAndRender();
});

setTodayDate();
loadAndRender();