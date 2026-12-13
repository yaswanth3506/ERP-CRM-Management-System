
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  Plus,
  Search,
  RefreshCw,
  Eye,
  Pencil,
  Trash2,
  X,
  Package,
  FileText,
  CheckCircle,
  Clock,
  AlertTriangle,
  Printer,
  Minus,
  Truck,
} from "lucide-react";
import "./SalesChallans.css";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000";

type Customer = {
  id: number;
  name?: string;
  businessName?: string;
  mobile?: string;
  email?: string;
};

type Product = {
  id: number;
  name: string;
  sku: string;
  unitPrice: number | string;
  currentStock: number;
  category?: string;
};

type ChallanItem = {
  id?: number;
  productId: number;
  productName: string;
  productSku: string;
  unitPrice: number | string;
  quantity: number;
};

type Challan = {
  id: number;
  challanNumber: string;
  customerId: number;
  customer?: Customer;
  status: "DRAFT" | "CONFIRMED" | "CANCELLED";
  totalQuantity: number;
  createdAt: string;
  createdBy?: { id: number; name?: string; email?: string };
  items: ChallanItem[];
  invoice?: { id: number; invoiceNumber: string } | null;
};

type FormItem = {
  productId: string;
  quantity: number;
};

const getToken = () => localStorage.getItem("token");

const getHeaders = (): HeadersInit => ({
  "Content-Type": "application/json",
  ...(getToken() ? { Authorization: `Bearer ${getToken()}` } : {}),
});

