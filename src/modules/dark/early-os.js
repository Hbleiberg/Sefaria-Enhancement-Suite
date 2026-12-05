/* Registered by the background script while dark mode is set to Follow my device: the same as
   early-on.js, but only when the device asks for a dark color scheme. */
if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
  document.documentElement.setAttribute('data-ses-dark', '');
}
