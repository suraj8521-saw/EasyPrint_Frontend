import { useNavigate } from "react-router-dom";
import { ArrowLeft, QrCode } from "lucide-react";
import { CUSTOMER_THEME } from "../styles/customerTheme";
import { CustomerCard } from "../components/ui";
import QrScannerBox from "../components/scanner/QrScannerBox";

const CustomerScanPage = () => {
  const navigate = useNavigate();

  return (
    <div className="mx-auto max-w-xl px-4 py-6 sm:px-6">
      <button
        type="button"
        onClick={() => navigate("/customer/dashboard")}
        className="mb-4 inline-flex cursor-pointer items-center gap-1.5 text-sm font-semibold text-slate-600 transition hover:text-purple-700 dark:text-slate-300 dark:hover:text-purple-400"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Dashboard
      </button>

      <CustomerCard className="p-6">
        <div className="mb-5 flex items-center gap-3">
          <div className={`h-11 w-11 rounded-2xl ${CUSTOMER_THEME.iconBoxes.purple}`}>
            <QrCode className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">
              Scan Shop QR Code
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Point your camera at the EasyPrint QR stand or enter the shop ID
            </p>
          </div>
        </div>

        <QrScannerBox
          onShopDetected={(shopCode) =>
            navigate(`/scan/${encodeURIComponent(shopCode)}`)
          }
        />
      </CustomerCard>
    </div>
  );
};

export default CustomerScanPage;