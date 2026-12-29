// Did this page open at the end of the way from the other collection (switch.js)? Then its first picture is already on the screen: no loading screen, and the 3D comes behind the still.
// A plain script in the head, before anything is painted. The mark counts once and for a short time, so a reload, a new tab or the back button open the page as always
try { if (Date.now() - sessionStorage.getItem('flew') < 15000) document.documentElement.classList.add('arrived'); sessionStorage.removeItem('flew'); } catch { /* no storage: the page opens as always */ }
