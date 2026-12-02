// The only JavaScript on the public site.
const form = document.getElementById('enquiry');
form?.addEventListener('submit', async (event) => {
  event.preventDefault();
  const status = form.querySelector('.form-status');
  const button = form.querySelector('button');
  button.disabled = true;
  status.textContent = 'Sending…';
  try {
    const response = await fetch('/api/enquiries', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(Object.fromEntries(new FormData(form))),
    });
    if (!response.ok) throw new Error((await response.json().catch(() => ({}))).error);
    form.reset();
    status.textContent = 'Enquiry sent.';
    window.gtag?.('event', 'generate_lead');
  } catch (error) {
    status.textContent = error.message || 'Could not send. Check your connection and try again.';
  } finally {
    button.disabled = false;
  }
});
