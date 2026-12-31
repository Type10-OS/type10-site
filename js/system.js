// Preselects the visitor's system in install.html. Without this script, Windows stays selected.
const agent = navigator.userAgent;
const id = /Android|iPhone|iPad|CrOS/.test(agent) ? '' : /Macintosh/.test(agent) ? 'mac' : /Linux/.test(agent) ? 'lin' : '';
if (id) document.getElementById(id).checked = true;
