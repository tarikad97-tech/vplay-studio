const products = [
  {
    id: "gich",
    name: "GICH",
    category: "game",
    label: "لعبة",
    description: "لعبة تفاعلية مليئة بالتحديات، اختبر مهاراتك واستمتع بتجربة لعب ممتعة.",
    icon: "G",
    version: "قريباً",
    downloadUrl: ""
  }
];

const grid = document.getElementById("productsGrid");
const search = document.getElementById("searchInput");
const count = document.getElementById("productCount");
const filters = document.querySelectorAll(".filter");

let activeFilter = "all";

function renderProducts() {
  const query = search.value.trim().toLowerCase();

  const visible = products.filter(product => {
    const matchesFilter = activeFilter === "all" || product.category === activeFilter;
    const matchesSearch = (product.name + " " + product.description).toLowerCase().includes(query);
    return matchesFilter && matchesSearch;
  });

  count.textContent = `${visible.length} منتج`;

  if (!visible.length) {
    grid.innerHTML = '<div class="empty">لا توجد منتجات تطابق بحثك حالياً.</div>';
    return;
  }

  grid.innerHTML = visible.map(product => `
    <article class="product-card">
      <div class="product-cover">
        <div class="product-logo">${product.icon}</div>
        ${product.downloadUrl ? "" : `<span class="product-badge">${product.version}</span>`}
      </div>
      <div class="product-info">
        <div class="product-meta">
          <h3>${product.name}</h3>
          <span class="tag">${product.label}</span>
        </div>
        <p>${product.description}</p>
        ${
          product.downloadUrl
            ? `<a class="product-action" href="${product.downloadUrl}" target="_blank" rel="noopener">تحميل التطبيق ←</a>`
            : `<span class="product-action disabled">${product.version}</span>`
        }
      </div>
    </article>
  `).join("");
}

search.addEventListener("input", renderProducts);

filters.forEach(button => {
  button.addEventListener("click", () => {
    activeFilter = button.dataset.filter;
    filters.forEach(item => item.classList.toggle("active", item === button));
    renderProducts();
  });
});

document.getElementById("year").textContent = new Date().getFullYear();
renderProducts();
