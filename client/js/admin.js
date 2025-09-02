if (window.location.href.match('products.html') !== null) {
    window.onload = fetchProducts;
} if (window.location.pathname.includes('edit-product.html')) {
  window.onload = loadEditForm;
}

async function loadEditForm() {
  const urlParams = new URLSearchParams(window.location.search);
  const productId = urlParams.get('id');

  navbarLinks(true, 3);

  if (!productId) return;

  try {
    const response = await fetch(`http://localhost:8080/admin/products/${productId}`, {
      headers: {
        'Authorization': 'Bearer ' + localStorage.getItem('token')
      }
    });

    if (!response.ok) {
      throw new Error('Failed to fetch product for editing.');
    }

    const data = await response.json();

    // Populate form
    document.getElementById('productId').value = data._id;
    document.getElementById('title').value = data.title;
    if (data.imageUrl && !data.imageUrl.includes('fakepath')) {
      const img = document.getElementById('image');
      if (img) {
        img.src = data.imageUrl;
      }
    }
    document.getElementById('price').value = data.price;
    document.getElementById('description').value = data.description;

    document.querySelector('.edit-form .btn').textContent = 'Update Resource';

  } catch (err) {
    console.error(err);
    alert('Failed to load product data.');
  }
}


function navbarLinks(isAuthenticated, activeLinkNUM) {
  const navLeftUl = document.getElementById('left-list');
  const navRightUl = document.getElementById('right-list');

  if (navLeftUl.getAttribute('data-rendered') === 'true') return;

  if (isAuthenticated) {
    navLeftUl.insertAdjacentHTML('beforeend', `
      <li><a href="../shop/cart.html" id="nav-1">Cart</a></li>
      <li><a href="../shop/orders.html" id="nav-2">Orders</a></li>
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

async function fetchProducts() {
  try {
    const response = await fetch(`http://localhost:8080/admin/products`, {
      headers: {
        'Authorization': 'Bearer ' + localStorage.getItem('token')
      }
    });

    if (!response.ok) {
      throw new Error('Failed to fetch Products');
    }

    const data = await response.json();

    navbarLinks(data.isAuthenticated, 4);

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
          <a class="btn" href="edit-product.html?id=${p._id}">Edit</a>
          <button class="btn" type="button" onclick="deleteProduct('${p._id}')">Delete</button>
        </div>
      `;

      container.appendChild(div);
    });

  } catch (error) {
    console.error(error);
    document.getElementById('product-grid').innerHTML = '<h1>Error loading products.</h1>';
  }
}

async function logout() {

  localStorage.removeItem('token');
  
  window.location.href = '../shop/products.html';
}

async function updateProduct() {
  const productId = document.getElementById('productId').value.trim();
  const title = document.getElementById('title').value.trim();
  const imageInput = document.getElementById('image');
  const image = imageInput.files[0];
  const price = document.getElementById('price').value.trim();
  const description = document.getElementById('description').value.trim();

  
  const payload = {
    title,
    image,
    price,
    description
  };
  
  
  const method = productId ? 'PUT' : 'POST';
  const url = productId 
  ? `http://localhost:8080/admin/edit-product/${productId}` 
  : `http://localhost:8080/admin/add-product`;
  
  const formData = new FormData();
  formData.append('title', payload.title);
  formData.append('image', payload.image);
  formData.append('price', payload.price);
  formData.append('description', payload.description);

  
  try {
    const response = await fetch(url, {
      method: method,
      headers: {
        'Authorization': 'Bearer ' + localStorage.getItem('token')
      },
      body: formData
    });

    if (!response.ok) {
      const errorData = await response.json();
      console.log(`Error: ${errorData.message || 'Something went wrong.'}`);
      return;
    }

    const result = await response.json();
    console.log(productId ? 'Product updated!' : 'Product added!');
    window.location.href = '../shop/products.html';

  } catch (err) {
    console.error('Fetch error:', err);
    alert('Failed to save the product. Try again.');
  }
}

const deleteProduct = async (productId) => {
    const response = await fetch('http://localhost:8080/admin/product/' + productId, {
        method: 'DELETE',
        headers: {
            'Authorization': 'Bearer ' + localStorage.getItem('token')
        }
    })
    
    if (!response.ok) {
      const errorData = await response.json();
      console.log(`Error: ${errorData.message || 'Something went wrong.'}`);
      return;
    }

    const data = await response.json();
    console.log(data);
    window.location.href = './products.html'
};