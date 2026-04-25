(function () {
  const MAX_TOTAL = 20;
  const sidebar = document.getElementById('notification-sidebar');
  const aoraSidebar = document.getElementById('aora-sidebar');

  function fmt(date) {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  }

  window.addNotification = function (source, message, isAgent = false, actions = []) {
    const target = isAgent ? aoraSidebar : sidebar;

    // Drop oldest when at cap
    const existing = target.querySelectorAll('.notification-card');
    if (existing.length >= MAX_TOTAL) {
      target.removeChild(target.lastElementChild);
    }

    const card = document.createElement('div');
    const type = isAgent ? 'agent' : source.toLowerCase().startsWith('calendar') ? 'calendar' : '';
    card.className = 'notification-card' + (type ? ` ${type}` : '');

    const header = document.createElement('div');
    header.className = 'notif-header';

    const src = document.createElement('div');
    src.className = 'notif-source';
    src.textContent = source;

    const closeBtn = document.createElement('button');
    closeBtn.className = 'notif-close';
    closeBtn.textContent = '×';
    closeBtn.addEventListener('click', () => {
      card.style.transition = 'opacity 0.2s ease, transform 0.2s ease';
      card.style.opacity = '0';
      card.style.transform = isAgent ? 'translateX(20px)' : 'translateX(-20px)';
      setTimeout(() => card.remove(), 200);
    });

    header.appendChild(src);
    header.appendChild(closeBtn);
    card.appendChild(header);

    for (const [cls, text] of [
      ['notif-message',   message],
      ['notif-timestamp', fmt(new Date())],
    ]) {
      const el = document.createElement('div');
      el.className = cls;
      el.textContent = text;
      card.appendChild(el);
    }

    if (actions.length) {
      const actionsEl = document.createElement('div');
      actionsEl.className = 'notif-actions';
      for (const { label, onClick } of actions) {
        const btn = document.createElement('button');
        btn.className = 'notif-action-btn';
        btn.textContent = label;
        btn.addEventListener('click', () => onClick(btn));
        actionsEl.appendChild(btn);
      }
      card.appendChild(actionsEl);
    }

    target.insertBefore(card, target.firstChild);
    target.scrollTop = 0;
  };
})();
