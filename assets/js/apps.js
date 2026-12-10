const products = [
  {
    id: "gich",
    name: "GICH",
    category: "game",
    label: "لعبة",
    platform: "Android",
    description: "لعبة تفاعلية مليئة بالتحديات. استمتع بطور الحملة الأصلي والطور اللانهائي، واجمع العملات والجواهر والنجوم وقطرات الماء ضمن نظام مكافآت جديد، مع تحسينات في اللعب والمؤثرات البصرية.",
    icon: "G",
    version: "V3.3",
    downloadUrl: "https://github.com/tarikad100-tech/Chromora/releases/download/v3.3.0/app-release.apk",
    releaseUrl: "https://github.com/tarikad100-tech/Chromora/releases/tag/v3.3.0"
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
        <span class="product-badge">${product.version}</span>
      </div>
      <div class="product-info">
        <div class="product-meta">
          <h3>${product.name}</h3>
          <span class="tags">
            <span class="tag">${product.label}</span>
            ${product.platform ? `<span class="tag tag-platform">${product.platform}</span>` : ""}
          </span>
        </div>
        <p>${product.description}</p>
        ${
          product.downloadUrl
            ? `<a class="product-action product-download" href="${product.downloadUrl}" rel="noopener" download>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m0 0l-5-5m5 5l5-5M5 21h14"/></svg>
                <span>تحميل ${product.name} (APK)</span>
              </a>
              <small class="product-hint">هذا ملف APK رسمي مباشر وليس من متجر تطبيقات، لذلك قد يطلب منك Android السماح بالتثبيت من المتصفح. أوقف هذا الخيار بعد انتهاء التثبيت.</small>
              ${product.releaseUrl ? `<a class="product-link" href="${product.releaseUrl}" target="_blank" rel="noopener">تفاصيل الإصدار على GitHub</a>` : ""}`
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
