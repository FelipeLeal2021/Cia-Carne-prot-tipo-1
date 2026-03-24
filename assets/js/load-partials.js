async function loadPartial(selector, file) {
  const element = document.querySelector(selector);
  if (!element) return;

  try {
    const response = await fetch(file);

    if (!response.ok) {
      throw new Error(`Erro ao carregar ${file}: ${response.status}`);
    }

    const html = await response.text();
    element.innerHTML = html;
  } catch (error) {
    console.error(`Erro ao carregar partial ${file}:`, error);
  }
}

document.addEventListener("DOMContentLoaded", async () => {
  await loadPartial("#header", "partials/header.html");
  await loadPartial("#footer", "partials/footer.html");
});