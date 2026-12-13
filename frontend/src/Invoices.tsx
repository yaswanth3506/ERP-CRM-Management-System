
import { useEffect, useMemo, useState } from "react";
import {
  Search,
  RefreshCw,
  Plus,
  FileText,
  IndianRupee,
  CheckCircle,
  Clock,
  AlertCircle,
  X,
  Eye,
  CreditCard,
  Printer,
  Receipt,
  User,
  History,
} from "lucide-react";
import "./Invoices.css";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000";

type Customer = {
  id: number;
  name?: string;
  businessName?: string;
  mobile?: string;
  email?: string;
};

type Challan = {
  id: number;
  challanNumber: string;
  status: string;
  customer?: Customer;
  items?: ChallanItem[];
};

type ChallanItem = {
  id: number;
  productId: number;
  productName: string;
  productSku?: string;
  quantity: number;
  unitPrice: number | string;
};

type Payment = {
  id: number;
  amount: number | string;
  method: string;
  reference?: string | null;
  notes?: string | null;
  paymentDate: string;
  createdBy?: {
    id: number;
    name?: string;
  };
};

type InvoiceItem = {
  id: number;
  productName: string;
  productSku?: string;
  quantity: number;
  unitPrice: number | string;
  lineTotal: number | string;
};

type Invoice = {
  id: number;
  invoiceNumber: string;
  challanId: number;
  customerId: number;
  totalAmount: number | string;
  paidAmount: number | string;
  status: string;
  createdAt: string;
  customer?: Customer;
  challan?: Challan;
  items?: InvoiceItem[];
  payments?: Payment[];
};

type PaymentForm = {
  amount: string;
  method: string;
  reference: string;
  notes: string;
  paymentDate: string;
};

const getToken = () => localStorage.getItem("token");

const authHeaders = () => ({
  "Content-Type": "application/json",
  Authorization: `Bearer ${getToken()}`,
});

