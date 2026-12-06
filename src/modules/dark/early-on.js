/* Registered by the background script while dark mode is set to On, to run before the page
   first paints: with dark.css already attached, this one attribute makes the page dark from
   its first frame. The dark module takes over once the content script has read the settings. */
document.documentElement.setAttribute('data-ses-dark', '');
