
import { useEffect, useState, type FormEvent } from "react";
import {
  Search,
  Plus,
  Users,
  Phone,
  Mail,
  MapPin,
  Pencil,
  Trash2,
  Eye,
  X,
  RefreshCw,
  Calendar,
  MessageSquare,
  Building2,
} from "lucide-react";
import "./Customers.css";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000";

type Customer = {
  id: number;
  name: string;
  mobile: string;
  email: string;
  businessName: string;
  gstNumber?: string | null;
  customerType: "RETAIL" | "WHOLESALE" | "DISTRIBUTOR";
  address: string;
  status: "LEAD" | "ACTIVE" | "INACTIVE";
  followUpDate?: string | null;
  notes?: string | null;
  createdAt?: string;
};

type CustomerForm = {
  name: string;
  mobile: string;
  email: string;
  businessName: string;
  gstNumber: string;
  customerType: "RETAIL" | "WHOLESALE" | "DISTRIBUTOR";
  address: string;
  status: "LEAD" | "ACTIVE" | "INACTIVE";
  followUpDate: string;
  notes: string;
};

const emptyForm: CustomerForm = {
  name: "",
  mobile: "",
  email: "",
  businessName: "",
  gstNumber: "",
  customerType: "WHOLESALE",
  address: "",
  status: "LEAD",
  followUpDate: "",
  notes: "",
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

function getCustomerList(data: any): Customer[] {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data.customers)) return data.customers;
  if (Array.isArray(data.data)) return data.data;
  if (Array.isArray(data.results)) return data.results;
  return [];
}

