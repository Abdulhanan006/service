console.log('dashboard.js loaded');

window.addEventListener('error', (event) => {
  console.error('Uncaught JS error:', event.message, 'at', event.filename + ':' + event.lineno + ':' + event.colno);
});

window.addEventListener('unhandledrejection', (event) => {
  console.error('Unhandled promise rejection:', event.reason);
});

function initDashboard() {
  console.log('initDashboard started');

  // Check auth
  const token = localStorage.getItem('token');
  console.log('token:', token);
  if (!token) {
    if (window.location.pathname !== '/login') {
      window.location.href = '/login';
    }
    return;
  }

  // Set User Email
  const user = JSON.parse(localStorage.getItem('user'));
  console.log('user:', user);
  if (user && user.email) {
    const adminEmailEl = document.getElementById('adminEmail');
    if (adminEmailEl) {
      adminEmailEl.textContent = user.email.split('@')[0];
    }
  }

  // Initial Data Load
  loadServices();

  // Event Listeners for search and filter
  let searchTimeout;
  const searchInput = document.getElementById('globalSearch');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      clearTimeout(searchTimeout);
      searchTimeout = setTimeout(() => {
        currentPage = 1;
        loadServices();
      }, 500);
    });
  }

  const categoryFilter = document.getElementById('categoryFilter');
  if (categoryFilter) {
    categoryFilter.addEventListener('change', () => {
      currentPage = 1;
      loadServices();
    });
  }

  // Image Preview Logic
  const imageUpload = document.getElementById('imageUpload');
  if (imageUpload) {
    imageUpload.addEventListener('change', function(e) {
      const file = e.target.files[0];
      if (file) {
        const reader = new FileReader();
        reader.onload = function(e) {
          const preview = document.getElementById('imagePreview');
          if (preview) {
            preview.src = e.target.result;
            preview.style.display = 'block';
          }
          const imageUrlInput = document.getElementById('imageUrl');
          if (imageUrlInput) {
            imageUrlInput.value = '';
          }
        };
        reader.readAsDataURL(file);
      }
    });
  }

  const imageUrlInput = document.getElementById('imageUrl');
  if (imageUrlInput) {
    imageUrlInput.addEventListener('input', function(e) {
      const url = e.target.value;
      const preview = document.getElementById('imagePreview');
      if (preview) {
        if (url) {
          preview.src = url;
          preview.style.display = 'block';
        } else {
          preview.style.display = 'none';
        }
      }
      if (imageUpload) {
        imageUpload.value = '';
      }
    });
  }

  // Mobile sidebar toggle
  const sidebarToggle = document.getElementById('sidebarToggle');
  if (sidebarToggle && window.innerWidth <= 768) {
    sidebarToggle.style.display = 'block';
    sidebarToggle.addEventListener('click', () => {
      const sidebar = document.getElementById('sidebar');
      if (sidebar) {
        sidebar.classList.toggle('show');
      }
    });
  }
}

// State
let currentPage = 1;
let totalPages = 1;

initDashboard();

// Fetch and display services
async function loadServices(page = 1) {
  currentPage = page;
  const token = localStorage.getItem('token');
  const search = document.getElementById('globalSearch').value;
  const category = document.getElementById('categoryFilter').value;

  const tableBody = document.getElementById('servicesList');
  const loader = document.getElementById('loader');
  const emptyState = document.getElementById('emptyState');
  const table = document.getElementById('servicesTable');

  table.style.display = 'none';
  emptyState.style.display = 'none';
  loader.style.display = 'flex';

  try {
    console.log('loadServices called', { page, search, category });

    let url = `/api/services?page=${page}&limit=10`;
    if (search) url += `&search=${encodeURIComponent(search)}`;
    if (category) url += `&category=${encodeURIComponent(category)}`;

    console.log('Fetching URL:', url);

    const response = await fetch(url);
    const data = await response.json();

    console.log('Response status:', response.status);
    console.log('Data received:', data);

    if (response.ok) {
      renderServices(data.services);
      renderPagination(data.page, data.pages);
      updateStats(data.services, data.total);
      
      loader.style.display = 'none';
      if (data.services.length > 0) {
        table.style.display = 'table';
      } else {
        emptyState.style.display = 'block';
      }
    } else {
      throw new Error(data.message || 'Failed to fetch services');
    }
  } catch (error) {
    showToast(error.message, 'error');
    loader.style.display = 'none';
  }
}

