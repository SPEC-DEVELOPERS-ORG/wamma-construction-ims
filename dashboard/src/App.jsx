
import "./App.css";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import DashboardLayout from "./components/DashboardLayout";
import InventoryPage from "./pages/inventory/InventoryPage";
import StockPage from "./pages/inventory/StockPage";
import ProcurementPage from "./pages/inventory/ProcurementPage";

function App() {
  return (
    <BrowserRouter>
      <DashboardLayout>
        <Routes>
          <Route path="/" element={<Navigate to="/inventory" replace />} />
          <Route path="/inventory" element={<InventoryPage />} />
          <Route path="/inventory/stock" element={<StockPage />} />
          <Route path="/inventory/procurement" element={<ProcurementPage />} />
        </Routes>
      </DashboardLayout>
    </BrowserRouter>
  );
}

export default App;
