// Did this page open at the end of the way from the other collection (switch.js)? Then its first picture is already on the screen: no loading screen, and the 3D comes behind the still.
// A plain script in the head, before anything is painted. The mark counts once and for a short time, so a reload, a new tab or the back button open the page as always
if (window.name === 'other') document.documentElement.classList.add('arrived'); // in the frame of switch.js, where nobody sees it yet
try { if (Date.now() - sessionStorage.getItem('flew') < 15000) document.documentElement.classList.add('arrived'); sessionStorage.removeItem('flew'); } catch { /* no storage: the page opens as always */ }
// Pressed before the way over is ready, the link is a plain one: also then the other page opens on its picture, never on the loading screen
addEventListener('click', e => { if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || !e.target.closest?.('a[href="./"], a[href="earth.html"]')) return; try { sessionStorage.setItem('flew', Date.now()); } catch { /* no storage: the loading screen */ } }, true);