// Render Table Rows
function renderServices(services) {
  const tbody = document.getElementById('servicesList');
  tbody.innerHTML = '';

  services.forEach(service => {
    const tr = document.createElement('tr');
    
    // Format Date
    const date = new Date(service.createdAt).toLocaleDateString('en-US', {
      year: 'numeric', month: 'short', day: 'numeric'
    });

    const statusClass = service.status === 'active' ? 'status-active' : 'status-inactive';
    
    // Handle image rendering safely
    let imgSrc = service.image_url;
    if(imgSrc && imgSrc.startsWith('/uploads/')) {
        imgSrc = imgSrc;
    }

    tr.innerHTML = `
      <td>
        <img src="${imgSrc}" alt="${service.title}" class="service-img" onerror="this.src='https://via.placeholder.com/50?text=No+Img'">
      </td>
      <td>
        <div style="font-weight: 600; color: var(--dark);">${service.title}</div>
        <div style="font-size: 0.8rem; color: var(--gray); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 200px;">
          ${service.description}
        </div>
      </td>
      <td><span style="background: var(--bg-color); padding: 0.2rem 0.6rem; border-radius: 6px; font-size: 0.85rem;">${service.category}</span></td>
      <td><span class="status-badge ${statusClass}">${service.status}</span></td>
      <td style="font-size: 0.9rem; color: var(--text-muted);">${date}</td>
      <td>
        <div class="action-btns">
          <button class="btn-icon btn-edit" onclick="editService('${service._id}')" title="Edit">
            <i class="fas fa-pen"></i>
          </button>
          <button class="btn-icon btn-del" onclick="triggerDelete('${service._id}')" title="Delete">
            <i class="fas fa-trash"></i>
          </button>
        </div>
      </td>
    `;
    tbody.appendChild(tr);
  });
}

// Render Pagination
function renderPagination(page, pages) {
  const pagination = document.getElementById('pagination');
  pagination.innerHTML = '';
  
  if (pages <= 1) return;

  const prevBtn = document.createElement('button');
  prevBtn.className = 'page-btn';
  prevBtn.innerHTML = '<i class="fas fa-chevron-left"></i>';
  prevBtn.disabled = page === 1;
  prevBtn.onclick = () => loadServices(page - 1);
  pagination.appendChild(prevBtn);

  for (let i = 1; i <= pages; i++) {
    const btn = document.createElement('button');
    btn.className = `page-btn ${i === page ? 'active' : ''}`;
    btn.textContent = i;
    btn.onclick = () => loadServices(i);
    pagination.appendChild(btn);
  }

  const nextBtn = document.createElement('button');
  nextBtn.className = 'page-btn';
  nextBtn.innerHTML = '<i class="fas fa-chevron-right"></i>';
  nextBtn.disabled = page === pages;
  nextBtn.onclick = () => loadServices(page + 1);
  pagination.appendChild(nextBtn);
}

// Update Dashboard Stats
function updateStats(currentServices, total) {
  document.getElementById('totalServicesCount').textContent = total;
  
  // Just approximate counts for current page view to save API calls, 
  // or ideally the API should return these aggregates.
  // For this demo, we'll calculate based on current view.
  let active = currentServices.filter(s => s.status === 'active').length;
  let inactive = currentServices.filter(s => s.status === 'inactive').length;
  
  document.getElementById('activeServicesCount').textContent = active;
  document.getElementById('inactiveServicesCount').textContent = inactive;
}

// Modal Functions
function openServiceModal() {
  document.getElementById('serviceForm').reset();
  document.getElementById('serviceId').value = '';
  document.getElementById('existingImageUrl').value = '';
  const preview = document.getElementById('imagePreview');
  if (preview) {
    preview.style.display = 'none';
    preview.src = '';
  }
  
  const modalTitle = document.getElementById('modalTitle');
  if (modalTitle) {
    modalTitle.textContent = 'Add New Service';
  }
  const overlay = document.getElementById('serviceModalOverlay');
  if (overlay) {
    overlay.classList.add('active');
  }
}
window.openServiceModal = openServiceModal;

function closeServiceModal() {
  const overlay = document.getElementById('serviceModalOverlay');
  if (overlay) {
    overlay.classList.remove('active');
  }
}
window.closeServiceModal = closeServiceModal;

