const guests = new Set();
const guest = document.querySelector('#guest');
const button = document.querySelector('#check-in');

function showStatus() {
  const checkedIn = guests.has(guest.value);
  button.disabled = checkedIn;
  button.textContent = checkedIn ? 'Already checked in' : 'Check in';
  document.querySelector('#count').textContent = `${guests.size} ${guests.size === 1 ? 'guest' : 'guests'} checked in`;
}

guest.addEventListener('change', showStatus);
button.addEventListener('click', () => {
  guests.add(guest.value);
  showStatus();
});
