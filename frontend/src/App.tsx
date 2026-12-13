
import Customers from "./Customers";
import Products from "./Products";
import SalesChallans from "./SalesChallans";
import Invoices from "./Invoices";

import { useState } from "react";
import type { FormEvent } from "react";
import { Routes, Route, Navigate, useNavigate } from "react-router-dom";

import {
  Boxes, Eye, EyeOff, ArrowRight, ShieldCheck, Package, Truck,
  BarChart3, LayoutDashboard, Users, ShoppingCart, FileText,
  Bell, Search, TrendingUp, TrendingDown,
  AlertTriangle, Plus, ChevronRight, Warehouse, Clock
} from "lucide-react";

// =====================================================
// LOGIN
// =====================================================

function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const navigate = useNavigate();

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const response = await fetch("http://localhost:5000/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Login failed");
      }

      localStorage.setItem("token", data.token);
      localStorage.setItem("user", JSON.stringify(data.user));

      navigate("/dashboard");
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to connect to server"
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-brand-panel">
        <div className="brand-logo">
          <Boxes size={28} />
          <div>
            <h2>KNR Enterprises</h2>
            <span>ERP & CRM Management Suite</span>
          </div>
        </div>

        <div className="brand-content">
          <span className="brand-tag">SMART BUSINESS OPERATIONS</span>

          <h1>
            Manage your business.
            <br />
            Grow with confidence.
          </h1>

          <p>
            One unified platform to manage customers, inventory, sales,
            and business operations.
          </p>

          <div className="brand-features">
            <div><ShieldCheck /> Customer relationship management</div>
            <div><Package /> Inventory & stock tracking</div>
            <div><Truck /> Sales & invoice management</div>
            <div><BarChart3 /> Business performance insights</div>
          </div>
        </div>

        <div className="brand-footer">
          © 2026 KNR Enterprises · ERP & CRM Management Suite
        </div>
      </div>

      <div className="login-form-panel">
        <div className="login-form-container">
          <div className="mobile-brand">
            <Boxes size={28} />
            <h2>KNR Enterprises</h2>
          </div>

          <span className="welcome-label">WELCOME BACK</span>

          <h1>Sign in to your account</h1>

          <p className="login-subtitle">
            Enter your credentials to access the ERP workspace.
          </p>

          <form onSubmit={handleLogin}>
            <label>Email address</label>

            <input
              type="email"
              placeholder="you@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />

            <label>Password</label>

            <div className="password-wrapper">
              <input
                type={showPassword ? "text" : "password"}
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />

              <button
                type="button"
                className="password-toggle"
                onClick={() => setShowPassword(!showPassword)}
              >
                {showPassword
                  ? <EyeOff size={18} />
                  : <Eye size={18} />
                }
              </button>
            </div>

            {error && (
              <div className="login-error">{error}</div>
            )}

            <button
              type="submit"
              className="login-submit"
              disabled={loading}
            >
              {loading ? "Signing in..." : "Sign in"}
              {!loading && <ArrowRight size={18} />}
            </button>
          </form>

          <div className="login-security">
            <ShieldCheck size={17} />
            <span>Secure access to your business workspace</span>
          </div>
        </div>
      </div>
    </div>
  );
}

// =====================================================
// DASHBOARD
// =====================================================

