'use strict';
for (const section of document.querySelectorAll('[data-discussion]')) {
  const url = '/api/discussion?topic=' + encodeURIComponent(section.dataset.discussion);
  const form = section.querySelector('[data-comment-form]');
  const readStatus = section.querySelector('[data-comments-status]');
  const submitStatus = section.querySelector('[data-submit-status]');

  if (!form) continue;
  if (section.tagName === 'DETAILS') {
    const openLinkedDiscussion = () => {
      if (location.hash === '#' + section.id) section.open = true;
    };
    window.addEventListener('hashchange', openLinkedDiscussion);
    openLinkedDiscussion();
  }

  async function loadComments() {
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error();
      const {comments} = await response.json();
      const items = comments.map(comment => {
        const item = document.createElement('li');
        const author = document.createElement('strong');
        author.textContent = comment.name || 'Anonymous';
        const message = document.createElement('p');
        message.textContent = comment.text;
        item.append(author, ' · ' + comment.date, message);
        return item;
      });
      section.querySelector('[data-comments]').replaceChildren(...items);
      readStatus.textContent = items.length ? '' : 'No published comments yet.';
    } catch {
      readStatus.textContent = 'Comments could not be loaded. Refresh to try again.';
    }
  }
  readStatus.textContent = 'Loading comments…';
  loadComments();
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const button = form.querySelector('button');
    if (button.disabled) return;
    button.disabled = true;
    submitStatus.textContent = 'Submitting…';
    try {
      const response = await fetch(url, {
        method: 'POST', headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(Object.fromEntries(new FormData(form)))
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Please try again.');
      form.reset();
      submitStatus.textContent = 'Received. Your comment is awaiting review.';
    } catch (error) {
      submitStatus.textContent = error.message || 'Could not connect. Please try again.';
    } finally {
      button.disabled = false;
    }
  });
  form.querySelector('button').disabled = false;
}
