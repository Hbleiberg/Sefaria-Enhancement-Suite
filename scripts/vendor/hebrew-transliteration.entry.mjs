/* What SES uses from hebrew-transliteration. scripts/build-vendor.mjs bundles this file and
   the two packages into src/vendor/hebrew-transliteration.js. */
import { transliterate, SBL } from 'hebrew-transliteration';
import { brillAcademic } from 'hebrew-transliteration/schemas';

globalThis.SES = globalThis.SES || {};
globalThis.SES.vendor = globalThis.SES.vendor || {};
globalThis.SES.vendor.hebrewTransliteration = { transliterate, SBL, brillAcademic };
