const form = document.querySelector('#account-form');
const signIn = document.querySelector('#sign-in');
const signUp = document.querySelector('#sign-up');
const submit = document.querySelector('#account-submit');
const feedback = document.querySelector('#account-feedback');
const nameField = document.querySelector('#name-field');
const params = new URLSearchParams(location.search);
const destinations = new Map([['trips', '/#trips'], ['host', '/host']]);
const next = destinations.get(params.get('next')) || '/';
let creating = false;

function showMode(signingUp) {
  creating = signingUp;
  signIn.setAttribute('aria-pressed', String(!creating));
  signUp.setAttribute('aria-pressed', String(creating));
  document.querySelector('#account-title').textContent = creating ? 'Your next stay awaits.' : 'Welcome back.';
  document.querySelector('#account-intro').textContent = creating
    ? 'Create an account to reserve stays and keep your trips in one place.'
    : 'Sign in to reserve stays and manage your trips.';
  document.querySelector('#password-hint').hidden = !creating;
  nameField.hidden = !creating;
  form.elements.name.disabled = !creating;
  form.elements.name.required = creating;
  form.elements.password.autocomplete = creating ? 'new-password' : 'current-password';
  form.elements.password.minLength = creating ? 10 : 0;
  form.elements.password.value = '';
  submit.textContent = creating ? 'Create account' : 'Sign in';
  feedback.textContent = '';
}

signIn.addEventListener('click', () => showMode(false));
signUp.addEventListener('click', () => showMode(true));
showMode(params.get('mode') === 'signup');

form.addEventListener('submit', async event => {
  event.preventDefault();
  submit.disabled = signIn.disabled = signUp.disabled = true;
  feedback.textContent = creating ? 'Creating your account…' : 'Signing in…';
  try {
    const response = await fetch('/api/auth/' + (creating ? 'sign-up' : 'sign-in'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(Object.fromEntries(new FormData(form)))
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error);
    location.replace(next);
  } catch (error) {
    feedback.textContent = error.message || 'Please try again.';
    submit.disabled = signIn.disabled = signUp.disabled = false;
  }
});
