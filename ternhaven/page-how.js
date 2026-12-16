import { $, you, keep, opts, PEOPLE, bus, yourSeats, fitSelects } from './ui.js';
$('#party').innerHTML = opts(PEOPLE, you.people);
const draw = () => {
  $('#bus').innerHTML = bus(you.people); keep(); fitSelects();
  $('#seat-line').innerHTML = `${yourSeats(you.people)} Cappadocia fills all sixteen, Crete stops at twelve, so the spare seats go to coats.`;
};
$('#party').addEventListener('change', (e) => { you.people = +e.target.value; draw(); });
document.fonts.ready.then(fitSelects); addEventListener('resize', fitSelects); draw();
