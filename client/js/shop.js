if (window.location.href.match('products.html') !== null) {
    window.onload = fetchProducts;
} else if (window.location.href.match('detail.html') !== null) {
    window.onload = fetchProduct;
} else if (window.location.href.match('cart.html') !== null) {
    window.onload = fetchCart;
} else if (window.location.href.match('orders.html') !== null) {
    window.onload = fetchOrders;
}

function renderPagination({ currentPage, previousPage, nextPage, lastPage, hasPreviousPage, hasNextPage }) {
  const paginationContainer = document.getElementById('pagination');
  if (!paginationContainer) return;

  let html = '';

  if (currentPage !== 1 && previousPage !== 1) {
    html += `<a href="#" data-page="1">1</a>`;
  }
  if (hasPreviousPage) {
    html += `<a href="#" data-page="${previousPage}">${previousPage}</a>`;
  }

  // Current page - highlighted
  html += `<a href="#" class="active" data-page="${currentPage}">${currentPage}</a>`;

  if (hasNextPage) {
    html += `<a href="#" data-page="${nextPage}">${nextPage}</a>`;
  }
  if (currentPage !== lastPage && nextPage !== lastPage) {
    html += `<a href="#" data-page="${lastPage}">${lastPage}</a>`;
  }

  paginationContainer.innerHTML = html;

  paginationContainer.querySelectorAll('a').forEach(link => {
    link.addEventListener('click', (event) => {
      event.preventDefault();
      const page = +event.target.getAttribute('data-page');
      fetchProducts(page);
    });
  });
}

function navbarLinks(isAuthenticated, activeLinkNUM) {
  const navLeftUl = document.getElementById('left-list');
  const navRightUl = document.getElementById('right-list');

  if (navLeftUl.getAttribute('data-rendered') === 'true') return;

  if (isAuthenticated) {
    navLeftUl.insertAdjacentHTML('beforeend', `
      <li><a href="./cart.html" id="nav-1">Cart</a></li>
      <li><a href="./orders.html" id="nav-2">Orders</a></li>
      <li><a href="../admin/edit-product.html" id="nav-3">Add Product</a></li>
      <li><a href="../admin/products.html" id="nav-4">Admin Products</a></li>
    `);
    navLeftUl.setAttribute('data-rendered', 'true');

    const activeLink = document.getElementById(`nav-${activeLinkNUM}`);
    if (activeLink) {
      activeLink.classList.add('active');
    }
  }

  if (!isAuthenticated) {
    navRightUl.innerHTML = `
      <li style="margin-right: 15px;">
        <a href="../auth/login.html">Login</a>
      </li>
      <li>
        <a href="../auth/signup.html">Signup</a>
      </li>
    `;
  } else {
    navRightUl.innerHTML = `
      <li>
        <button class="btn" style="border: none; color: lightgray;" type="button" onclick="logout()">Logout</button>
      </li>
    `;
  }
}

async function fetchProducts(page = 1) {
  try {
    const response = await fetch(`http://localhost:8080/?page=${page}`, {
      headers: {
        'Authorization': 'Bearer ' + localStorage.getItem('token')
      }
    });

    if (!response.ok) {
      throw new Error('Failed to fetch resources');
    }

    const data = await response.json();

    navbarLinks(data.isAuthenticated, 0);

    const container = document.getElementById('product-grid');
    container.innerHTML = '';

    if (!data.prods || data.prods.length === 0) {
      container.innerHTML = '<h1>No Products Found!</h1>';
      return;
    }

    data.prods.forEach(p => {
      const div = document.createElement('div');
      div.classList.add('item');

      div.innerHTML = `
        <h3>${p.title}</h3>
        <img alt="${p.title}" src="http://localhost:8080/${p.imageUrl}" width="200" height="150" />
        <p><strong>Price:</strong> ${p.price}</p>
        <p><strong>Description:</strong> ${p.description}</p>
        <div class="buttons">
          <a class="btn" href="detail.html?id=${p._id}">Details</a>
          <button class="btn" onclick="addToCart('${p._id}')">Add To Cart</button>
        </div>
      `;

      container.appendChild(div);
    });

    // Render pagination
    renderPagination({
      currentPage: data.currentPage,
      previousPage: data.previousPage,
      nextPage: data.nextPage,
      lastPage: data.lastPage,
      hasPreviousPage: data.hasPreviousPage,
      hasNextPage: data.hasNextPage,
    });

  } catch (error) {
    console.error(error);
    document.getElementById('product-grid').innerHTML = '<h1>Error loading resources.</h1>';
  }
}


