import { $, asked, FLATS, flat, LIT, remember } from './ui.js';
import { pounds, stampDuty } from './data.js';
const form = $('#who'); form.flat.innerHTML = FLATS.filter((f) => f.status === 'free').reverse().map((f) => `<option value="${f.id}">${f.id}, ${f.type.said.toLowerCase()}, ${pounds(f.price)}</option>`).join('');
form.flat.value = flat(asked.get('flat'))?.status === 'free' ? asked.get('flat') : LIT;
const show = () => {
  const f = flat(form.flat.value), first = form.first.checked, p = f.price, ten = p / 10, tax = stampDuty(p, first), late = first && p > 500000 ? ' The lower rate for a first home stops at £500,000, so it does not help here.' : '';
  const STEPS = [
    ['Any week, Thursday to Sunday', 'Come and look', 'Come twice if you can, once at low tide and once on a weekday morning when the saw is going. Nobody will ring you afterwards unless you ask us to.', '£0', ''],
    ['The day you decide', 'Reserve it', `We take flat ${f.id} off the list for 28 days and hold the price. You give us the name of your solicitor and, if you need a mortgage, a letter from the bank.`, '£1,000', 'Part of the price, not on top of it'],
    ['Weeks two to four', 'Your solicitor reads everything', 'The lease, the service charge, the fire safety papers and the list of what is not finished. A surveyor can come in on any weekday.', 'Their bill', 'Ask for a fixed price before you start'],
    ['By day 28', 'Exchange contracts', 'From here neither of us can walk away without losing money. You pay a tenth of the price, less the £1,000 you already paid.', pounds(ten - 1000), `${pounds(p)} ÷ 10 − £1,000`],
    ['Four weeks later, or when you like', 'Pay the rest and get the keys', 'The bank sends its part, you send yours. We meet you at the door, read the meters with you and write down anything that is scratched.', pounds(p - ten), `${pounds(p)} − ${pounds(ten)}`],
    ['Within 14 days of the keys', 'Stamp duty', `Your solicitor pays it to the state for you. This is for a home that will be your only one.${late}`, pounds(tax), first && p <= 500000 ? `Nothing on the first £300,000, then 5% of ${pounds(Math.max(0, p - 300000))}` : `2% of £125,000, then 5% of ${pounds(p - 250000)}`],
    ['The first two years', 'We come back and mend things', 'New buildings move and doors start to stick. Ring the same number, and a joiner comes within ten working days.', '£0', ''],
  ];
  $('#steps').innerHTML = STEPS.map(([when, h, text, pay, how], i) => `<li ${i === STEPS.length - 1 ? 'class="last"' : ''}><p class="when">${when}</p><div><h2>${h}</h2><p>${text}</p></div><p class="pay"><strong>${pay}</strong>${how ? `<small>${how}</small>` : ''}</p></li>`).join('') + `<li class="last"><p class="when">All together</p><div><h2>Price and stamp duty</h2><p>Without your solicitor, surveyor and bank.</p></div><p class="pay"><strong>${pounds(p + tax)}</strong><small>£1,000 + ${pounds(ten - 1000)} + ${pounds(p - ten)} + ${pounds(tax)}</small></p></li>`;
  remember({ flat: f.id });
};
form.addEventListener('input', show); show();
