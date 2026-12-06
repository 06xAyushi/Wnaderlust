function messageButton(trip, label) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'secondary';
  button.textContent = label;
  button.addEventListener('click', () => showConversation(trip, label));
  return button;
}

function showConversation(trip, label) {
  const dialog = document.createElement('dialog');
  dialog.className = 'message-dialog dialog-content';
  dialog.setAttribute('aria-labelledby', 'conversation-title');
  dialog.innerHTML = `
    <h2 id="conversation-title"></h2>
    <div class="message-actions">
      <button type="button" class="secondary refresh">Refresh messages</button>
      <button type="button" class="secondary close-message">Close</button>
    </div>
    <div class="message-list"></div>
    <form class="review-form">
      <label>Message<textarea name="text" rows="3" required maxlength="1000"></textarea></label>
      <button type="submit" class="primary">Send message</button>
      <p role="status"></p>
    </form>`;
  dialog.querySelector('h2').textContent = label;
  const form = dialog.querySelector('form');
  const feedback = dialog.querySelector('[role=status]');
  const list = dialog.querySelector('.message-list');
  const refresh = dialog.querySelector('.refresh');
  const submit = form.querySelector('button');
  const endpoint = '/api/bookings/' + trip.id + '/messages';

  function render(messages) {
    list.replaceChildren(...messages.map(message => {
      const item = document.createElement('article');
      item.className = 'guest-review';
      const byline = document.createElement('strong');
      byline.textContent = message.role + ' · ' + new Date(message.sentAt).toLocaleString();
      const text = document.createElement('p');
      text.textContent = message.text;
      item.append(byline, text);
      return item;
    }));
    if (!messages.length) list.textContent = 'No messages yet.';
    list.scrollTop = list.scrollHeight;
  }

  async function load(options) {
    refresh.disabled = submit.disabled = true;
    feedback.textContent = options ? 'Sending…' : 'Loading messages…';
    try {
      const response = await fetch(endpoint, options);
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      render(result);
      if (options) form.reset();
      feedback.textContent = options ? 'Message sent.' : '';
    } catch (error) {
      feedback.textContent = error.message;
    } finally {
      refresh.disabled = submit.disabled = false;
    }
  }
  refresh.addEventListener('click', () => load());
  dialog.querySelector('.close-message').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  form.addEventListener('submit', event => {
    event.preventDefault();
    load({
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: form.elements.text.value })
    });
  });
  document.body.append(dialog);
  dialog.showModal();
  load();
}
