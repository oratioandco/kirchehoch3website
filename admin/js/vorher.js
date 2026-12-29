// start.mjs starts the editor itself, after the fields are known to it. Its words are German, whatever the phone speaks.
window.CMS_MANUAL_INIT = true;
Object.defineProperty(navigator, 'languages', { get: () => ['de'] });
Object.defineProperty(navigator, 'language', { get: () => 'de' });
