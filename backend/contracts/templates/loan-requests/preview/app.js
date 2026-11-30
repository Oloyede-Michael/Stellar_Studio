const role = document.querySelector("#role");
const form = document.querySelector("#request");
const amount = document.querySelector("#amount");
const list = document.querySelector("#requests");
const notice = document.querySelector("#notice");
const balance = document.querySelector("#balance");
const requests = [];
let ownerFunds = 100;

function render() {
  const admin = role.value === "owner";
  form.hidden = admin;
  balance.textContent = "Administrator balance: " + ownerFunds + " test tokens";
  list.replaceChildren();
  for (const request of requests) {
    const row = document.createElement("li");
    row.textContent = "Request #" + request.id + " · " + request.amount + " tokens · " + (request.paid ? "Paid" : "Pending");
    if (admin && !request.paid) {
      const pay = document.createElement("button");
      pay.type = "button";
      pay.textContent = "Disburse";
      pay.addEventListener("click", () => {
        if (role.value !== "owner" || request.paid) return;
        if (request.amount > ownerFunds) {
          notice.textContent = "The administrator balance is too low.";
          return;
        }
        ownerFunds -= request.amount;
        request.paid = true;
        notice.textContent = "Test payout completed.";
        render();
      });
      row.append(pay);
    }
    list.append(row);
  }
}

role.addEventListener("change", () => {
  notice.textContent = "";
  render();
});
function submitRequest() {
  if (role.value !== "borrower" || !form.reportValidity()) return;
  requests.push({ id: requests.length + 1, amount: amount.valueAsNumber, paid: false });
  form.reset();
  notice.textContent = "Loan request submitted.";
  render();
}

document.querySelector("#submit-request").addEventListener("click", submitRequest);
amount.addEventListener("keydown", (event) => {
  if (event.key !== "Enter") return;
  event.preventDefault();
  submitRequest();
});
render();
