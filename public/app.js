async function loadProducts() {
  const res = await fetch('/api/products');
  const data = await res.json();
  const container = document.getElementById('products');

  data.forEach(p => {
    const div = document.createElement('div');
    div.className = 'product-card';
    div.innerHTML = `
      <h3>${p.name}</h3>
      <p>Category: ${p.category}</p>
      <p>Material: ${p.material}</p>
      <button data-id="${p.id}">View carbon impact</button>
    `;
    container.appendChild(div);
  });

  container.addEventListener('click', e => {
    if (e.target.tagName === 'BUTTON') {
      const id = e.target.getAttribute('data-id');
      // Store selected product id in window so SalesIQ can read it (optional)
      window.currentProductId = id;
      alert('Now click the chat widget – the bot will help you with impact for this product.');
    }
  });
}

loadProducts();