function formatDate(date?: string | null) {
  if (!date) return "Not scheduled";

  const parsed = new Date(date);

  if (Number.isNaN(parsed.getTime())) return date;

  return parsed.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function toDateInput(date?: string | null) {
  if (!date) return "";

  const parsed = new Date(date);

  if (Number.isNaN(parsed.getTime())) return "";

  const year = parsed.getFullYear();
  const month = String(parsed.getMonth() + 1).padStart(2, "0");
  const day = String(parsed.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function statusClass(status: string) {
  switch (status) {
    case "ACTIVE":
      return "customer-status-active";
    case "INACTIVE":
      return "customer-status-inactive";
    default:
      return "customer-status-lead";
  }
}

export default function Customers() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [editing, setEditing] = useState<Customer | null>(null);
  const [selectedCustomer, setSelectedCustomer] =
    useState<Customer | null>(null);
  const [form, setForm] = useState<CustomerForm>(emptyForm);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Fetch customers
  const fetchCustomers = async () => {
    try {
      setLoading(true);
      setError("");

      const data = await apiRequest("/customers");
      setCustomers(getCustomerList(data));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load customers"
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCustomers();
  }, []);

  // Search customers
  const filteredCustomers = customers.filter((customer) => {
    const searchText = search.toLowerCase();

    return (
      customer.name?.toLowerCase().includes(searchText) ||
      customer.businessName?.toLowerCase().includes(searchText) ||
      customer.mobile?.toLowerCase().includes(searchText) ||
      customer.email?.toLowerCase().includes(searchText) ||
      customer.customerType?.toLowerCase().includes(searchText) ||
      customer.status?.toLowerCase().includes(searchText)
    );
  });

  // Form field handler
  const handleChange = (field: keyof CustomerForm, value: string) => {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  };

  // Open add customer modal
  const openAddForm = () => {
    setEditing(null);
    setForm({ ...emptyForm });
    setError("");
    setSuccess("");
    setShowForm(true);
  };

  // Open edit customer modal
  const openEditForm = (customer: Customer) => {
    setEditing(customer);

    setForm({
      name: customer.name || "",
      mobile: customer.mobile || "",
      email: customer.email || "",
      businessName: customer.businessName || "",
      gstNumber: customer.gstNumber || "",
      customerType: customer.customerType || "WHOLESALE",
      address: customer.address || "",
      status: customer.status || "LEAD",
      followUpDate: toDateInput(customer.followUpDate),
      notes: customer.notes || "",
    });

    setError("");
    setSuccess("");
    setShowDetails(false);
    setShowForm(true);
  };

  // Close form
  const closeForm = () => {
    setShowForm(false);
    setEditing(null);
    setForm({ ...emptyForm });
    setError("");
  };

  // Save customer
  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    setError("");
    setSuccess("");

    // Basic frontend validation
    if (
      !form.name.trim() ||
      !form.mobile.trim() ||
      !form.email.trim() ||
      !form.businessName.trim() ||
      !form.address.trim()
    ) {
      setError("Please fill in all required fields.");
      return;
    }

    // Do not send empty optional fields as null.
    const payload = {
      name: form.name.trim(),
      mobile: form.mobile.trim(),
      email: form.email.trim(),
      businessName: form.businessName.trim(),
      customerType: form.customerType,
      address: form.address.trim(),
      status: form.status,

      ...(form.gstNumber.trim()
        ? { gstNumber: form.gstNumber.trim() }
        : {}),

      ...(form.followUpDate
        ? {
            followUpDate: new Date(
              `${form.followUpDate}T00:00:00`
            ).toISOString(),
          }
        : {}),

      ...(form.notes.trim()
        ? { notes: form.notes.trim() }
        : {}),
    };

    try {
      setSaving(true);

      if (editing) {
        await apiRequest(`/customers/${editing.id}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });

        setSuccess("Customer updated successfully!");
      } else {
        await apiRequest("/customers", {
          method: "POST",
          body: JSON.stringify(payload),
        });

        setSuccess("Customer added successfully!");
      }

      setShowForm(false);
      setEditing(null);
      setForm({ ...emptyForm });

      await fetchCustomers();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to save customer"
      );
    } finally {
      setSaving(false);
    }
  };

  // Delete customer
  const handleDelete = async (customer: Customer) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${customer.businessName}"?`
    );

    if (!confirmed) return;

    try {
      setError("");

      await apiRequest(`/customers/${customer.id}`, {
        method: "DELETE",
      });

      setCustomers((previous) =>
        previous.filter((item) => item.id !== customer.id)
      );

      setSuccess("Customer deleted successfully!");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to delete customer"
      );
    }
  };

  // View customer details
  const openDetails = (customer: Customer) => {
    setSelectedCustomer(customer);
    setShowDetails(true);
  };

  const closeDetails = () => {
    setSelectedCustomer(null);
    setShowDetails(false);
  };

  return (
    <div className="customers-page">
      {/* Header */}
      <div className="customers-header">
        <div>
          <h1>Customers & CRM</h1>
          <p>Manage your customers, contacts and follow-ups.</p>
        </div>

        <button
          type="button"
          className="add-customer-btn"
          onClick={openAddForm}
        >
          <Plus size={18} />
          Add Customer
        </button>
      </div>

      {/* Alerts */}
      {error && !showForm && (
        <div className="customer-alert customer-alert-error">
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
        <div className="customer-alert customer-alert-success">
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

      {/* Summary Cards */}
      <div className="customer-stats">
        <div className="customer-stat-card">
          <div className="customer-stat-icon">
            <Users size={22} />
          </div>
          <div>
            <span>Total Customers</span>
            <h2>{customers.length}</h2>
          </div>
        </div>

        <div className="customer-stat-card">
          <div className="customer-stat-icon">
            <Building2 size={22} />
          </div>
          <div>
            <span>Active Customers</span>
            <h2>
              {
                customers.filter(
                  (customer) => customer.status === "ACTIVE"
                ).length
              }
            </h2>
          </div>
        </div>

        <div className="customer-stat-card">
          <div className="customer-stat-icon">
            <Calendar size={22} />
          </div>
          <div>
            <span>Leads</span>
            <h2>
              {
                customers.filter(
                  (customer) => customer.status === "LEAD"
                ).length
              }
            </h2>
          </div>
        </div>
      </div>

      {/* Search and refresh */}
      <div className="customers-toolbar">
        <div className="customer-search">
          <Search size={18} />
          <input
            type="text"
            placeholder="Search customers, business, phone or email..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>

        <button
          type="button"
          className="refresh-customers-btn"
          onClick={fetchCustomers}
          disabled={loading}
          title="Refresh customers"
        >
          <RefreshCw size={18} />
          {loading ? "Loading..." : "Refresh"}
        </button>
      </div>

      {/* Customers Table */}
      <div className="customers-table-container">
        <table className="customers-table">
          <thead>
            <tr>
              <th>Business / Customer</th>
              <th>Contact</th>
              <th>Customer Type</th>
              <th>Status</th>
              <th>Follow-up</th>
              <th>Actions</th>
            </tr>
          </thead>

          <tbody>
            {loading ? (
              <tr>
                <td colSpan={6} className="customers-empty">
                  Loading customers...
                </td>
              </tr>
            ) : filteredCustomers.length === 0 ? (
              <tr>
                <td colSpan={6} className="customers-empty">
                  {search
                    ? "No customers found matching your search."
                    : "No customers added yet. Click Add Customer to get started."}
                </td>
              </tr>
            ) : (
              filteredCustomers.map((customer) => (
                <tr key={customer.id}>
                  <td>
                    <div className="customer-business-cell">
                      <strong>{customer.businessName}</strong>
                      <span>{customer.name}</span>
                    </div>
                  </td>

                  <td>
                    <div className="customer-contact-cell">
                      <span>
                        <Phone size={14} />
                        {customer.mobile}
                      </span>
                      <span>
                        <Mail size={14} />
                        {customer.email}
                      </span>
                    </div>
                  </td>

                  <td>
                    <span className="customer-type-badge">
                      {customer.customerType}
                    </span>
                  </td>

                  <td>
                    <span
                      className={`customer-status-badge ${statusClass(
                        customer.status
                      )}`}
                    >
                      {customer.status}
                    </span>
                  </td>

                  <td>{formatDate(customer.followUpDate)}</td>

                  <td>
                    <div className="customer-actions">
                      <button
                        type="button"
                        onClick={() => openDetails(customer)}
                        title="View customer"
                      >
                        <Eye size={17} />
                      </button>

                      <button
                        type="button"
                        onClick={() => openEditForm(customer)}
                        title="Edit customer"
                      >
                        <Pencil size={17} />
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDelete(customer)}
                        title="Delete customer"
                      >
                        <Trash2 size={17} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Add / Edit Customer Modal */}
      {showForm && (
        <div
          className="customer-modal-overlay"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              closeForm();
            }
          }}
        >
          <div className="customer-modal">
            <div className="customer-modal-header">
              <div>
                <h2>{editing ? "Edit Customer" : "Add New Customer"}</h2>
                <p>
                  Enter customer business and contact information.
                </p>
              </div>

              <button
                type="button"
                className="customer-modal-close"
                onClick={closeForm}
              >
                <X size={20} />
              </button>
            </div>

            {error && (
              <div className="customer-alert customer-alert-error">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit}>
              <div className="customer-form-grid">
                <div className="customer-form-field">
                  <label>
                    Business / Customer Name <span>*</span>
                  </label>
                  <input
                    type="text"
                    value={form.businessName}
                    onChange={(event) =>
                      handleChange("businessName", event.target.value)
                    }
                    placeholder="Enter business name"
                    required
                  />
                </div>

                <div className="customer-form-field">
                  <label>
                    Contact Person / Customer Name <span>*</span>
                  </label>
                  <input
                    type="text"
                    value={form.name}
                    onChange={(event) =>
                      handleChange("name", event.target.value)
                    }
                    placeholder="Enter contact person's name"
                    required
                  />
                </div>

                <div className="customer-form-field">
                  <label>
                    Phone Number <span>*</span>
                  </label>
                  <input
                    type="tel"
                    value={form.mobile}
                    onChange={(event) =>
                      handleChange("mobile", event.target.value)
                    }
                    placeholder="Enter phone number"
                    required
                  />
                </div>

                <div className="customer-form-field">
                  <label>
                    Email Address <span>*</span>
                  </label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(event) =>
                      handleChange("email", event.target.value)
                    }
                    placeholder="Enter email address"
                    required
                  />
                </div>

                <div className="customer-form-field">
                  <label>GST Number</label>
                  <input
                    type="text"
                    value={form.gstNumber}
                    onChange={(event) =>
                      handleChange("gstNumber", event.target.value)
                    }
                    placeholder="Enter GST number (optional)"
                  />
                </div>

                <div className="customer-form-field">
                  <label>
                    Customer Type <span>*</span>
                  </label>
                  <select
                    value={form.customerType}
                    onChange={(event) =>
                      handleChange(
                        "customerType",
                        event.target.value as CustomerForm["customerType"]
                      )
                    }
                    required
                  >
                    <option value="RETAIL">Retail</option>
                    <option value="WHOLESALE">Wholesale</option>
                    <option value="DISTRIBUTOR">Distributor</option>
                  </select>
                </div>

                <div className="customer-form-field">
                  <label>Status</label>
                  <select
                    value={form.status}
                    onChange={(event) =>
                      handleChange(
                        "status",
                        event.target.value as CustomerForm["status"]
                      )
                    }
                  >
                    <option value="LEAD">Lead</option>
                    <option value="ACTIVE">Active</option>
                    <option value="INACTIVE">Inactive</option>
                  </select>
                </div>

                <div className="customer-form-field">
                  <label>Follow-up Date</label>
                  <input
                    type="date"
                    value={form.followUpDate}
                    onChange={(event) =>
                      handleChange("followUpDate", event.target.value)
                    }
                  />
                </div>

                <div className="customer-form-field customer-form-full">
                  <label>
                    Address <span>*</span>
                  </label>
                  <textarea
                    value={form.address}
                    onChange={(event) =>
                      handleChange("address", event.target.value)
                    }
                    placeholder="Enter full address"
                    rows={3}
                    required
                  />
                </div>

                <div className="customer-form-field customer-form-full">
                  <label>Notes / CRM Follow-up Details</label>
                  <textarea
                    value={form.notes}
                    onChange={(event) =>
                      handleChange("notes", event.target.value)
                    }
                    placeholder="Enter notes, customer requirements or follow-up details..."
                    rows={3}
                  />
                </div>
              </div>

              <div className="customer-form-actions">
                <button
                  type="button"
                  className="customer-cancel-btn"
                  onClick={closeForm}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="customer-save-btn"
                  disabled={saving}
                >
                  {saving
                    ? "Saving..."
                    : editing
                      ? "Update Customer"
                      : "Save Customer"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Customer Details Modal */}
      {showDetails && selectedCustomer && (
        <div
          className="customer-modal-overlay"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              closeDetails();
            }
          }}
        >
          <div className="customer-details-modal">
            <div className="customer-modal-header">
              <div>
                <h2>Customer Details</h2>
                <p>Complete customer information and CRM details.</p>
              </div>

              <button
                type="button"
                className="customer-modal-close"
                onClick={closeDetails}
              >
                <X size={20} />
              </button>
            </div>

            <div className="customer-details-content">
              <div className="customer-details-business">
                <div className="customer-details-icon">
                  <Building2 size={24} />
                </div>
                <div>
                  <h3>{selectedCustomer.businessName}</h3>
                  <p>{selectedCustomer.name}</p>
                </div>
              </div>

              <div className="customer-details-grid">
                <div className="customer-detail-item">
                  <span>Phone Number</span>
                  <p>
                    <Phone size={15} />
                    {selectedCustomer.mobile}
                  </p>
                </div>

                <div className="customer-detail-item">
                  <span>Email Address</span>
                  <p>
                    <Mail size={15} />
                    {selectedCustomer.email}
                  </p>
                </div>

                <div className="customer-detail-item">
                  <span>Customer Type</span>
                  <p>{selectedCustomer.customerType}</p>
                </div>

                <div className="customer-detail-item">
                  <span>Status</span>
                  <p>
                    <span
                      className={`customer-status-badge ${statusClass(
                        selectedCustomer.status
                      )}`}
                    >
                      {selectedCustomer.status}
                    </span>
                  </p>
                </div>

                <div className="customer-detail-item">
                  <span>GST Number</span>
                  <p>{selectedCustomer.gstNumber || "Not provided"}</p>
                </div>

                <div className="customer-detail-item">
                  <span>Follow-up Date</span>
                  <p>
                    <Calendar size={15} />
                    {formatDate(selectedCustomer.followUpDate)}
                  </p>
                </div>

                <div className="customer-detail-item customer-detail-full">
                  <span>Address</span>
                  <p>
                    <MapPin size={15} />
                    {selectedCustomer.address}
                  </p>
                </div>

                <div className="customer-detail-item customer-detail-full">
                  <span>CRM Notes</span>
                  <p>
                    <MessageSquare size={15} />
                    {selectedCustomer.notes || "No notes available."}
                  </p>
                </div>
              </div>
            </div>

            <div className="customer-form-actions">
              <button
                type="button"
                className="customer-cancel-btn"
                onClick={closeDetails}
              >
                Close
              </button>

              <button
                type="button"
                className="customer-save-btn"
                onClick={() => openEditForm(selectedCustomer)}
              >
                <Pencil size={16} />
                Edit Customer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