function Dashboard() {
  const user = JSON.parse(localStorage.getItem("user") || "{}");
  const navigate = useNavigate();

  const menu = [
    { label: "Dashboard", icon: LayoutDashboard, path: "/dashboard" },
    { label: "Customers & CRM", icon: Users, path: "/customers" },
    { label: "Products & Inventory", icon: Package, path: "/products" },
    { label: "Sales Challans", icon: ShoppingCart, path: "/challans" },
    { label: "Invoices & Payments", icon: FileText, path: "/invoices" },
  ];

  const logout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    navigate("/");
  };

  const [active, setActive] = useState("Dashboard");

  return (
    <div className="erp-layout">
      <aside className="erp-sidebar">
        <div className="sidebar-brand">
          <div className="sidebar-logo">
            <Boxes size={23} />
          </div>

          <div>
            <h2>KNR Enterprises</h2>
            <span>ERP & CRM Management Suite</span>
          </div>
        </div>

        <div className="sidebar-section-label">MAIN MENU</div>

        <nav className="sidebar-nav">
          {menu.map((item) => {
            const Icon = item.icon;

            return (
              <button
                key={item.label}
                className={`nav-item ${
                  active === item.label ? "active" : ""
                }`}
                onClick={() => {
                  setActive(item.label);
                  navigate(item.path);
                }}
              >
                <Icon size={19} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-user">
            <div className="user-avatar">
              {user.name?.charAt(0) || "A"}
            </div>

            <div className="user-info">
              <strong>{user.name || "Admin"}</strong>
              <span>{user.role || "Administrator"}</span>
            </div>
          </div>

          <button className="logout-btn" onClick={logout}>
            Sign out
          </button>
        </div>
      </aside>

      <main className="erp-main">
        <header className="erp-topbar">
          <div className="topbar-search">
            <Search size={18} />
            <input placeholder="Search anything..." />
          </div>

          <div className="topbar-right">
            <button className="icon-btn">
              <Bell size={19} />
              <span className="notification-dot" />
            </button>

            <div className="topbar-user">
              <div className="user-avatar small">
                {user.name?.charAt(0) || "A"}
              </div>

              <div>
                <strong>{user.name || "Admin"}</strong>
                <span>{user.role || "Administrator"}</span>
              </div>
            </div>
          </div>
        </header>

        <div className="dashboard-content">
          <div className="page-heading">
            <div>
              <span className="page-eyebrow">OVERVIEW</span>
              <h1>Dashboard</h1>

              <p>
                Welcome back! Here's what's happening in your business today.
              </p>
            </div>

            <button className="primary-btn">
              <Plus size={17} /> New Transaction
            </button>
          </div>

          <div className="stats-grid">
            <div className="stat-card">
              <div className="stat-top">
                <span>Total Revenue</span>
                <div className="stat-icon blue">
                  <BarChart3 />
                </div>
              </div>

              <h2>₹4,82,650</h2>

              <div className="stat-change positive">
                <TrendingUp size={15} /> 12.8%
                <span>vs last month</span>
              </div>
            </div>

            <div className="stat-card">
              <div className="stat-top">
                <span>Total Orders</span>
                <div className="stat-icon purple">
                  <ShoppingCart />
                </div>
              </div>

              <h2>248</h2>

              <div className="stat-change positive">
                <TrendingUp size={15} /> 8.2%
                <span>vs last month</span>
              </div>
            </div>

            <div className="stat-card">
              <div className="stat-top">
                <span>Active Customers</span>
                <div className="stat-icon teal">
                  <Users />
                </div>
              </div>

              <h2>186</h2>

              <div className="stat-change positive">
                <TrendingUp size={15} /> 5.4%
                <span>vs last month</span>
              </div>
            </div>

            <div className="stat-card">
              <div className="stat-top">
                <span>Inventory Value</span>
                <div className="stat-icon orange">
                  <Warehouse />
                </div>
              </div>

              <h2>₹8,34,200</h2>

              <div className="stat-change negative">
                <TrendingDown size={15} /> 2.1%
                <span>vs last month</span>
              </div>
            </div>
          </div>

          <div className="dashboard-grid">
            <div className="panel sales-panel">
              <div className="panel-heading">
                <div>
                  <h3>Sales Overview</h3>
                  <p>Monthly revenue performance</p>
                </div>

                <button className="period-btn">
                  This Year <ChevronRight size={15} />
                </button>
              </div>

              <div className="chart-placeholder">
                <div className="chart-bars">
                  {[
                    45, 65, 50, 80, 55, 90,
                    70, 85, 60, 95, 75, 100
                  ].map((height, i) => (
                    <div className="chart-column" key={i}>
                      <div
                        className="chart-bar"
                        style={{ height: `${height}%` }}
                      />

                      <span>
                        {[
                          "Jan", "Feb", "Mar", "Apr",
                          "May", "Jun", "Jul", "Aug",
                          "Sep", "Oct", "Nov", "Dec"
                        ][i]}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="panel inventory-panel">
              <div className="panel-heading">
                <div>
                  <h3>Inventory Alerts</h3>
                  <p>Products requiring attention</p>
                </div>

                <button className="view-all">
                  View all <ChevronRight size={15} />
                </button>
              </div>

              <div className="alert-list">
                <div className="alert-row">
                  <div className="alert-icon">
                    <AlertTriangle />
                  </div>

                  <div>
                    <strong>Low Stock Items</strong>
                    <span>12 products below minimum</span>
                  </div>

                  <b>12</b>
                </div>

                <div className="alert-row">
                  <div className="alert-icon red">
                    <Package />
                  </div>

                  <div>
                    <strong>Out of Stock</strong>
                    <span>3 products unavailable</span>
                  </div>

                  <b>3</b>
                </div>

                <div className="alert-row">
                  <div className="alert-icon yellow">
                    <Clock />
                  </div>

                  <div>
                    <strong>Pending Challans</strong>
                    <span>5 challans awaiting confirmation</span>
                  </div>

                  <b>5</b>
                </div>
              </div>
            </div>
          </div>

          <div className="panel transactions-panel">
            <div className="panel-heading">
              <div>
                <h3>Recent Transactions</h3>
                <p>Latest business activity</p>
              </div>

              <button className="view-all">
                View all <ChevronRight size={15} />
              </button>
            </div>

            <div className="transaction-table">
              <div className="transaction-row transaction-header">
                <span>TRANSACTION</span>
                <span>CUSTOMER</span>
                <span>DATE</span>
                <span>AMOUNT</span>
                <span>STATUS</span>
              </div>

              {[
                [
                  "INV-2026-001",
                  "Sri Lakshmi Traders",
                  "27 Nov 2026",
                  "₹24,500",
                  "Paid"
                ],
                [
                  "INV-2026-002",
                  "Venkateswara Stores",
                  "26 Nov 2026",
                  "₹18,750",
                  "Pending"
                ],
                [
                  "INV-2026-003",
                  "Balaji Wholesale",
                  "25 Nov 2026",
                  "₹32,100",
                  "Paid"
                ],
                [
                  "INV-2026-004",
                  "Sai Enterprises",
                  "24 Nov 2026",
                  "₹12,800",
                  "Overdue"
                ],
              ].map((row, i) => (
                <div className="transaction-row" key={i}>
                  {row.map((cell, j) => (
                    <span
                      key={j}
                      className={
                        j === 4
                          ? `status ${cell.toLowerCase()}`
                          : ""
                      }
                    >
                      {cell}
                    </span>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

// =====================================================
// DASHBOARD SHORTCUT FOR ALL MODULE PAGES
// =====================================================

function DashboardShortcut() {
  const navigate = useNavigate();

  return (
    <button
      type="button"
      onClick={() => navigate("/dashboard")}
      title="Go to Dashboard"
      style={{
        position: "fixed",
        bottom: "24px",
        right: "24px",
        zIndex: 9999,
        padding: "12px 20px",
        border: "none",
        borderRadius: "10px",
        background: "#2563eb",
        color: "#ffffff",
        fontWeight: 600,
        fontSize: "14px",
        cursor: "pointer",
        boxShadow: "0 4px 12px rgba(0,0,0,0.18)",
      }}
    >
      <span>⌂ Dashboard</span>
    </button>
  );
}

// =====================================================
// PROTECTED ROUTES
// =====================================================

function ProtectedDashboard() {
  return localStorage.getItem("token")
    ? <Dashboard />
    : <Navigate to="/" replace />;
}

function ProtectedCustomers() {
  return localStorage.getItem("token") ? (
    <>
      <Customers />
      <DashboardShortcut />
    </>
  ) : (
    <Navigate to="/" replace />
  );
}

function ProtectedProducts() {
  return localStorage.getItem("token") ? (
    <>
      <Products />
      <DashboardShortcut />
    </>
  ) : (
    <Navigate to="/" replace />
  );
}

function ProtectedChallans() {
  return localStorage.getItem("token") ? (
    <>
      <SalesChallans />
      <DashboardShortcut />
    </>
  ) : (
    <Navigate to="/" replace />
  );
}

function ProtectedInvoices() {
  return localStorage.getItem("token") ? (
    <>
      <Invoices />
      <DashboardShortcut />
    </>
  ) : (
    <Navigate to="/" replace />
  );
}

// =====================================================
// APP ROUTES
// =====================================================

function App() {
  return (
    <Routes>
      <Route path="/" element={<Login />} />

      <Route
        path="/dashboard"
        element={<ProtectedDashboard />}
      />

      <Route
        path="/customers"
        element={<ProtectedCustomers />}
      />

      <Route
        path="/products"
        element={<ProtectedProducts />}
      />

      <Route
        path="/challans"
        element={<ProtectedChallans />}
      />

      <Route
        path="/invoices"
        element={<ProtectedInvoices />}
      />

      <Route
        path="*"
        element={<Navigate to="/" replace />}
      />
    </Routes>
  );
}

export default App;
