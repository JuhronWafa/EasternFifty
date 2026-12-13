import { useState, useEffect } from "react";
import { Routes, Route, useLocation } from "react-router-dom";
import Navbar from "./components/Navbar.jsx";
import Home from "./pages/Home.jsx";
import Shop from "./pages/Shop.jsx";
import ProductDetail from "./pages/ProductDetail.jsx";
import Footer from "./components/Footer.jsx";
import Size from "./pages/Size.jsx";
import Cart from "./pages/Cart.jsx";
import Checkout from "./pages/Checkout.jsx";
import OrderSuccess from "./pages/OrderSuccess.jsx";
import Tracking from "./pages/Tracking.jsx";
import Account from "./pages/Account.jsx";
import Login from "./pages/Login.jsx";
import Register from "./pages/Register.jsx";
import ForgotPassword from "./pages/ForgotPassword.jsx";
import ResetPassword from "./pages/ResetPassword.jsx";
import ProtectedRoute from "./components/ProtectedRoute.jsx";

const AUTH_PAGES = [
  "/login",
  "/register",
  "/forgot-password",
  "/reset-password",
];

function App() {
  const location = useLocation();
  const [displayLocation, setDisplayLocation] = useState(location);
  const [visible, setVisible] = useState(true);

  // Pindah dari/ke halaman login/register: tanpa fade, langsung ganti halaman
  const instant =
    AUTH_PAGES.includes(location.pathname) ||
    AUTH_PAGES.includes(displayLocation.pathname);

  // Kalau instant, pakai location asli supaya tidak ada frame kosong
  const routeLocation = instant ? location : displayLocation;
  const hideChrome = AUTH_PAGES.includes(routeLocation.pathname);

  useEffect(() => {
    if (location.pathname === displayLocation.pathname) {
      if (
        location.search !== displayLocation.search ||
        location.hash !== displayLocation.hash
      ) {
        setDisplayLocation(location);
      }
      setVisible(true); // pastikan tidak nyangkut transparan
      return;
    }

    if (instant) {
      setDisplayLocation(location);
      window.scrollTo(0, 0);
      setVisible(true);
      return;
    }

    setVisible(false);

    const timer = setTimeout(() => {
      setDisplayLocation(location);
      window.scrollTo(0, 0);
      setVisible(true);
    }, 200);

    return () => clearTimeout(timer);
  }, [location, displayLocation, instant]);

  return (
    <>
      {!hideChrome && <Navbar />}
      <div
        key={hideChrome ? `auth-${routeLocation.pathname}` : "main"}
        className={`page-fade-in transition-opacity duration-200 ease-in-out ${
          visible ? "opacity-100" : "opacity-0"
        }`}
      >
        <Routes location={routeLocation}>
          <Route path="/" element={<Home />} />
          <Route path="/shop" element={<Shop />} />
          <Route path="/shop/:id" element={<ProductDetail />} />
          <Route path="/size" element={<Size />} />
          <Route path="/cart" element={<Cart />} />
          <Route
            path="/checkout"
            element={
              <ProtectedRoute>
                <Checkout />
              </ProtectedRoute>
            }
          />
          <Route
            path="/order-success"
            element={
              <ProtectedRoute>
                <OrderSuccess />
              </ProtectedRoute>
            }
          />
          <Route path="/tracking" element={<Tracking />} />
          <Route
            path="/account"
            element={
              <ProtectedRoute>
                <Account />
              </ProtectedRoute>
            }
          />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
        </Routes>
        {!hideChrome && <Footer />}
      </div>
    </>
  );
}

export default App;
