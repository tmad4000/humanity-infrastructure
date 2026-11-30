(() => {
  const context = new URLSearchParams(location.hash.slice(1));
  const draft = (context.get('draft') || '').slice(0,700);
  let source = 'https://humanityinfrastructure.com/';
  try {
    const page = new URL(context.get('page'));
    if (['https://humanityinfrastructure.com','https://patronage.humanityinfrastructure.com'].includes(page.origin)) {
      source = page.origin + page.pathname;
    }
  } catch {}
  if (location.hash) history.replaceState(null,'',location.pathname);
  if (draft) {
    document.querySelector('#draft-copy').textContent = draft;
    document.querySelector('#chat-draft').hidden = false;
  }
  const button = document.querySelector('#open');
  window.addEventListener('witfeedback:ready', () => {
    const open = () => window.WitFeedback.open();
    button.hidden = false;
    button.addEventListener('click',open);
    open();
    // The widget's public open() method takes no arguments. Keep the original
    // text available above even if the widget changes or restores an older draft.
    const field = document.getElementById('wit-feedback-widget')?.shadowRoot?.querySelector('#agent-text');
    if (draft && field && !field.value) {
      field.value = draft;
      field.dispatchEvent(new Event('input',{bubbles:true}));
    }
  },{once:true});
  const widget = document.createElement('script');
  widget.src = 'https://worldissuetracker.com/widget/wit-feedback.js';
  Object.assign(widget.dataset,{mode:'feedback',trigger:'none',trackerSlug:'humanity-infrastructure',app:'Humanity Infrastructure',sourceUrl:source});
  widget.onerror = () => { document.querySelector('#status').textContent = 'The form could not load. You can still open the feedback board below.'; };
  document.head.append(widget);
})();
