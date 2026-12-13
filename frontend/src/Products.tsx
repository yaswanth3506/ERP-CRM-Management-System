
import { useEffect, useState, type FormEvent } from "react";
import {
  Search,
  Plus,
  Package,
  Boxes,
  AlertTriangle,
  IndianRupee,
  Pencil,
  Trash2,
  Eye,
  X,
  RefreshCw,
  ArrowDownToLine,
  ArrowUpFromLine,
  MapPin,
  History,
} from "lucide-react";
import "./Products.css";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000";

type Product = {
  id: number;
  name: string;
  sku: string;
  category: string;
  unitPrice: number | string;
  currentStock: number;
  minStockAlert: number;
  location: string;
  createdAt?: string;
  updatedAt?: string;
  stockMovements?: StockMovement[];
};

type StockMovement = {
  id: number;
  productId: number;
  quantity: number;
  type: "IN" | "OUT";
  reason: string;
  createdAt: string;
  createdBy?: {
    id: number;
    name: string;
    email: string;
    role: string;
  };
};

type ProductForm = {
  name: string;
  sku: string;
  category: string;
  unitPrice: string;
  minStockAlert: string;
  location: string;
};

type StockForm = {
  quantity: string;
  type: "IN" | "OUT";
  reason: string;
};

const emptyForm: ProductForm = {
  name: "",
  sku: "",
  category: "",
  unitPrice: "",
  minStockAlert: "5",
  location: "",
};

const emptyStockForm: StockForm = {
  quantity: "",
  type: "IN",
  reason: "",
};

function getToken() {
  return localStorage.getItem("token");
}

