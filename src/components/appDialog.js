// The native dialog element supplies focus trapping, Escape and focus restoration.
function showDialog(message, mode, initialValue = '') {
  return new Promise(resolve => {
    const dialog = document.createElement('dialog');
    dialog.className = 'read-only-dialog app-dialog';
    const form = document.createElement('form');
    form.method = 'dialog';
    const heading = document.createElement('h2');
    heading.textContent = mode === 'prompt' ? 'New file' : mode === 'confirm' ? 'Confirm action' : 'Notice';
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
    actions.className = 'd-flex justify-content-end gap-2';
    if (mode !== 'alert') {
      const cancel = document.createElement('button');
      cancel.type = 'button';
      cancel.className = 'btn btn-outline-secondary';
      cancel.textContent = 'Cancel';
      cancel.onclick = () => dialog.close();
      actions.append(cancel);
    }
    const accept = document.createElement('button');
    accept.className = 'btn btn-primary';
    accept.value = 'accept';
    accept.textContent = mode === 'prompt' ? 'Create' : mode === 'confirm' ? 'Confirm' : 'OK';
    actions.append(accept);
    form.append(actions);
    dialog.append(form);
    document.body.append(dialog);
    dialog.addEventListener('close', () => {
      const accepted = dialog.returnValue === 'accept';
      dialog.remove();
      resolve(mode === 'prompt' ? (accepted ? input.value.trim() : null) : accepted);
    }, { once: true });
    dialog.showModal();
    if (mode === 'prompt') input.select();
  });
}

export const showNotice = message => showDialog(message, 'alert');
export const confirmAction = message => showDialog(message, 'confirm');
export const requestFilename = (message, value) => showDialog(message, 'prompt', value);