async function logout() {

  localStorage.removeItem('token');
  
  window.location.href = './products.html';
}

async function addToCart(productId) {
  const token = localStorage.getItem('token');
  if (!token) {
    alert('You must be logged in.');
    return;
  }

  try {
    const response = await fetch('http://localhost:8080/cart', {
      method: 'POST',
      headers: {
        'Authorization': 'Bearer ' + token,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ productId })
    });

    const data = await response.json();
    
    if (!response.ok) {
      throw new Error(data.message || 'Adding to cart failed');
    }

    window.location.href = './cart.html';

  } catch (error) {
    console.error(error);
  }
}

async function fetchProduct() {
  try {
    const params = new URLSearchParams(window.location.search);
    const productId = params.get('id');

    if (!productId) {
      throw new Error('Missing product ID');
    }

    const response = await fetch(`http://localhost:8080/products/${productId}`, {
      headers: {
        'Authorization': 'Bearer ' + localStorage.getItem('token')
      }
    });
    if (!response.ok) {
      throw new Error('Failed to fetch product');
    }

    const productData = await response.json();

    navbarLinks(productData.isAuthenticated, 0);


    const container = document.getElementById('product-grid');
    container.innerHTML = '';


    const div = document.createElement('div');
    div.classList.add('item');

    div.innerHTML = `
      <h3>${productData.product.title}</h3>
      <img alt="productData.product.title" src="productData.product.imageUrl" />
      <p><strong>Price:</strong> ${productData.product.price}</p>
      <p><strong>Description:</strong> ${productData.product.description}</p>
      <div class="buttons">
        <button class="btn" onclick="addToCart('${productData.product._id}')">Add To Cart</button>
      </div>
    `;
    
    container.appendChild(div);
  } catch (error) {
    console.error(error);
    document.getElementById('product-grid').innerHTML = '<h1>Error loading resource.</h1>';
  }
}

async function fetchCart() {
    try {
        const response = await fetch('http://localhost:8080/cart', {
            method: 'GET',
            headers: {
                'Authorization' : 'Bearer ' + localStorage.getItem('token'),
                'Content-Type': 'application/json'
            }
        });
        if (!response.ok) {
            throw new Error('Failed to fetch cart products.');
        }

        const cartProducts = await response.json();

        navbarLinks(cartProducts.isAuthenticated, 1);

        const container = document.getElementById('product-grid');
        container.innerHTML = '';

        if (!cartProducts.products || cartProducts.products.length === 0) {
            container.innerHTML = '<h1>No Products Found!</h1>';
            return;
        }

        cartProducts.products.forEach(p => {
            const div = document.createElement('div');
            div.classList.add('item');

            div.innerHTML = `
                <h3>${p.productId.title}</h3>
                <p><strong>Quantity:</strong> ${p.quantity}</p>
                <p><strong>Price:</strong> ${p.productId.price * p.quantity}</p>
                <div class="buttons">
                  <button class="btn" onclick="deleteCartItem('${p.productId._id}')">Delete</button>                  
                </div>
            `;

            container.appendChild(div);
        });
        container.innerHTML += `
          <a class="btn" href="./checkout.html">Order now</a>
        `;
    } catch (error) {
        console.error(error);
        document.getElementById('product-grid').innerHTML = '<h1>Error loading cart products.</h1>';
    }
};

