const account = document.querySelector("#account");
const count = document.querySelector("#count");
const counts = new Map();
function render() {
  count.textContent = counts.get(account.value) ?? 0;
}
account.addEventListener("change", render);
document.querySelector("#increment").addEventListener("click", () => {
  counts.set(account.value, (counts.get(account.value) ?? 0) + 1);
  render();
});