async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API}${path}`, {
    ...options,
    headers: {
      ...getHeaders(),
      ...(options.headers || {}),
    },
  });

  const result = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(result.message || result.error || "Something went wrong.");
  }

  return result as T;
}

function unwrapList<T>(result: unknown, keys: string[] = []): T[] {
  if (Array.isArray(result)) return result as T[];

  if (result && typeof result === "object") {
    const data = result as Record<string, unknown>;

    for (const key of keys) {
      if (Array.isArray(data[key])) return data[key] as T[];
    }

    if (data.data && Array.isArray(data.data)) {
      return data.data as T[];
    }
  }

  return [];
}

const money = (value: number | string | undefined) =>
  `₹${Number(value || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const dateText = (value: string) =>
  value
    ? new Date(value).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    : "—";

const customerName = (customer?: Customer) =>
  customer?.businessName || customer?.name || "Unknown customer";

export default function SalesChallans() {
  const [challans, setChallans] = useState<Challan[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [products, setProducts] = useState<Product[]>([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const [showForm, setShowForm] = useState(false);
  const [editingChallan, setEditingChallan] = useState<Challan | null>(null);
  const [viewingChallan, setViewingChallan] = useState<Challan | null>(null);

  const [customerId, setCustomerId] = useState("");
  const [formItems, setFormItems] = useState<FormItem[]>([
    { productId: "", quantity: 1 },
  ]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [challanResult, customerResult, productResult] = await Promise.all([
        apiRequest<unknown>("/challans"),
        apiRequest<unknown>("/customers"),
        apiRequest<unknown>("/products"),
      ]);

      setChallans(unwrapList<Challan>(challanResult, ["challans"]));
      setCustomers(unwrapList<Customer>(customerResult, ["customers"]));
      setProducts(unwrapList<Product>(productResult, ["products"]));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load challans.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredChallans = useMemo(() => {
    const term = search.toLowerCase().trim();

    return challans.filter((challan) => {
      const matchesSearch =
        !term ||
        challan.challanNumber?.toLowerCase().includes(term) ||
        customerName(challan.customer).toLowerCase().includes(term);

      const matchesStatus =
        statusFilter === "ALL" || challan.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [challans, search, statusFilter]);

  const stats = useMemo(
    () => ({
      total: challans.length,
      draft: challans.filter((c) => c.status === "DRAFT").length,
      confirmed: challans.filter((c) => c.status === "CONFIRMED").length,
      cancelled: challans.filter((c) => c.status === "CANCELLED").length,
    }),
    [challans]
  );

  const resetForm = () => {
    setCustomerId("");
    setFormItems([{ productId: "", quantity: 1 }]);
    setEditingChallan(null);
    setShowForm(false);
  };

  const openCreateForm = () => {
    setEditingChallan(null);
    setCustomerId("");
    setFormItems([{ productId: "", quantity: 1 }]);
    setError("");
    setSuccess("");
    setShowForm(true);
  };

  const openEditForm = (challan: Challan) => {
    if (challan.status !== "DRAFT") return;

    setEditingChallan(challan);
    setCustomerId(String(challan.customerId));
    setFormItems(
      challan.items.map((item) => ({
        productId: String(item.productId),
        quantity: item.quantity,
      }))
    );
    setError("");
    setSuccess("");
    setViewingChallan(null);
    setShowForm(true);
  };

  const addItem = () => {
    setFormItems((current) => [
      ...current,
      { productId: "", quantity: 1 },
    ]);
  };

  const removeItem = (index: number) => {
    setFormItems((current) =>
      current.length === 1
        ? current
        : current.filter((_, i) => i !== index)
    );
  };

  const updateItem = (
    index: number,
    field: keyof FormItem,
    value: string | number
  ) => {
    setFormItems((current) =>
      current.map((item, i) =>
        i === index ? { ...item, [field]: value } : item
      )
    );
  };

  const getProduct = (id: string) =>
    products.find((product) => product.id === Number(id));

  const formTotalQuantity = formItems.reduce(
    (sum, item) => sum + Math.max(0, Number(item.quantity) || 0),
    0
  );

  const formTotalAmount = formItems.reduce((sum, item) => {
    const product = getProduct(item.productId);
    return (
      sum +
      Number(product?.unitPrice || 0) *
        Math.max(0, Number(item.quantity) || 0)
    );
  }, 0);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (!customerId) {
      setError("Please select a customer.");
      return;
    }

    if (formItems.some((item) => !item.productId || Number(item.quantity) < 1)) {
      setError("Select a product and enter a valid quantity for every item.");
      return;
    }

    const productIds = formItems.map((item) => Number(item.productId));
    if (new Set(productIds).size !== productIds.length) {
      setError("A product is selected more than once. Combine its quantities.");
      return;
    }

    for (const item of formItems) {
      const product = getProduct(item.productId);
      if (!product) {
        setError("One of the selected products is no longer available.");
        return;
      }

      if (Number(item.quantity) > product.currentStock) {
        setError(
          `Insufficient stock for ${product.name}. Available: ${product.currentStock}.`
        );
        return;
      }
    }

    setSaving(true);

    try {
      const payload = {
        customerId: Number(customerId),
        items: formItems.map((item) => ({
          productId: Number(item.productId),
          quantity: Number(item.quantity),
        })),
      };

      if (editingChallan) {
        await apiRequest(`/challans/${editingChallan.id}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
        setSuccess("Draft challan updated successfully.");
      } else {
        await apiRequest("/challans", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        setSuccess("Challan created successfully.");
      }

      resetForm();
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save challan.");
    } finally {
      setSaving(false);
    }
  };

  const confirmChallan = async (challan: Challan) => {
    const confirmed = window.confirm(
      `Confirm ${challan.challanNumber}? Stock will be deducted for its products.`
    );

    if (!confirmed) return;

    setError("");
    setSuccess("");

    try {
      await apiRequest(`/challans/${challan.id}/confirm`, {
        method: "PATCH",
      });
      setSuccess(`${challan.challanNumber} confirmed successfully.`);
      setViewingChallan(null);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to confirm challan.");
    }
  };

  const cancelChallan = async (challan: Challan) => {
    const confirmed = window.confirm(
      `Cancel ${challan.challanNumber}? If it was confirmed, its stock will be restored.`
    );

    if (!confirmed) return;

    setError("");
    setSuccess("");

    try {
      await apiRequest(`/challans/${challan.id}/cancel`, {
        method: "PATCH",
      });
      setSuccess(`${challan.challanNumber} cancelled successfully.`);
      setViewingChallan(null);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to cancel challan.");
    }
  };

  const printChallan = (challan: Challan) => {
    const customer = customerName(challan.customer);
    const rows = challan.items
      .map(
        (item, index) => `
          <tr>
            <td>${index + 1}</td>
            <td>${item.productName}</td>
            <td>${item.productSku}</td>
            <td>${item.quantity}</td>
            <td>${money(item.unitPrice)}</td>
            <td>${money(Number(item.unitPrice) * item.quantity)}</td>
          </tr>
        `
      )
      .join("");

    const printWindow = window.open("", "_blank", "width=900,height=700");
    if (!printWindow) {
      setError("Please allow pop-ups to print the challan.");
      return;
    }

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>${challan.challanNumber}</title>
        <style>
          body { font-family: Arial, sans-serif; padding: 35px; color: #222; }
          h1 { margin-bottom: 4px; }
          .muted { color: #666; }
          .details { margin: 25px 0; line-height: 1.8; }
          table { width: 100%; border-collapse: collapse; margin-top: 20px; }
          th, td { border: 1px solid #ccc; padding: 10px; text-align: left; }
          th { background: #f3f4f6; }
          .total { text-align: right; margin-top: 20px; font-weight: bold; }
          .footer { margin-top: 70px; display: flex; justify-content: space-between; }
          @media print { button { display: none; } }
        </style>
      </head>
      <body>
        <h1>SALES DELIVERY CHALLAN</h1>
        <div class="muted">Goods dispatch document</div>
        <div class="details">
          <strong>Challan Number:</strong> ${challan.challanNumber}<br/>
          <strong>Date:</strong> ${dateText(challan.createdAt)}<br/>
          <strong>Customer:</strong> ${customer}<br/>
          <strong>Status:</strong> ${challan.status}
        </div>
        <table>
          <thead>
            <tr>
              <th>#</th><th>Product</th><th>SKU</th><th>Quantity</th>
              <th>Unit Price</th><th>Amount</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
        <div class="total">Total Quantity: ${challan.totalQuantity}</div>
        <div class="footer">
          <div>Customer Signature</div>
          <div>Authorized Signature</div>
        </div>
        <script>window.onload = () => window.print();</script>
      </body>
      </html>
    `);

    printWindow.document.close();
  };

  const statusClass = (status: string) => {
    switch (status) {
      case "CONFIRMED":
        return "confirmed";
      case "CANCELLED":
        return "cancelled";
      default:
        return "draft";
    }
  };

  return (
    <div className="challans-page">
      <div className="challans-heading">
        <div>
          <h1>Sales Challans</h1>
          <p>Create and manage goods dispatch challans.</p>
        </div>

        <button className="challan-primary-btn" onClick={openCreateForm}>
          <Plus size={18} />
          Create Challan
        </button>
      </div>

      {error && (
        <div className="challan-alert error">
          <AlertTriangle size={18} />
          <span>{error}</span>
          <button onClick={() => setError("")} aria-label="Close error">
            <X size={17} />
          </button>
        </div>
      )}

      {success && (
        <div className="challan-alert success">
          <CheckCircle size={18} />
          <span>{success}</span>
          <button onClick={() => setSuccess("")} aria-label="Close message">
            <X size={17} />
          </button>
        </div>
      )}

      <div className="challan-stats">
        <div className="challan-stat-card">
          <div className="challan-stat-icon blue">
            <FileText size={21} />
          </div>
          <div>
            <span>Total Challans</span>
            <strong>{stats.total}</strong>
          </div>
        </div>

        <div className="challan-stat-card">
          <div className="challan-stat-icon orange">
            <Clock size={21} />
          </div>
          <div>
            <span>Draft</span>
            <strong>{stats.draft}</strong>
          </div>
        </div>

        <div className="challan-stat-card">
          <div className="challan-stat-icon green">
            <CheckCircle size={21} />
          </div>
          <div>
            <span>Confirmed</span>
            <strong>{stats.confirmed}</strong>
          </div>
        </div>

        <div className="challan-stat-card">
          <div className="challan-stat-icon red">
            <Truck size={21} />
          </div>
          <div>
            <span>Cancelled</span>
            <strong>{stats.cancelled}</strong>
          </div>
        </div>
      </div>

      <div className="challan-content-card">
        <div className="challan-toolbar">
          <div className="challan-search">
            <Search size={18} />
            <input
              type="text"
              placeholder="Search challan or customer..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="challan-toolbar-actions">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter by status"
            >
              <option value="ALL">All Statuses</option>
              <option value="DRAFT">Draft</option>
              <option value="CONFIRMED">Confirmed</option>
              <option value="CANCELLED">Cancelled</option>
            </select>

            <button
              className="challan-icon-btn"
              onClick={loadData}
              title="Refresh"
            >
              <RefreshCw size={17} />
            </button>
          </div>
        </div>

        {loading ? (
          <div className="challan-empty">
            <RefreshCw className="challan-spin" size={25} />
            <p>Loading challans...</p>
          </div>
        ) : filteredChallans.length === 0 ? (
          <div className="challan-empty">
            <Package size={38} />
            <h3>No challans found</h3>
            <p>Create a sales challan to record goods dispatched to a customer.</p>
            <button className="challan-primary-btn" onClick={openCreateForm}>
              <Plus size={17} /> Create Challan
            </button>
          </div>
        ) : (
          <div className="challan-table-wrapper">
            <table className="challan-table">
              <thead>
                <tr>
                  <th>Challan Number</th>
                  <th>Customer</th>
                  <th>Date</th>
                  <th>Items</th>
                  <th>Total Quantity</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredChallans.map((challan) => (
                  <tr key={challan.id}>
                    <td>
                      <strong className="challan-number">
                        {challan.challanNumber}
                      </strong>
                    </td>
                    <td>{customerName(challan.customer)}</td>
                    <td>{dateText(challan.createdAt)}</td>
                    <td>{challan.items?.length || 0}</td>
                    <td>{challan.totalQuantity}</td>
                    <td>
                      <span className={`challan-status ${statusClass(challan.status)}`}>
                        {challan.status.replace("_", " ")}
                      </span>
                    </td>
                    <td>
                      <div className="challan-row-actions">
                        <button
                          className="challan-action-btn view"
                          title="View details"
                          onClick={() => setViewingChallan(challan)}
                        >
                          <Eye size={16} />
                        </button>

                        {challan.status === "DRAFT" && (
                          <button
                            className="challan-action-btn edit"
                            title="Edit draft"
                            onClick={() => openEditForm(challan)}
                          >
                            <Pencil size={16} />
                          </button>
                        )}

                        {challan.status !== "CANCELLED" && (
                          <button
                            className="challan-action-btn print"
                            title="Print"
                            onClick={() => printChallan(challan)}
                          >
                            <Printer size={16} />
                          </button>
                        )}

                        {challan.status !== "CANCELLED" && !challan.invoice && (
                          <button
                            className="challan-action-btn delete"
                            title="Cancel challan"
                            onClick={() => cancelChallan(challan)}
                          >
                            <Trash2 size={16} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showForm && (
        <div className="challan-modal-overlay">
          <div className="challan-modal challan-form-modal">
            <div className="challan-modal-header">
              <div>
                <h2>{editingChallan ? "Edit Draft Challan" : "Create Sales Challan"}</h2>
                <p>
                  {editingChallan
                    ? `Update ${editingChallan.challanNumber}`
                    : "Enter customer and product dispatch details."}
                </p>
              </div>
              <button className="challan-close-btn" onClick={resetForm}>
                <X size={21} />
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="challan-form-body">
                <label className="challan-field">
                  <span>Customer <b>*</b></span>
                  <select
                    value={customerId}
                    onChange={(e) => setCustomerId(e.target.value)}
                    required
                  >
                    <option value="">Select customer</option>
                    {customers.map((customer) => (
                      <option key={customer.id} value={customer.id}>
                        {customerName(customer)}
                        {customer.mobile ? ` — ${customer.mobile}` : ""}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="challan-items-heading">
                  <div>
                    <h3>Products</h3>
                    <p>Add the products and quantities being dispatched.</p>
                  </div>
                  <button
                    type="button"
                    className="challan-secondary-btn"
                    onClick={addItem}
                  >
                    <Plus size={16} /> Add Product
                  </button>
                </div>

                <div className="challan-item-list">
                  {formItems.map((item, index) => {
                    const selectedProduct = getProduct(item.productId);

                    return (
                      <div className="challan-item-row" key={index}>
                        <div className="challan-field product-select-field">
                          <label>Product</label>
                          <select
                            value={item.productId}
                            onChange={(e) =>
                              updateItem(index, "productId", e.target.value)
                            }
                            required
                          >
                            <option value="">Select product</option>
                            {products.map((product) => (
                              <option
                                key={product.id}
                                value={product.id}
                                disabled={
                                  formItems.some(
                                    (other, otherIndex) =>
                                      otherIndex !== index &&
                                      Number(other.productId) === product.id
                                  )
                                }
                              >
                                {product.name} ({product.sku}) — Stock:{" "}
                                {product.currentStock}
                              </option>
                            ))}
                          </select>
                          {selectedProduct && (
                            <small>
                              Unit price: {money(selectedProduct.unitPrice)} ·
                              Available stock: {selectedProduct.currentStock}
                            </small>
                          )}
                        </div>

                        <div className="challan-field quantity-field">
                          <label>Quantity</label>
                          <input
                            type="number"
                            min="1"
                            max={selectedProduct?.currentStock}
                            value={item.quantity}
                            onChange={(e) =>
                              updateItem(
                                index,
                                "quantity",
                                Number(e.target.value)
                              )
                            }
                            required
                          />
                        </div>

                        <div className="challan-line-total">
                          <label>Amount</label>
                          <strong>
                            {money(
                              Number(selectedProduct?.unitPrice || 0) *
                                Number(item.quantity || 0)
                            )}
                          </strong>
                        </div>

                        <button
                          type="button"
                          className="challan-remove-item"
                          onClick={() => removeItem(index)}
                          disabled={formItems.length === 1}
                          title="Remove product"
                        >
                          <Minus size={17} />
                        </button>
                      </div>
                    );
                  })}
                </div>

                <div className="challan-total-panel">
                  <div>
                    <span>Total Quantity</span>
                    <strong>{formTotalQuantity}</strong>
                  </div>
                  <div>
                    <span>Estimated Total</span>
                    <strong>{money(formTotalAmount)}</strong>
                  </div>
                </div>

                <p className="challan-note">
                  <AlertTriangle size={15} />
                  Stock is deducted only after the challan is confirmed.
                </p>
              </div>

              <div className="challan-modal-footer">
                <button
                  type="button"
                  className="challan-secondary-btn"
                  onClick={resetForm}
                  disabled={saving}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="challan-primary-btn"
                  disabled={saving}
                >
                  {saving ? "Saving..." : editingChallan ? "Update Draft" : "Create Draft"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {viewingChallan && (
        <div className="challan-modal-overlay">
          <div className="challan-modal challan-details-modal">
            <div className="challan-modal-header">
              <div>
                <h2>{viewingChallan.challanNumber}</h2>
                <p>Sales challan details</p>
              </div>
              <button
                className="challan-close-btn"
                onClick={() => setViewingChallan(null)}
              >
                <X size={21} />
              </button>
            </div>

            <div className="challan-details-body">
              <div className="challan-detail-grid">
                <div>
                  <span>Customer</span>
                  <strong>{customerName(viewingChallan.customer)}</strong>
                </div>
                <div>
                  <span>Challan Date</span>
                  <strong>{dateText(viewingChallan.createdAt)}</strong>
                </div>
                <div>
                  <span>Status</span>
                  <strong>
                    <span className={`challan-status ${statusClass(viewingChallan.status)}`}>
                      {viewingChallan.status}
                    </span>
                  </strong>
                </div>
                <div>
                  <span>Total Quantity</span>
                  <strong>{viewingChallan.totalQuantity}</strong>
                </div>
                {viewingChallan.invoice && (
                  <div>
                    <span>Linked Invoice</span>
                    <strong>{viewingChallan.invoice.invoiceNumber}</strong>
                  </div>
                )}
              </div>

              <h3 className="challan-detail-section-title">Product Details</h3>
              <div className="challan-table-wrapper">
                <table className="challan-table detail-table">
                  <thead>
                    <tr>
                      <th>Product</th>
                      <th>SKU</th>
                      <th>Qty</th>
                      <th>Unit Price</th>
                      <th>Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {viewingChallan.items.map((item, index) => (
                      <tr key={item.id ?? index}>
                        <td>{item.productName}</td>
                        <td>{item.productSku}</td>
                        <td>{item.quantity}</td>
                        <td>{money(item.unitPrice)}</td>
                        <td>{money(Number(item.unitPrice) * item.quantity)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="challan-details-total">
                <span>Estimated Total</span>
                <strong>
                  {money(
                    viewingChallan.items.reduce(
                      (sum, item) =>
                        sum + Number(item.unitPrice) * item.quantity,
                      0
                    )
                  )}
                </strong>
              </div>
            </div>

            <div className="challan-modal-footer details-footer">
              <button
                className="challan-secondary-btn"
                onClick={() => printChallan(viewingChallan)}
              >
                <Printer size={16} /> Print
              </button>

              {viewingChallan.status === "DRAFT" && (
                <>
                  <button
                    className="challan-secondary-btn"
                    onClick={() => openEditForm(viewingChallan)}
                  >
                    <Pencil size={16} /> Edit
                  </button>
                  <button
                    className="challan-primary-btn"
                    onClick={() => confirmChallan(viewingChallan)}
                  >
                    <CheckCircle size={16} /> Confirm Challan
                  </button>
                </>
              )}

              {viewingChallan.status === "CONFIRMED" && !viewingChallan.invoice && (
                <button
                  className="challan-danger-btn"
                  onClick={() => cancelChallan(viewingChallan)}
                >
                  <Trash2 size={16} /> Cancel Challan
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
    