async function fetchOrders() {
  try {
    const response = await fetch('http://localhost:8080/orders', {
      method: 'GET',
      headers: {
        'Authorization': 'Bearer ' + localStorage.getItem('token'),
        'Content-Type': 'application/json'
      }
    });

    if (!response.ok) {
      throw new Error('Failed to fetch borrow history');
    }

    const ordersData = await response.json();

    navbarLinks(ordersData.isAuthenticated, 2);

    const container = document.getElementById('product-grid');
    container.innerHTML = '';

    if (!ordersData.orders || ordersData.orders.length === 0) {
      container.innerHTML = '<h1>No Orders Found!</h1>';
      return;
    }

    ordersData.orders.forEach(order => {
      const recordDiv = document.createElement('div');
      recordDiv.classList.add('record-entry');

      const innerItems = order.products.map(p => `
        <div class="item">
          <h3>${p.product.title} (${p.quantity})</h3>
        </div>
      `).join('');

      recordDiv.innerHTML = `
        <h3>#${order._id} - <button onclick="downloadInvoice('${order._id}')" class="btn" style="border: none;">Invoice</button></h3>
        <div class="item-grid">
          ${innerItems}
        </div>
      `;

      container.appendChild(recordDiv);
    });

  } catch (error) {
    console.error(error);
    document.getElementById('resource-grid').innerHTML = '<h1>Error loading borrow history.</h1>';
  }
}

async function deleteCartItem(productId) {
  const response = await fetch('http://localhost:8080/cart-delete-item', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer ' + localStorage.getItem('token')
        },
        body: JSON.stringify({ productId })
    })
    
    if (!response.ok) {
      const errorData = await response.json();
      console.log(`Error: ${errorData.message || 'Something went wrong.'}`);
      return;
    }

    const data = await response.json();
    console.log(data);
    window.location.href = './cart.html'
}

function downloadInvoice(id) {
  const token = localStorage.getItem('token');

  // Step 1: Open the tab immediately
  const newTab = window.open('', '_blank');
  if (!newTab) {
    alert('Popup blocked! Please allow popups for this website.');
    return;
  }

  // Step 2: Set up listener in new tab via a small HTML template
  const tabHtml = `
    <html>
      <head>
        <title>Invoice ${id}</title>
      </head>
      <body style="margin:0">
        <p>Loading invoice...</p>
        <script>
          window.addEventListener('message', function(event) {
            const blobUrl = event.data.blobUrl;
            const fileName = event.data.fileName;

            // Replace content with the embedded PDF
            document.body.innerHTML = \`
              <embed src="\${blobUrl}" type="application/pdf" width="100%" height="100%" />
              <a href="\${blobUrl}" download="\${fileName}" id="downloadLink" style="display:none;">Download</a>
            \`;

            // Trigger download
            document.getElementById('downloadLink').click();
          }, false);
        </script>
      </body>
    </html>
  `;

  // Write HTML template to the new tab
  newTab.document.open();
  newTab.document.write(tabHtml);
  newTab.document.close();

  // Step 3: Fetch the blob and post it to the new tab
  fetch(`http://localhost:8080/orders/${id}`, {
    method: 'GET',
    headers: {
      'Authorization': 'Bearer ' + token
    }
  })
  .then(response => {
    if (!response.ok) throw new Error('Failed to download invoice');
    return response.blob();
  })
  .then(blob => {
    const blobUrl = URL.createObjectURL(blob);
    newTab.postMessage({
      blobUrl: blobUrl,
      fileName: `invoice-${id}.pdf`
    }, '*');

    setTimeout(() => URL.revokeObjectURL(blobUrl), 10000);
  })
  .catch(err => {
    console.error(err);
    newTab.document.body.innerHTML = '<p style="color:red;">Failed to load invoice.</p>';
    alert('Error downloading invoice');
  });
}
