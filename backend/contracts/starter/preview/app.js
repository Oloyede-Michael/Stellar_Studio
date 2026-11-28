const input = document.querySelector("#text");
const result = document.querySelector("#result");

document.querySelector("#calculate").addEventListener("click", async () => {
  const bytes = new TextEncoder().encode(input.value);
  try {
    const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
    result.textContent = Array.from(digest, (byte) => byte.toString(16).padStart(2, "0")).join("");
  } catch {
    result.textContent = "SHA-256 is unavailable in this preview.";
  }
});