const money = (value: number | string | undefined) =>
  `₹${Number(value || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const customerName = (customer?: Customer) =>
  customer?.businessName || customer?.name || "Unknown customer";

const getErrorMessage = async (response: Response) => {
  try {
    const data = await response.json();
    return data.message || data.error || "Something went wrong.";
  } catch {
    return "Something went wrong. Please try again.";
  }
};

const today = () => new Date().toISOString().slice(0, 10);

export default function Invoices() {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [challans, setChallans] = useState<Challan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [showDetailsModal, setShowDetailsModal] = useState(false);

  const [selectedChallan, setSelectedChallan] = useState("");
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [paymentForm, setPaymentForm] = useState<PaymentForm>({
    amount: "",
    method: "CASH",
    reference: "",
    notes: "",
    paymentDate: today(),
  });

  const fetchData = async () => {
    setLoading(true);
    setError("");

    try {
      const headers = authHeaders();

      const [invoiceResponse, challanResponse] = await Promise.all([
        fetch(`${API}/invoices`, { headers }),
        fetch(`${API}/challans`, { headers }),
      ]);

      if (!invoiceResponse.ok) {
        throw new Error(await getErrorMessage(invoiceResponse));
      }

      if (!challanResponse.ok) {
        throw new Error(await getErrorMessage(challanResponse));
      }

      const invoiceData = await invoiceResponse.json();
      const challanData = await challanResponse.json();

      setInvoices(Array.isArray(invoiceData) ? invoiceData : invoiceData.invoices || []);
      setChallans(Array.isArray(challanData) ? challanData : challanData.challans || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load invoices.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const confirmedChallans = useMemo(() => {
    const invoicedChallanIds = new Set(invoices.map((invoice) => invoice.challanId));

    return challans.filter(
      (challan) =>
        challan.status === "CONFIRMED" &&
        !invoicedChallanIds.has(challan.id)
    );
  }, [challans, invoices]);

  const filteredInvoices = useMemo(() => {
    const query = search.toLowerCase().trim();

    return invoices.filter((invoice) => {
      const matchesSearch =
        !query ||
        invoice.invoiceNumber?.toLowerCase().includes(query) ||
        customerName(invoice.customer).toLowerCase().includes(query) ||
        invoice.challan?.challanNumber?.toLowerCase().includes(query);

      const matchesStatus =
        statusFilter === "ALL" || invoice.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [invoices, search, statusFilter]);

  const totalAmount = invoices.reduce(
    (sum, invoice) => sum + Number(invoice.totalAmount || 0),
    0
  );

  const totalPaid = invoices.reduce(
    (sum, invoice) => sum + Number(invoice.paidAmount || 0),
    0
  );

  const outstanding = totalAmount - totalPaid;

  const createInvoice = async () => {
    if (!selectedChallan) {
      alert("Please select a confirmed sales challan.");
      return;
    }

    setSubmitting(true);

    try {
      const response = await fetch(`${API}/invoices`, {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({
          challanId: Number(selectedChallan),
        }),
      });

      if (!response.ok) {
        throw new Error(await getErrorMessage(response));
      }

      setShowCreateModal(false);
      setSelectedChallan("");
      await fetchData();
      alert("Invoice generated successfully.");
    } catch (err) {
      alert(err instanceof Error ? err.message : "Unable to generate invoice.");
    } finally {
      setSubmitting(false);
    }
  };

  const openPaymentModal = (invoice: Invoice) => {
    setSelectedInvoice(invoice);

    const balance =
      Number(invoice.totalAmount || 0) - Number(invoice.paidAmount || 0);

    setPaymentForm({
      amount: balance > 0 ? balance.toFixed(2) : "",
      method: "CASH",
      reference: "",
      notes: "",
      paymentDate: today(),
    });

    setShowPaymentModal(true);
  };

  const recordPayment = async () => {
    if (!selectedInvoice) return;

    const amount = Number(paymentForm.amount);
    const balance =
      Number(selectedInvoice.totalAmount || 0) -
      Number(selectedInvoice.paidAmount || 0);

    if (!Number.isFinite(amount) || amount <= 0) {
      alert("Enter a valid payment amount.");
      return;
    }

    if (amount > balance) {
      alert(`Payment cannot exceed the outstanding balance of ${money(balance)}.`);
      return;
    }

    setSubmitting(true);

    try {
      const response = await fetch(
        `${API}/invoices/${selectedInvoice.id}/pay`,
        {
          method: "PATCH",
          headers: authHeaders(),
          body: JSON.stringify({
            amount,
            method: paymentForm.method,
            reference: paymentForm.reference || undefined,
            notes: paymentForm.notes || undefined,
            paymentDate: paymentForm.paymentDate,
          }),
        }
      );

      if (!response.ok) {
        throw new Error(await getErrorMessage(response));
      }

      setShowPaymentModal(false);
      setSelectedInvoice(null);
      await fetchData();
      alert("Payment recorded successfully.");
    } catch (err) {
      alert(err instanceof Error ? err.message : "Unable to record payment.");
    } finally {
      setSubmitting(false);
    }
  };

  const openDetails = (invoice: Invoice) => {
    setSelectedInvoice(invoice);
    setShowDetailsModal(true);
  };

  const printInvoice = (invoice: Invoice) => {
    setSelectedInvoice(invoice);

    setTimeout(() => {
      window.print();
    }, 100);
  };

  const statusClass = (status: string) => {
    switch (status) {
      case "PAID":
        return "paid";
      case "PARTIALLY_PAID":
        return "partial";
      case "UNPAID":
        return "unpaid";
      case "CANCELLED":
        return "cancelled";
      default:
        return "draft";
    }
  };

  const formatDate = (date: string) =>
    new Date(date).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });

  return (
    <div className="invoices-page">
      <div className="invoices-header">
        <div>
          <h1>Invoices & Payments</h1>
          <p>Manage customer invoices, payments and outstanding balances.</p>
        </div>

        <div className="invoices-header-actions">
          <button className="invoice-btn invoice-refresh" onClick={fetchData}>
            <RefreshCw size={16} />
            Refresh
          </button>

          <button
            className="invoice-btn invoice-primary"
            onClick={() => setShowCreateModal(true)}
            disabled={confirmedChallans.length === 0}
            title={
              confirmedChallans.length === 0
                ? "No confirmed challans are available for invoicing."
                : "Generate invoice"
            }
          >
            <Plus size={17} />
            Generate Invoice
          </button>
        </div>
      </div>

      {error && (
        <div className="invoice-error">
          <AlertCircle size={18} />
          <span>{error}</span>
          <button onClick={fetchData}>Retry</button>
        </div>
      )}

      <div className="invoice-stats">
        <div className="invoice-stat-card">
          <div className="invoice-stat-icon blue">
            <FileText size={21} />
          </div>
          <div>
            <span>Total Invoices</span>
            <h2>{invoices.length}</h2>
          </div>
        </div>

        <div className="invoice-stat-card">
          <div className="invoice-stat-icon green">
            <IndianRupee size={21} />
          </div>
          <div>
            <span>Total Invoiced</span>
            <h2>{money(totalAmount)}</h2>
          </div>
        </div>

        <div className="invoice-stat-card">
          <div className="invoice-stat-icon teal">
            <CheckCircle size={21} />
          </div>
          <div>
            <span>Total Received</span>
            <h2>{money(totalPaid)}</h2>
          </div>
        </div>

        <div className="invoice-stat-card">
          <div className="invoice-stat-icon orange">
            <Clock size={21} />
          </div>
          <div>
            <span>Outstanding</span>
            <h2>{money(outstanding)}</h2>
          </div>
        </div>
      </div>

      <div className="invoice-list-card">
        <div className="invoice-list-header">
          <div>
            <h2>Invoice Records</h2>
            <p>View and manage all generated invoices.</p>
          </div>

          <div className="invoice-filters">
            <div className="invoice-search">
              <Search size={17} />
              <input
                type="text"
                placeholder="Search invoice, customer or challan..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="ALL">All Status</option>
              <option value="UNPAID">Unpaid</option>
              <option value="PARTIALLY_PAID">Partially Paid</option>
              <option value="PAID">Paid</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="invoice-empty">
            <RefreshCw className="invoice-spin" size={25} />
            <p>Loading invoices...</p>
          </div>
        ) : filteredInvoices.length === 0 ? (
          <div className="invoice-empty">
            <Receipt size={38} />
            <h3>No invoices found</h3>
            <p>
              {search || statusFilter !== "ALL"
                ? "Try changing your search or filter."
                : "Generate an invoice from a confirmed sales challan."}
            </p>
          </div>
        ) : (
          <div className="invoice-table-wrapper">
            <table className="invoice-table">
              <thead>
                <tr>
                  <th>Invoice Number</th>
                  <th>Customer</th>
                  <th>Challan</th>
                  <th>Date</th>
                  <th>Total Amount</th>
                  <th>Paid</th>
                  <th>Balance</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {filteredInvoices.map((invoice) => {
                  const balance =
                    Number(invoice.totalAmount || 0) -
                    Number(invoice.paidAmount || 0);

                  return (
                    <tr key={invoice.id}>
                      <td>
                        <strong>{invoice.invoiceNumber}</strong>
                      </td>
                      <td>{customerName(invoice.customer)}</td>
                      <td>{invoice.challan?.challanNumber || `#${invoice.challanId}`}</td>
                      <td>{formatDate(invoice.createdAt)}</td>
                      <td>{money(invoice.totalAmount)}</td>
                      <td className="invoice-paid-text">
                        {money(invoice.paidAmount)}
                      </td>
                      <td className={balance > 0 ? "invoice-balance-text" : ""}>
                        {money(balance)}
                      </td>
                      <td>
                        <span className={`invoice-status ${statusClass(invoice.status)}`}>
                          {invoice.status.replaceAll("_", " ")}
                        </span>
                      </td>
                      <td>
                        <div className="invoice-actions">
                          <button
                            title="View invoice"
                            onClick={() => openDetails(invoice)}
                          >
                            <Eye size={16} />
                          </button>

                          <button
                            title="Print invoice"
                            onClick={() => printInvoice(invoice)}
                          >
                            <Printer size={16} />
                          </button>

                          {invoice.status !== "PAID" &&
                            invoice.status !== "CANCELLED" && (
                              <button
                                title="Record payment"
                                className="invoice-pay-action"
                                onClick={() => openPaymentModal(invoice)}
                              >
                                <CreditCard size={16} />
                              </button>
                            )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* CREATE INVOICE MODAL */}
      {showCreateModal && (
        <div className="invoice-modal-overlay" onClick={() => setShowCreateModal(false)}>
          <div className="invoice-modal" onClick={(e) => e.stopPropagation()}>
            <div className="invoice-modal-header">
              <div>
                <h2>Generate Invoice</h2>
                <p>Select a confirmed sales challan.</p>
              </div>
              <button onClick={() => setShowCreateModal(false)}>
                <X size={20} />
              </button>
            </div>

            <div className="invoice-modal-body">
              <label>Select Sales Challan *</label>
              <select
                value={selectedChallan}
                onChange={(e) => setSelectedChallan(e.target.value)}
              >
                <option value="">Choose a confirmed challan</option>
                {confirmedChallans.map((challan) => (
                  <option key={challan.id} value={challan.id}>
                    {challan.challanNumber} - {customerName(challan.customer)}
                  </option>
                ))}
              </select>

              {selectedChallan && (
                <div className="invoice-info-note">
                  <CheckCircle size={17} />
                  <span>
                    The invoice will be generated using the items and prices
                    saved in the selected challan. Stock will not be deducted again.
                  </span>
                </div>
              )}

              {confirmedChallans.length === 0 && (
                <div className="invoice-info-note warning">
                  <AlertCircle size={17} />
                  <span>
                    There are no confirmed challans without an invoice.
                    Confirm a sales challan first.
                  </span>
                </div>
              )}
            </div>

            <div className="invoice-modal-footer">
              <button
                className="invoice-btn invoice-secondary"
                onClick={() => setShowCreateModal(false)}
              >
                Cancel
              </button>
              <button
                className="invoice-btn invoice-primary"
                onClick={createInvoice}
                disabled={!selectedChallan || submitting}
              >
                {submitting ? "Generating..." : "Generate Invoice"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PAYMENT MODAL */}
      {showPaymentModal && selectedInvoice && (
        <div className="invoice-modal-overlay" onClick={() => setShowPaymentModal(false)}>
          <div className="invoice-modal" onClick={(e) => e.stopPropagation()}>
            <div className="invoice-modal-header">
              <div>
                <h2>Record Payment</h2>
                <p>{selectedInvoice.invoiceNumber}</p>
              </div>
              <button onClick={() => setShowPaymentModal(false)}>
                <X size={20} />
              </button>
            </div>

            <div className="invoice-modal-body">
              <div className="payment-summary">
                <div>
                  <span>Invoice Total</span>
                  <strong>{money(selectedInvoice.totalAmount)}</strong>
                </div>
                <div>
                  <span>Already Paid</span>
                  <strong>{money(selectedInvoice.paidAmount)}</strong>
                </div>
                <div>
                  <span>Outstanding</span>
                  <strong className="payment-outstanding">
                    {money(
                      Number(selectedInvoice.totalAmount) -
                      Number(selectedInvoice.paidAmount)
                    )}
                  </strong>
                </div>
              </div>

              <div className="invoice-form-grid">
                <div className="invoice-form-field full">
                  <label>Payment Amount *</label>
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    placeholder="Enter amount"
                    value={paymentForm.amount}
                    onChange={(e) =>
                      setPaymentForm({ ...paymentForm, amount: e.target.value })
                    }
                  />
                </div>

                <div className="invoice-form-field">
                  <label>Payment Method *</label>
                  <select
                    value={paymentForm.method}
                    onChange={(e) =>
                      setPaymentForm({ ...paymentForm, method: e.target.value })
                    }
                  >
                    <option value="CASH">Cash</option>
                    <option value="UPI">UPI</option>
                    <option value="BANK_TRANSFER">Bank Transfer</option>
                    <option value="CARD">Card</option>
                    <option value="CHEQUE">Cheque</option>
                    <option value="OTHER">Other</option>
                  </select>
                </div>

                <div className="invoice-form-field">
                  <label>Payment Date *</label>
                  <input
                    type="date"
                    value={paymentForm.paymentDate}
                    onChange={(e) =>
                      setPaymentForm({ ...paymentForm, paymentDate: e.target.value })
                    }
                  />
                </div>

                <div className="invoice-form-field full">
                  <label>Transaction Reference</label>
                  <input
                    type="text"
                    placeholder="UPI ID / transaction number / cheque number"
                    value={paymentForm.reference}
                    onChange={(e) =>
                      setPaymentForm({ ...paymentForm, reference: e.target.value })
                    }
                  />
                </div>

                <div className="invoice-form-field full">
                  <label>Notes</label>
                  <textarea
                    rows={3}
                    placeholder="Optional payment notes..."
                    value={paymentForm.notes}
                    onChange={(e) =>
                      setPaymentForm({ ...paymentForm, notes: e.target.value })
                    }
                  />
                </div>
              </div>
            </div>

            <div className="invoice-modal-footer">
              <button
                className="invoice-btn invoice-secondary"
                onClick={() => setShowPaymentModal(false)}
              >
                Cancel
              </button>
              <button
                className="invoice-btn invoice-primary"
                onClick={recordPayment}
                disabled={submitting}
              >
                {submitting ? "Saving..." : "Save Payment"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* INVOICE DETAILS MODAL */}
      {showDetailsModal && selectedInvoice && (
        <div className="invoice-modal-overlay" onClick={() => setShowDetailsModal(false)}>
          <div className="invoice-modal invoice-details-modal" onClick={(e) => e.stopPropagation()}>
            <div className="invoice-modal-header no-print">
              <div>
                <h2>Invoice Details</h2>
                <p>{selectedInvoice.invoiceNumber}</p>
              </div>
              <button onClick={() => setShowDetailsModal(false)}>
                <X size={20} />
              </button>
            </div>

            <div className="invoice-document" id="invoice-print-area">
              <div className="invoice-document-top">
                <div>
                  <h2>INVOICE</h2>
                  <p>ERP & CRM Management System</p>
                </div>
                <div className="invoice-document-number">
                  <strong>{selectedInvoice.invoiceNumber}</strong>
                  <span>{formatDate(selectedInvoice.createdAt)}</span>
                  <span className={`invoice-status ${statusClass(selectedInvoice.status)}`}>
                    {selectedInvoice.status.replaceAll("_", " ")}
                  </span>
                </div>
              </div>

              <div className="invoice-document-parties">
                <div>
                  <span className="invoice-document-label">
                    <User size={14} /> BILL TO
                  </span>
                  <h3>{customerName(selectedInvoice.customer)}</h3>
                  {selectedInvoice.customer?.mobile && (
                    <p>{selectedInvoice.customer.mobile}</p>
                  )}
                  {selectedInvoice.customer?.email && (
                    <p>{selectedInvoice.customer.email}</p>
                  )}
                </div>

                <div>
                  <span className="invoice-document-label">
                    <FileText size={14} /> REFERENCE
                  </span>
                  <h3>{selectedInvoice.challan?.challanNumber || `#${selectedInvoice.challanId}`}</h3>
                  <p>Sales Challan</p>
                </div>
              </div>

              <div className="invoice-document-table-wrapper">
                <table className="invoice-document-table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Product</th>
                      <th>SKU</th>
                      <th>Qty</th>
                      <th>Unit Price</th>
                      <th>Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(selectedInvoice.items || []).map((item, index) => (
                      <tr key={item.id}>
                        <td>{index + 1}</td>
                        <td>{item.productName}</td>
                        <td>{item.productSku || "-"}</td>
                        <td>{item.quantity}</td>
                        <td>{money(item.unitPrice)}</td>
                        <td>{money(item.lineTotal)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="invoice-document-totals">
                <div>
                  <span>Total Amount</span>
                  <strong>{money(selectedInvoice.totalAmount)}</strong>
                </div>
                <div>
                  <span>Amount Paid</span>
                  <strong>{money(selectedInvoice.paidAmount)}</strong>
                </div>
                <div className="invoice-document-balance">
                  <span>Balance Due</span>
                  <strong>
                    {money(
                      Number(selectedInvoice.totalAmount) -
                      Number(selectedInvoice.paidAmount)
                    )}
                  </strong>
                </div>
              </div>

              <div className="invoice-payment-history">
                <h3>
                  <History size={17} /> Payment History
                </h3>

                {selectedInvoice.payments && selectedInvoice.payments.length > 0 ? (
                  <table className="invoice-document-table">
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Method</th>
                        <th>Reference</th>
                        <th>Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedInvoice.payments.map((payment) => (
                        <tr key={payment.id}>
                          <td>{formatDate(payment.paymentDate)}</td>
                          <td>{payment.method.replaceAll("_", " ")}</td>
                          <td>{payment.reference || "-"}</td>
                          <td>{money(payment.amount)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <p className="no-payments">No payments recorded yet.</p>
                )}
              </div>

              <div className="invoice-document-footer">
                <p>Thank you for your business.</p>
                <span>This is a system-generated invoice.</span>
              </div>
            </div>

            <div className="invoice-modal-footer no-print">
              <button
                className="invoice-btn invoice-secondary"
                onClick={() => setShowDetailsModal(false)}
              >
                Close
              </button>
              <button
                className="invoice-btn invoice-primary"
                onClick={() => window.print()}
              >
                <Printer size={16} />
                Print Invoice
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
