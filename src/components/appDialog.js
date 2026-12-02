// The native dialog element supplies focus trapping, Escape and focus restoration.
function showDialog(message, mode, { initialValue = '', title, acceptLabel, cancelLabel } = {}) {
  return new Promise(resolve => {
    const dialog = document.createElement('dialog');
    dialog.className = 'read-only-dialog app-dialog';
    const form = document.createElement('form');
    form.method = 'dialog';
    const heading = document.createElement('h2');
    heading.textContent = title ?? (mode === 'prompt' ? 'New file' : mode === 'confirm' ? 'Confirm action' : 'Notice');
    dialog.setAttribute('aria-label', heading.textContent);
    const description = document.createElement('p');
    description.textContent = message;
    form.append(heading, description);
    const input = document.createElement('input');
    if (mode === 'prompt') {
      input.className = 'form-control mb-3';
      input.setAttribute('aria-label', message);
      input.value = initialValue;
      form.append(input);
    }
    const actions = document.createElement('div');
    actions.className = 'd-flex flex-wrap justify-content-end gap-2';
    if (mode !== 'alert') {
      const cancel = document.createElement('button');
      cancel.type = 'button';
      cancel.className = 'btn btn-outline-secondary';
      cancel.textContent = cancelLabel ?? 'Cancel';
      cancel.autofocus = mode === 'choice' || (mode === 'confirm' && !!cancelLabel);
      cancel.onclick = () => dialog.close();
      actions.append(cancel);
    }
    if (mode === 'choice') {
      const discard = document.createElement('button');
      discard.className = 'btn btn-outline-danger';
      discard.value = 'discard';
      discard.textContent = 'Discard changes';
      actions.append(discard);
    }
    const accept = document.createElement('button');
    accept.className = 'btn btn-primary';
    accept.value = 'accept';
    accept.textContent = acceptLabel ?? (mode === 'prompt' ? 'Create' : mode === 'confirm' ? 'Confirm' : 'OK');
    actions.append(accept);
    form.append(actions);
    dialog.append(form);
    document.body.append(dialog);
    dialog.addEventListener('close', () => {
      const accepted = dialog.returnValue === 'accept';
      dialog.remove();
      if (mode === 'choice') resolve(dialog.returnValue);
      else resolve(mode === 'prompt' ? (accepted ? input.value.trim() : null) : accepted);
    }, { once: true });
    dialog.showModal();
    if (mode === 'prompt') input.select();
  });
}

export const showNotice = (message, options) => showDialog(message, 'alert', options);
export const confirmAction = (message, options) => showDialog(message, 'confirm', options);
export const chooseSaveAction = (message, title) => showDialog(message, 'choice', { title, acceptLabel: 'Save changes' });
export const requestFilename = (message, initialValue) => showDialog(message, 'prompt', { initialValue });