// Add/Update Service
async function saveService() {
  const id = document.getElementById('serviceId').value;
  const title = document.getElementById('title').value;
  const category = document.getElementById('category').value;
  const status = document.getElementById('status').value;
  const description = document.getElementById('description').value;
  const imageUpload = document.getElementById('imageUpload').files[0];
  const imageUrl = document.getElementById('imageUrl').value;
  const existingImageUrl = document.getElementById('existingImageUrl').value;

  if (!title || !category || !description) {
    showToast('Please fill all required fields', 'error');
    return;
  }

  if (!imageUpload && !imageUrl && !existingImageUrl) {
    showToast('Please provide an image', 'error');
    return;
  }

  const saveBtn = document.getElementById('saveServiceBtn');
  const originalText = saveBtn.innerHTML;
  saveBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Saving...';
  saveBtn.disabled = true;

  try {
    const token = localStorage.getItem('token');
    let url = '/api/services';
    let method = 'POST';

    if (id) {
      url = `/api/services/${id}`;
      method = 'PUT';
    }

    // Use FormData for file upload
    const formData = new FormData();
    formData.append('title', title);
    formData.append('category', category);
    formData.append('status', status);
    formData.append('description', description);
    
    if (imageUpload) {
      formData.append('image', imageUpload);
    } else if (imageUrl) {
      formData.append('image_url', imageUrl);
    } else if (existingImageUrl) {
      formData.append('image_url', existingImageUrl);
    }

    const response = await fetch(url, {
      method: method,
      headers: {
        'Authorization': `Bearer ${token}`
        // Do NOT set Content-Type to application/json when using FormData
      },
      body: formData
    });

    const data = await response.json();

    if (response.ok) {
      showToast(`Service ${id ? 'updated' : 'added'} successfully`, 'success');
      closeServiceModal();
      loadServices(currentPage);
    } else {
      throw new Error(data.message || 'Operation failed');
    }
  } catch (error) {
    showToast(error.message, 'error');
  } finally {
    saveBtn.innerHTML = originalText;
    saveBtn.disabled = false;
  }
}
window.saveService = saveService;

// Edit Service
async function editService(id) {
  try {
    const response = await fetch(`/api/services/${id}`);
    const data = await response.json();

    if (response.ok) {
      document.getElementById('serviceId').value = data._id;
      document.getElementById('title').value = data.title;
      document.getElementById('category').value = data.category;
      document.getElementById('status').value = data.status;
      document.getElementById('description').value = data.description;
      
      const preview = document.getElementById('imagePreview');
      if (preview) {
        preview.src = data.image_url;
        preview.style.display = 'block';
      }
      const existingImageUrlInput = document.getElementById('existingImageUrl');
      if (existingImageUrlInput) {
        existingImageUrlInput.value = data.image_url;
      }
      
      // Clear inputs
      const uploadInput = document.getElementById('imageUpload');
      if (uploadInput) {
        uploadInput.value = '';
      }
      const imageUrlInput = document.getElementById('imageUrl');
      if (imageUrlInput) {
        imageUrlInput.value = '';
      }

      const modalTitle = document.getElementById('modalTitle');
      if (modalTitle) {
        modalTitle.textContent = 'Edit Service';
      }
      const overlay = document.getElementById('serviceModalOverlay');
      if (overlay) {
        overlay.classList.add('active');
      }
    } else {
      throw new Error('Failed to fetch service details');
    }
  } catch (error) {
    showToast(error.message, 'error');
  }
}
window.editService = editService;

// Delete Functions
function triggerDelete(id) {
  const deleteServiceIdInput = document.getElementById('deleteServiceId');
  if (deleteServiceIdInput) {
    deleteServiceIdInput.value = id;
  }
  const overlay = document.getElementById('deleteModalOverlay');
  if (overlay) {
    overlay.classList.add('active');
  }
}
window.triggerDelete = triggerDelete;

function closeDeleteModal() {
  const overlay = document.getElementById('deleteModalOverlay');
  if (overlay) {
    overlay.classList.remove('active');
  }
}
window.closeDeleteModal = closeDeleteModal;

async function confirmDelete() {
  const id = document.getElementById('deleteServiceId').value;
  const token = localStorage.getItem('token');

  try {
    const response = await fetch(`/api/services/${id}`, {
      method: 'DELETE',
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });

    if (response.ok) {
      showToast('Service deleted successfully', 'success');
      closeDeleteModal();
      loadServices(currentPage);
    } else {
      const data = await response.json();
      throw new Error(data.message || 'Failed to delete service');
    }
  } catch (error) {
    showToast(error.message, 'error');
    closeDeleteModal();
  }
}
window.confirmDelete = confirmDelete;

// Toast System
function showToast(message, type = 'success') {
  const container = document.getElementById('toastContainer');
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  
  const icon = type === 'success' ? 'fa-check-circle' : 'fa-exclamation-circle';
  const color = type === 'success' ? 'var(--success)' : 'var(--danger)';

  toast.innerHTML = `
    <i class="fas ${icon}" style="color: ${color}; font-size: 1.2rem;"></i>
    <div style="font-weight: 500;">${message}</div>
  `;

  container.appendChild(toast);

  // Animate in
  setTimeout(() => toast.classList.add('show'), 10);

  // Remove after 3 seconds
  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}
