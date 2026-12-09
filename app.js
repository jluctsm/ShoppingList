(() => {
  const KEY = 'shopinglist-v1';
  const today = new Date();
  const dateOptions = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' };
  const shortDate = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
  const money = n => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(Number(n) || 0);
  const dateLabel = d => new Intl.DateTimeFormat('fr-FR', dateOptions).format(new Date(`${d}T12:00:00`));
  const fresh = () => ({ active: { date: localDate(), store: '', items: [], amount: '' }, history: [] });
  function localDate() { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; }
  let state;
  try { state = JSON.parse(localStorage.getItem(KEY)) || fresh(); } catch { state = fresh(); }
  if (!state.active) state.active = fresh().active;
  if (!Array.isArray(state.active.items)) state.active.items = [];
  if (typeof state.active.store !== 'string') state.active.store = '';
  if (!Array.isArray(state.history)) state.history = [];
  let recognition = null, toastTimer;
  const $ = id => document.getElementById(id);
  const save = () => localStorage.setItem(KEY, JSON.stringify(state));
  function renderItems() {
    const list = $('itemsList'); list.replaceChildren();
    state.active.items.forEach(item => {
      const li = document.createElement('li'); li.className = 'item-row';
      const check = document.createElement('input'); check.type = 'checkbox'; check.className = 'item-check'; check.checked = !!item.checked; check.setAttribute('aria-label', `Marquer ${item.name} comme pris`);
      check.addEventListener('change', () => { item.checked = check.checked; save(); renderItems(); });
      const name = document.createElement('span'); name.className = `item-name${item.checked ? ' checked' : ''}`; name.textContent = item.name;
      const quantity = document.createElement('div'); quantity.className = 'quantity-control';
      const minus = document.createElement('button'); minus.type = 'button'; minus.textContent = '−'; minus.setAttribute('aria-label', `Diminuer la quantité de ${item.name}`); minus.addEventListener('click', () => changeQty(item, -1));
      const qty = document.createElement('span'); qty.className = 'quantity-value'; qty.textContent = item.quantity;
      const plus = document.createElement('button'); plus.type = 'button'; plus.textContent = '+'; plus.setAttribute('aria-label', `Augmenter la quantité de ${item.name}`); plus.addEventListener('click', () => changeQty(item, 1));
      quantity.append(minus, qty, plus);
      const remove = document.createElement('button'); remove.type = 'button'; remove.className = 'remove-button'; remove.textContent = '×'; remove.setAttribute('aria-label', `Supprimer ${item.name}`); remove.addEventListener('click', () => removeItem(item.name));
      li.append(check, name, quantity, remove); list.append(li);
    });
    const count = state.active.items.length, totalQty = state.active.items.reduce((n, i) => n + i.quantity, 0);
    $('emptyState').classList.toggle('hidden', count > 0);
    $('itemCount').textContent = count;
    $('remainingLabel').textContent = `${totalQty} article${totalQty > 1 ? 's' : ''}`;
  }
  function changeQty(item, delta) { item.quantity = Math.max(1, item.quantity + delta); save(); renderItems(); }
  function addItem(name) {
    name = name.trim().replace(/\s+/g, ' '); if (!name) return;
    const existing = state.active.items.find(i => i.name.toLocaleLowerCase('fr') === name.toLocaleLowerCase('fr'));
    if (existing) { existing.quantity += 1; existing.checked = false; } else state.active.items.push({ name, quantity: 1, checked: false });
    save(); renderItems(); $('itemInput').value = '';
  }
  function removeItem(name) {
    const index = state.active.items.findIndex(i => i.name.toLocaleLowerCase('fr') === name.trim().toLocaleLowerCase('fr'));
    if (index < 0) { setVoiceFeedback(`« ${name} » n’est pas dans votre liste.`); return false; }
    const removed = state.active.items.splice(index, 1)[0]; save(); renderItems(); setVoiceFeedback(`${removed.name} supprimé de la liste.`); return true;
  }
  function setVoiceFeedback(text) { $('voiceFeedback').textContent = text; }
  function showToast(text) { const el = $('toast'); el.textContent = text; el.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 2600); }
  function renderStats() {
    const h = state.history, spent = h.reduce((n, x) => n + Number(x.amount || 0), 0), items = h.reduce((n, x) => n + x.items.reduce((m, i) => m + (Number(i.quantity) || 1), 0), 0);
    $('statLists').textContent = h.length; $('statSpent').textContent = money(spent); $('statAverage').textContent = money(h.length ? spent / h.length : 0); $('statItems').textContent = items;
    $('historyCount').textContent = `${h.length} liste${h.length > 1 ? 's' : ''}`;
    const host = $('historyList'); host.replaceChildren(); $('emptyHistory').classList.toggle('hidden', h.length > 0);
    h.slice().reverse().slice(0, 20).forEach((entry, displayIndex) => {
      const row = document.createElement('div'); row.className = 'history-row';
      const date = document.createElement('div'); date.className = 'history-date'; const dateStrong = document.createElement('strong'); dateStrong.textContent = shortDate.format(new Date(`${entry.date}T12:00:00`)); const dateCount = document.createElement('span'); dateCount.textContent = `${entry.items.length} article${entry.items.length !== 1 ? 's' : ''}`; date.append(dateStrong, dateCount);
      const main = document.createElement('div'); main.className = 'history-main'; const store = document.createElement('strong'); store.textContent = entry.store || 'Magasin non précisé'; const names = document.createElement('span'); names.textContent = entry.items.map(i => `${i.quantity} × ${i.name}`).join(', ') || 'Aucun article'; main.append(store, names);
      const price = document.createElement('span'); price.className = 'history-price'; price.textContent = money(entry.amount);
      const restore = document.createElement('button'); restore.type = 'button'; restore.className = 'restore-button'; restore.textContent = 'Restaurer'; restore.setAttribute('aria-label', `Restaurer la liste du ${dateStrong.textContent}`);
      restore.addEventListener('click', () => restoreList(h.length - 1 - displayIndex));
      const remove = document.createElement('button'); remove.type = 'button'; remove.className = 'delete-history-button'; remove.textContent = '×'; remove.setAttribute('aria-label', `Supprimer la liste du ${dateStrong.textContent}`);
      remove.addEventListener('click', () => deleteArchivedList(h.length - 1 - displayIndex));
      row.append(date, main, price, restore, remove); host.append(row);
    });
  }
  function deleteArchivedList(index) {
    const entry = state.history[index];
    if (!entry || !window.confirm('Supprimer définitivement cette liste archivée ?')) return;
    state.history.splice(index, 1);
    save(); renderStats(); showToast('Liste archivée supprimée.');
  }
  function restoreList(index) {
    const [entry] = state.history.splice(index, 1);
    if (!entry) return;
    const currentHasContent = state.active.items.length > 0 || Number(state.active.amount) > 0;
    if (currentHasContent) {
      state.history.push({ date: state.active.date, store: state.active.store || '', amount: Number(state.active.amount) || 0, items: state.active.items.map(item => ({ ...item })) });
    }
    state.active = { date: entry.date, store: entry.store || '', amount: String(entry.amount || ''), items: entry.items.map(item => ({ ...item })) };
    save(); $('listDate').textContent = dateLabel(state.active.date); $('storeInput').value = state.active.store; $('amountInput').value = state.active.amount; renderItems(); renderStats();
    document.querySelector('[data-view="liste"]').click();
    showToast(currentHasContent ? 'Liste restaurée. La liste en cours a été archivée.' : 'Liste restaurée.');
  }
  $('todayLabel').textContent = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' }).format(today);
  $('listDate').textContent = dateLabel(state.active.date);
  $('storeInput').value = state.active.store;
  $('amountInput').value = state.active.amount;
  $('storeInput').addEventListener('input', e => { state.active.store = e.target.value; save(); });
  $('addForm').addEventListener('submit', e => { e.preventDefault(); const value = $('itemInput').value; if (!value.trim()) return $('itemInput').focus(); processVoice(value); });
  $('amountInput').addEventListener('input', e => { state.active.amount = e.target.value; save(); });
  $('finishButton').addEventListener('click', () => {
    if (!state.active.items.length) { showToast('Ajoutez au moins un article avant de terminer.'); return; }
    const finishedDate = localDate();
    state.history.push({ date: finishedDate, store: state.active.store || '', amount: Number(state.active.amount) || 0, items: state.active.items.map(i => ({ ...i })) });
    state.active = { date: finishedDate, store: '', items: [], amount: '' }; save(); $('listDate').textContent = dateLabel(state.active.date); $('storeInput').value = ''; $('amountInput').value = ''; renderItems(); renderStats(); showToast('Liste enregistrée. À la prochaine !');
  });
  document.querySelectorAll('.tab').forEach(button => button.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach(b => b.classList.toggle('active', b === button));
    const stats = button.dataset.view === 'stats'; $('listView').classList.toggle('hidden', stats); $('statsView').classList.toggle('hidden', !stats); if (stats) renderStats();
  }));
  function processVoice(raw) {
    const text = raw.trim().replace(/[.!?]+$/, ''); const command = text.match(/^(?:supprimer|retirer|enlever|effacer|ôter)\s+(?:de\s+ma\s+liste\s+)?(?:le|la|les|l['’])?\s*(.+)$/i);
    if (command) { const target = command[1].trim(); if (target) { const success = removeItem(target); if (!success) setVoiceFeedback(`Je n’ai pas trouvé « ${target} » dans votre liste.`); } return; }
    const add = text.match(/^(?:ajouter|ajoute|mets|mettre|note|noter)\s+(?:à\s+ma\s+liste\s+)?(?:du|de la|de l['’]|des|un|une|le|la|les|l['’])?\s*(.+)$/i);
    if (add && add[1].trim()) { addItem(add[1]); setVoiceFeedback(`${add[1].trim()} ajouté à la liste.`); return; }
    addItem(text); setVoiceFeedback(`${text} ajouté à la liste.`);
  }
  $('voiceButton').addEventListener('click', () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) { $('itemInput').placeholder = 'Dictez « ajouter du lait »…'; $('itemInput').focus(); setVoiceFeedback('Utilisez le micro du clavier pour dicter une commande, puis touchez Ajouter.'); return; }
    if (recognition) { recognition.stop(); return; }
    recognition = new SpeechRecognition(); recognition.lang = 'fr-FR'; recognition.interimResults = false; recognition.maxAlternatives = 1;
    $('voiceButton').classList.add('listening'); $('voiceLabel').textContent = 'Je vous écoute…'; setVoiceFeedback('Dites le nom de l’article ou « supprimer » suivi de son nom.');
    recognition.onresult = e => processVoice(e.results[0][0].transcript);
    recognition.onerror = e => setVoiceFeedback(e.error === 'not-allowed' ? 'Autorisez le microphone, ou utilisez la dictée du clavier.' : 'Reconnaissance indisponible : dictez la commande avec le micro du clavier, puis touchez Ajouter.');
    recognition.onend = () => { recognition = null; $('voiceButton').classList.remove('listening'); $('voiceLabel').textContent = 'Parler ou dicter'; };
    recognition.start();
  });
  renderItems();
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    const scriptURL = document.currentScript && document.currentScript.src;
    const workerURL = scriptURL ? new URL('service-worker.js', scriptURL) : new URL('./service-worker.js', location.href);
    navigator.serviceWorker.register(workerURL).catch(() => {});
  }
})();
