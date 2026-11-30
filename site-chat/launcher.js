(() => {
  if (self !== top || document.getElementById('hi-chat-launcher')) return;
  const rootPage = document.currentScript.dataset.page;
  // The contributor Worker shares this launcher but renders its own footer.
  if (!document.getElementById('hi-footer-feedback')) {
    const footer = document.querySelector('body > footer, main > footer, footer.site-footer') || document.body;
    const feedback = document.createElement('a');
    feedback.id = 'hi-footer-feedback';
    feedback.textContent = 'Give feedback';
    feedback.href = '/feedback#' + new URLSearchParams({page:rootPage});
    feedback.target = '_blank';
    feedback.rel = 'noopener';
    (footer.querySelector(':scope > .wrap') || footer).append(feedback);
  }
  const trigger = document.createElement('button');
  trigger.id = 'hi-chat-launcher';
  trigger.type = 'button';
  trigger.textContent = 'Chat with this website';
  trigger.setAttribute('aria-expanded', 'false');
  document.body.append(trigger);
  let frame;

  function context() {
    const id = location.hash.slice(1);
    const line = Math.min(innerHeight / 2, 260);
    const hit = document.elementFromPoint(Math.floor(innerWidth / 2), Math.floor(line));
    const section = hit?.closest('article[id],details[id],section[id]') ||
      (/^[\w-]{1,72}$/.test(id) && document.getElementById(id));
    return {page:rootPage + (section ? '#' + section.id : ''), theme:document.documentElement.dataset.theme};
  }
  function signal(type) {
    frame.contentWindow.postMessage({type, ...context()},location.origin);
  }
  function collapse() {
    frame.hidden = true;
    trigger.hidden = false;
    trigger.setAttribute('aria-expanded','false');
    trigger.focus({preventScroll:true});
  }
  trigger.addEventListener('click', () => {
    if (!frame) {
      frame = document.createElement('iframe');
      frame.id = 'hi-chat-sidebar';
      frame.title = 'Chat with Humanity Infrastructure';
      frame.referrerPolicy = 'no-referrer';
      frame.src = '/site-chat/panel';
      document.body.append(frame);
      trigger.setAttribute('aria-controls',frame.id);
    } else {
      frame.hidden = false;
      signal('hi-chat-open');
    }
    trigger.setAttribute('aria-expanded','true');
    trigger.hidden = true;
    frame.focus({preventScroll:true});
  });
  window.addEventListener('message', event => {
    if (!frame || event.origin !== location.origin || event.source !== frame.contentWindow) return;
    if (event.data === 'hi-chat-close') collapse();
    if (event.data === 'hi-chat-ready') signal('hi-chat-open');
  });
  window.addEventListener('keydown', event => {
    if (event.key === 'Escape' && frame && !frame.hidden && !event.defaultPrevented) collapse();
  });
})();
