const input = document.querySelector("#board-search");
const entries = Array.from(document.querySelectorAll("tbody tr"), row => ({
  row,
  text: Array.from(row.cells, cell => cell.textContent).join(" ").toLowerCase(),
}));
document.querySelector("#search-tools").hidden = false;
input.addEventListener("input", () => {
  const words = input.value.trim().toLowerCase().split(/\s+/);
  let count = 0;
  for (const entry of entries) {
    entry.row.hidden = !words.every(word => entry.text.includes(word));
    if (!entry.row.hidden) count++;
  }
  document.querySelector("#count").textContent = count
    ? `${count} matching ${count === 1 ? "listing" : "listings"}.`
    : "No matching listings. Try a city, platform or year.";
});