async function apiRequest(url: string, options: RequestInit = {}) {
  const token = getToken();

  const response = await fetch(`${API}${url}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    let message =
      data.message ||
      data.error ||
      `Request failed with status ${response.status}`;

    if (data.errors) {
      message += `: ${JSON.stringify(data.errors)}`;
    }

    throw new Error(message);
  }

  return data;
}

function getProductList(data: any): Product[] {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data.products)) return data.products;
  if (Array.isArray(data.data)) return data.data;
  return [];
}

function formatPrice(value: number | string) {
  return Number(value || 0).toLocaleString("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  });
}

function formatDate(date?: string) {
  if (!date) return "—";

  const parsed = new Date(date);

  if (Number.isNaN(parsed.getTime())) return date;

  return parsed.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function isLowStock(product: Product) {
  return product.currentStock <= product.minStockAlert;
}

export default function Products() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [showStockForm, setShowStockForm] = useState(false);
  const [showDetails, setShowDetails] = useState(false);

  const [editing, setEditing] = useState<Product | null>(null);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);

  const [form, setForm] = useState<ProductForm>(emptyForm);
  const [stockForm, setStockForm] = useState<StockForm>(emptyStockForm);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Fetch products
  const fetchProducts = async () => {
    try {
      setLoading(true);
      setError("");

      const data = await apiRequest("/products?limit=100");
      setProducts(getProductList(data));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load products"
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProducts();
  }, []);

  // Search
  const filteredProducts = products.filter((product) => {
    const term = search.toLowerCase();

    return (
      product.name?.toLowerCase().includes(term) ||
      product.sku?.toLowerCase().includes(term) ||
      product.category?.toLowerCase().includes(term) ||
      product.location?.toLowerCase().includes(term)
    );
  });

  const lowStockCount = products.filter(isLowStock).length;

  const totalUnits = products.reduce(
    (total, product) => total + Number(product.currentStock || 0),
    0
  );

  const inventoryValue = products.reduce(
    (total, product) =>
      total +
      Number(product.unitPrice || 0) * Number(product.currentStock || 0),
    0
  );

  // Form handler
  const handleChange = (field: keyof ProductForm, value: string) => {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  };

  // Open add form
  const openAddForm = () => {
    setEditing(null);
    setForm({ ...emptyForm });
    setError("");
    setSuccess("");
    setShowForm(true);
  };

  // Open edit form
  const openEditForm = (product: Product) => {
    setEditing(product);

    setForm({
      name: product.name || "",
      sku: product.sku || "",
      category: product.category || "",
      unitPrice: String(product.unitPrice ?? ""),
      minStockAlert: String(product.minStockAlert ?? 0),
      location: product.location || "",
    });

    setError("");
    setShowDetails(false);
    setShowForm(true);
  };

  // Close product form
  const closeForm = () => {
    setShowForm(false);
    setEditing(null);
    setForm({ ...emptyForm });
    setError("");
  };

  // Save product
  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    setError("");
    setSuccess("");

    const unitPrice = Number(form.unitPrice);
    const minStockAlert = Number(form.minStockAlert);

    if (
      !form.name.trim() ||
      !form.sku.trim() ||
      !form.category.trim() ||
      !form.location.trim()
    ) {
      setError("Please fill in all required fields.");
      return;
    }

    if (!Number.isFinite(unitPrice) || unitPrice <= 0) {
      setError("Enter a valid unit price greater than zero.");
      return;
    }

    if (
      !Number.isInteger(minStockAlert) ||
      minStockAlert < 0
    ) {
      setError("Minimum stock alert must be a valid non-negative whole number.");
      return;
    }

    const payload = {
      name: form.name.trim(),
      sku: form.sku.trim(),
      category: form.category.trim(),
      unitPrice,
      minStockAlert,
      location: form.location.trim(),
    };

    try {
      setSaving(true);

      if (editing) {
        await apiRequest(`/products/${editing.id}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });

        setSuccess("Product updated successfully!");
      } else {
        await apiRequest("/products", {
          method: "POST",
          body: JSON.stringify(payload),
        });

        setSuccess("Product added successfully!");
      }

      setShowForm(false);
      setEditing(null);
      setForm({ ...emptyForm });

      await fetchProducts();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to save product"
      );
    } finally {
      setSaving(false);
    }
  };

  // Delete product
  const handleDelete = async (product: Product) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${product.name}" (${product.sku})?`
    );

    if (!confirmed) return;

    try {
      setError("");

      await apiRequest(`/products/${product.id}`, {
        method: "DELETE",
      });

      setProducts((previous) =>
        previous.filter((item) => item.id !== product.id)
      );

      setSuccess("Product deleted successfully!");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to delete product"
      );
    }
  };

  // Open stock movement form
  const openStockForm = (product: Product, type: "IN" | "OUT") => {
    setSelectedProduct(product);
    setStockForm({
      ...emptyStockForm,
      type,
    });
    setError("");
    setShowStockForm(true);
  };

  const closeStockForm = () => {
    setShowStockForm(false);
    setSelectedProduct(null);
    setStockForm({ ...emptyStockForm });
    setError("");
  };

  // Record stock movement
  const handleStockSubmit = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    if (!selectedProduct) return;

    setError("");

    const quantity = Number(stockForm.quantity);

    if (!Number.isInteger(quantity) || quantity <= 0) {
      setError("Enter a valid whole-number quantity greater than zero.");
      return;
    }

    if (!stockForm.reason.trim()) {
      setError("Please enter a reason for this stock movement.");
      return;
    }

    if (
      stockForm.type === "OUT" &&
      quantity > selectedProduct.currentStock
    ) {
      setError(
        `Insufficient stock. Available stock: ${selectedProduct.currentStock}.`
      );
      return;
    }

    try {
      setSaving(true);

      await apiRequest(
        `/products/${selectedProduct.id}/stock-movements`,
        {
          method: "POST",
          body: JSON.stringify({
            quantity,
            type: stockForm.type,
            reason: stockForm.reason.trim(),
          }),
        }
      );

      setSuccess(
        `Stock ${stockForm.type === "IN" ? "added" : "removed"} successfully!`
      );

      setShowStockForm(false);
      setSelectedProduct(null);
      setStockForm({ ...emptyStockForm });

      await fetchProducts();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to record stock movement"
      );
    } finally {
      setSaving(false);
    }
  };

  // View product details and movement history
  const openDetails = async (product: Product) => {
    try {
      setError("");

      const data = await apiRequest(`/products/${product.id}`);
      setSelectedProduct(data.product || data);
      setShowDetails(true);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load product details"
      );
    }
  };

  const closeDetails = () => {
    setSelectedProduct(null);
    setShowDetails(false);
  };

  return (
    <div className="products-page">
      {/* Header */}
      <div className="products-header">
        <div>
          <h1>Products & Inventory</h1>
          <p>Manage products, stock levels and inventory movements.</p>
        </div>

        <button
          type="button"
          className="add-product-btn"
          onClick={openAddForm}
        >
          <Plus size={18} />
          Add Product
        </button>
      </div>

      {/* Alerts */}
      {error && !showForm && !showStockForm && (
        <div className="product-alert product-alert-error">
          {error}
          <button
            type="button"
            onClick={() => setError("")}
            aria-label="Close error"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {success && (
        <div className="product-alert product-alert-success">
          {success}
          <button
            type="button"
            onClick={() => setSuccess("")}
            aria-label="Close success message"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* Summary cards */}
      <div className="product-stats">
        <div className="product-stat-card">
          <div className="product-stat-icon">
            <Package size={22} />
          </div>
          <div>
            <span>Total Products</span>
            <h2>{products.length}</h2>
          </div>
        </div>

        <div className="product-stat-card">
          <div className="product-stat-icon">
            <Boxes size={22} />
          </div>
          <div>
            <span>Total Stock Units</span>
            <h2>{totalUnits.toLocaleString("en-IN")}</h2>
          </div>
        </div>

        <div className="product-stat-card">
          <div className="product-stat-icon product-stat-warning">
            <AlertTriangle size={22} />
          </div>
          <div>
            <span>Low Stock Products</span>
            <h2>{lowStockCount}</h2>
          </div>
        </div>

        <div className="product-stat-card">
          <div className="product-stat-icon">
            <IndianRupee size={22} />
          </div>
          <div>
            <span>Stock Value</span>
            <h2>{formatPrice(inventoryValue)}</h2>
          </div>
        </div>
      </div>

      {/* Toolbar */}
      <div className="products-toolbar">
        <div className="product-search">
          <Search size={18} />
          <input
            type="text"
            placeholder="Search by product, SKU, category or location..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>

        <button
          type="button"
          className="refresh-products-btn"
          onClick={fetchProducts}
          disabled={loading}
        >
          <RefreshCw size={18} />
          {loading ? "Loading..." : "Refresh"}
        </button>
      </div>

      {/* Products table */}
      <div className="products-table-container">
        <table className="products-table">
          <thead>
            <tr>
              <th>Product</th>
              <th>SKU</th>
              <th>Category</th>
              <th>Unit Price</th>
              <th>Current Stock</th>
              <th>Location</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>

          <tbody>
            {loading ? (
              <tr>
                <td colSpan={8} className="products-empty">
                  Loading products...
                </td>
              </tr>
            ) : filteredProducts.length === 0 ? (
              <tr>
                <td colSpan={8} className="products-empty">
                  {search
                    ? "No products found matching your search."
                    : "No products added yet. Click Add Product to get started."}
                </td>
              </tr>
            ) : (
              filteredProducts.map((product) => (
                <tr key={product.id}>
                  <td>
                    <div className="product-name-cell">
                      <strong>{product.name}</strong>
                      <span>Product #{product.id}</span>
                    </div>
                  </td>

                  <td>
                    <span className="product-sku">{product.sku}</span>
                  </td>

                  <td>{product.category}</td>

                  <td className="product-price">
                    {formatPrice(product.unitPrice)}
                  </td>

                  <td>
                    <strong>{product.currentStock}</strong>
                  </td>

                  <td>
                    <span className="product-location">
                      <MapPin size={14} />
                      {product.location}
                    </span>
                  </td>

                  <td>
                    <span
                      className={`product-stock-badge ${
                        isLowStock(product)
                          ? "product-stock-low"
                          : "product-stock-good"
                      }`}
                    >
                      {isLowStock(product) ? "Low Stock" : "In Stock"}
                    </span>
                  </td>

                  <td>
                    <div className="product-actions">
                      <button
                        type="button"
                        onClick={() => openDetails(product)}
                        title="View details"
                      >
                        <Eye size={16} />
                      </button>

                      <button
                        type="button"
                        onClick={() => openEditForm(product)}
                        title="Edit product"
                      >
                        <Pencil size={16} />
                      </button>

                      <button
                        type="button"
                        onClick={() => openStockForm(product, "IN")}
                        title="Stock in"
                        className="stock-in-action"
                      >
                        <ArrowDownToLine size={16} />
                      </button>

                      <button
                        type="button"
                        onClick={() => openStockForm(product, "OUT")}
                        title="Stock out"
                        className="stock-out-action"
                      >
                        <ArrowUpFromLine size={16} />
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDelete(product)}
                        title="Delete product"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Add / Edit Product Modal */}
      {showForm && (
        <div
          className="product-modal-overlay"
          onClick={(event) => {
            if (event.target === event.currentTarget) closeForm();
          }}
        >
          <div className="product-modal">
            <div className="product-modal-header">
              <div>
                <h2>{editing ? "Edit Product" : "Add New Product"}</h2>
                <p>Enter product and inventory information.</p>
              </div>

              <button
                type="button"
                className="product-modal-close"
                onClick={closeForm}
              >
                <X size={20} />
              </button>
            </div>

            {error && (
              <div className="product-alert product-alert-error">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit}>
              <div className="product-form-grid">
                <div className="product-form-field">
                  <label>Product Name <span>*</span></label>
                  <input
                    type="text"
                    value={form.name}
                    onChange={(event) =>
                      handleChange("name", event.target.value)
                    }
                    placeholder="Enter product name"
                    required
                  />
                </div>

                <div className="product-form-field">
                  <label>SKU / Product Code <span>*</span></label>
                  <input
                    type="text"
                    value={form.sku}
                    onChange={(event) =>
                      handleChange("sku", event.target.value)
                    }
                    placeholder="Example: CEM001"
                    required
                  />
                </div>

                <div className="product-form-field">
                  <label>Category <span>*</span></label>
                  <input
                    type="text"
                    value={form.category}
                    onChange={(event) =>
                      handleChange("category", event.target.value)
                    }
                    placeholder="Enter category"
                    required
                  />
                </div>

                <div className="product-form-field">
                  <label>Unit Price (₹) <span>*</span></label>
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={form.unitPrice}
                    onChange={(event) =>
                      handleChange("unitPrice", event.target.value)
                    }
                    placeholder="Enter unit price"
                    required
                  />
                </div>

                <div className="product-form-field">
                  <label>Minimum Stock Alert <span>*</span></label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={form.minStockAlert}
                    onChange={(event) =>
                      handleChange("minStockAlert", event.target.value)
                    }
                    placeholder="Example: 5"
                    required
                  />
                </div>

                <div className="product-form-field">
                  <label>Storage Location <span>*</span></label>
                  <input
                    type="text"
                    value={form.location}
                    onChange={(event) =>
                      handleChange("location", event.target.value)
                    }
                    placeholder="Example: Warehouse A"
                    required
                  />
                </div>
              </div>

              {!editing && (
                <p className="product-form-note">
                  New products start with zero stock. Use Stock IN to add
                  the opening quantity after creating the product.
                </p>
              )}

              <div className="product-form-actions">
                <button
                  type="button"
                  className="product-cancel-btn"
                  onClick={closeForm}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="product-save-btn"
                  disabled={saving}
                >
                  {saving
                    ? "Saving..."
                    : editing
                      ? "Update Product"
                      : "Save Product"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Stock IN / OUT Modal */}
      {showStockForm && selectedProduct && (
        <div
          className="product-modal-overlay"
          onClick={(event) => {
            if (event.target === event.currentTarget) closeStockForm();
          }}
        >
          <div className="product-modal product-stock-modal">
            <div className="product-modal-header">
              <div>
                <h2>
                  {stockForm.type === "IN" ? "Stock IN" : "Stock OUT"}
                </h2>
                <p>
                  {selectedProduct.name} ({selectedProduct.sku})
                </p>
              </div>

              <button
                type="button"
                className="product-modal-close"
                onClick={closeStockForm}
              >
                <X size={20} />
              </button>
            </div>

            <div className="product-current-stock">
              <span>Available Stock</span>
              <strong>{selectedProduct.currentStock}</strong>
            </div>

            {error && (
              <div className="product-alert product-alert-error">
                {error}
              </div>
            )}

            <form onSubmit={handleStockSubmit}>
              <div className="product-form-grid">
                <div className="product-form-field">
                  <label>Movement Type</label>
                  <select
                    value={stockForm.type}
                    onChange={(event) =>
                      setStockForm((previous) => ({
                        ...previous,
                        type: event.target.value as "IN" | "OUT",
                      }))
                    }
                  >
                    <option value="IN">Stock IN</option>
                    <option value="OUT">Stock OUT</option>
                  </select>
                </div>

                <div className="product-form-field">
                  <label>Quantity <span>*</span></label>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={stockForm.quantity}
                    onChange={(event) =>
                      setStockForm((previous) => ({
                        ...previous,
                        quantity: event.target.value,
                      }))
                    }
                    placeholder="Enter quantity"
                    required
                  />
                </div>

                <div className="product-form-field product-form-full">
                  <label>Reason <span>*</span></label>
                  <textarea
                    rows={3}
                    value={stockForm.reason}
                    onChange={(event) =>
                      setStockForm((previous) => ({
                        ...previous,
                        reason: event.target.value,
                      }))
                    }
                    placeholder="Example: New purchase, sales dispatch, damaged goods..."
                    required
                  />
                </div>
              </div>

              <div className="product-form-actions">
                <button
                  type="button"
                  className="product-cancel-btn"
                  onClick={closeStockForm}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="product-save-btn"
                  disabled={saving}
                >
                  {saving ? "Processing..." : "Save Stock Movement"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Product Details Modal */}
      {showDetails && selectedProduct && (
        <div
          className="product-modal-overlay"
          onClick={(event) => {
            if (event.target === event.currentTarget) closeDetails();
          }}
        >
          <div className="product-details-modal">
            <div className="product-modal-header">
              <div>
                <h2>Product Details</h2>
                <p>Product information and stock movement history.</p>
              </div>

              <button
                type="button"
                className="product-modal-close"
                onClick={closeDetails}
              >
                <X size={20} />
              </button>
            </div>

            <div className="product-details-content">
              <div className="product-details-heading">
                <div className="product-details-icon">
                  <Package size={25} />
                </div>

                <div>
                  <h3>{selectedProduct.name}</h3>
                  <p>{selectedProduct.sku}</p>
                </div>
              </div>

              <div className="product-details-grid">
                <div className="product-detail-item">
                  <span>Category</span>
                  <strong>{selectedProduct.category}</strong>
                </div>

                <div className="product-detail-item">
                  <span>Unit Price</span>
                  <strong>{formatPrice(selectedProduct.unitPrice)}</strong>
                </div>

                <div className="product-detail-item">
                  <span>Current Stock</span>
                  <strong>{selectedProduct.currentStock}</strong>
                </div>

                <div className="product-detail-item">
                  <span>Minimum Stock Alert</span>
                  <strong>{selectedProduct.minStockAlert}</strong>
                </div>

                <div className="product-detail-item product-detail-full">
                  <span>Storage Location</span>
                  <strong>{selectedProduct.location}</strong>
                </div>
              </div>

              <div className="product-history-section">
                <h3>
                  <History size={18} />
                  Stock Movement History
                </h3>

                {!selectedProduct.stockMovements ||
                selectedProduct.stockMovements.length === 0 ? (
                  <p className="product-no-history">
                    No stock movements recorded yet.
                  </p>
                ) : (
                  <div className="product-history-table-container">
                    <table className="product-history-table">
                      <thead>
                        <tr>
                          <th>Type</th>
                          <th>Quantity</th>
                          <th>Reason</th>
                          <th>Recorded By</th>
                          <th>Date</th>
                        </tr>
                      </thead>

                      <tbody>
                        {selectedProduct.stockMovements.map((movement) => (
                          <tr key={movement.id}>
                            <td>
                              <span
                                className={`product-movement-badge ${
                                  movement.type === "IN"
                                    ? "movement-in"
                                    : "movement-out"
                                }`}
                              >
                                {movement.type}
                              </span>
                            </td>
                            <td>{movement.quantity}</td>
                            <td>{movement.reason}</td>
                            <td>{movement.createdBy?.name || "User"}</td>
                            <td>{formatDate(movement.createdAt)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>

            <div className="product-form-actions">
              <button
                type="button"
                className="product-cancel-btn"
                onClick={closeDetails}
              >
                Close
              </button>

              <button
                type="button"
                className="product-save-btn"
                onClick={() => openEditForm(selectedProduct)}
              >
                <Pencil size={16} />
                Edit Product
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
