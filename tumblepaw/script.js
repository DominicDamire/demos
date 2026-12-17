// Every contact button opens a note: Tumblepaw is invented, so nobody gets called or emailed.
const notes = {
  call: ['Nobody to call.', 'This is a demo.', 'Tumblepaw is an invented business, and 01632\u00a0960147 is one of the numbers Ofcom sets aside for TV and radio drama. On a real site, this button would ring the groomer.'],
  email: ['No inbox here.', 'This is a demo.', 'Tumblepaw is an invented business and hello@tumblepaw.example is not a real address. On a real site, this button would start an email to the groomer.'],
  postcode: ['Nowhere to park.', 'This is a demo.', 'Demoford and its DM postcodes are invented. On a real site, this button would check whether the van reaches your street.'],
  social: ['No page to follow.', 'This is a demo.', 'Tumblepaw is an invented business and has no social pages. On a real site, this link would open them.'],
  source: ['No source post.', 'This is a demo.', 'Tumblepaw is an invented business. On a real site, each photo would open the post it came from.'],
  reviews: ['No reviews yet.', 'This is a demo.', 'Tumblepaw is an invented business, so nobody has reviewed it. On a real site, this button would open its public reviews.'],
};
const note = document.getElementById('note');
const menu = document.getElementById('menu');

// The header moves up once the top strip has scrolled away, so place the menu under it each time.
menu.addEventListener('beforetoggle', () => {
  menu.style.top = document.querySelector('.site-header').getBoundingClientRect().bottom + 10 + 'px';
});

document.addEventListener('click', (e) => {
  const trigger = e.target.closest('[data-note]');
  if (menu.contains(e.target) && e.target.closest('a, button')) menu.hidePopover();
  if (trigger) {
    const [title, em, text] = notes[trigger.dataset.note];
    const heading = note.querySelector('h2');
    heading.textContent = title + ' ';
    heading.append(Object.assign(document.createElement('em'), { textContent: em }));
    note.querySelector('p').textContent = text;
    note.showModal();
  } else if (e.target === note) note.close(); // click on the backdrop
});
