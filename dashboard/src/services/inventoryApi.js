import api from "./api";

export function toNumber(value, fallback = 0) {
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
}

export function formatCurrency(value, currency = "ETB") {
  return `${currency} ${toNumber(value).toLocaleString(undefined, {
    maximumFractionDigits: 2,
  })}`;
}

export function formatDate(value) {
  if (!value) return "—";
  const str = String(value);
  const dateOnly = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
  const date = dateOnly
    ? new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]))
    : new Date(str);
  if (Number.isNaN(date.getTime())) return str;
  return date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function formatTimestamp(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function getStockStatus(material) {
  const quantity = toNumber(material?.quantity_in_stock);
  const reorderLevel = toNumber(material?.reorder_level);
  if (quantity <= 0) return "Out of Stock";
  if (quantity <= reorderLevel) return "Low Stock";
  return "In Stock";
}

export function getStockBadgeClass(status) {
  if (status === "Out of Stock") return "out";
  if (status === "Low Stock") return "low";
  return "normal";
}

export const PO_STATUS_LABELS = {
  created: "Created",
  confirmed: "Confirmed",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

export function getPoStatusLabel(status) {
  const key = String(status || "").toLowerCase();
  return PO_STATUS_LABELS[key] || (key ? key.charAt(0).toUpperCase() + key.slice(1) : "—");
}

export async function fetchAllPages(path, params = {}, limit = 100) {
  const items = [];
  let page = 1;
  while (page <= 100) {
    const response = await api.get(path, {
      params: { ...params, page, limit },
    });
    const rows = Array.isArray(response?.data?.data) ? response.data.data : [];
    items.push(...rows);
    const total = Number(response?.data?.pagination?.total);
    if (rows.length === 0) break;
    if (Number.isFinite(total)) {
      if (items.length >= total) break;
    } else if (rows.length < limit) {
      break;
    }
    page += 1;
  }
  return items;
}
