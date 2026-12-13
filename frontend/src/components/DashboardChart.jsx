import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js';
import { Bar, Doughnut } from 'react-chartjs-2';

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend
);

const STATUS_LABELS = [
  'ORDER_CREATED',
  'DISPATCHED',
  'IN_TRANSIT',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'COMPLETED',
  'CANCELLED',
];
const PAYMENT_LABELS = ['ESCROW_PENDING', 'HELD', 'RELEASED', 'DISPUTED', 'REFUNDED'];

const DashboardChart = ({ stats, title = 'Order & Escrow Analytics' }) => {
  if (!stats) return null;

  const ordersByStatus = stats.ordersByStatus || {};
  const paymentByStatus = stats.paymentByStatus || {};

  const barData = {
    labels: STATUS_LABELS.map((s) => s.replace('_', ' ').toUpperCase()),
    datasets: [
      {
        label: 'Orders',
        data: STATUS_LABELS.map((s) => ordersByStatus[s] || 0),
        backgroundColor: [
          'rgba(59, 130, 246, 0.75)',
          'rgba(99, 102, 241, 0.75)',
          'rgba(14, 165, 233, 0.75)',
          'rgba(245, 158, 11, 0.75)',
          'rgba(34, 197, 94, 0.75)',
          'rgba(22, 163, 74, 0.85)',
          'rgba(239, 68, 68, 0.75)',
        ],
        borderRadius: 6,
      },
    ],
  };

  const doughnutData = {
    labels: PAYMENT_LABELS.map((p) => p.toUpperCase()),
    datasets: [
      {
        data: PAYMENT_LABELS.map((p) => paymentByStatus[p] || 0),
        backgroundColor: [
          'rgba(156, 163, 175, 0.8)',
          'rgba(249, 115, 22, 0.8)',
          'rgba(22, 163, 74, 0.85)',
          'rgba(234, 179, 8, 0.85)',
          'rgba(239, 68, 68, 0.8)',
        ],
        borderWidth: 1,
      },
    ],
  };

  return (
    <div className="bg-white rounded-lg shadow p-6 mb-8">
      <h2 className="text-lg font-bold text-gray-800 mb-4">{title}</h2>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
        <div className="md:col-span-2 h-56">
          <Bar
            data={barData}
            options={{
              responsive: true,
              maintainAspectRatio: false,
              plugins: { legend: { display: false } },
              scales: { y: { beginAtZero: true, ticks: { stepSize: 1 } } },
            }}
          />
        </div>
        <div className="h-56 flex items-center justify-center">
          <Doughnut
            data={doughnutData}
            options={{
              responsive: true,
              maintainAspectRatio: false,
              plugins: { legend: { position: 'bottom' } },
            }}
          />
        </div>
      </div>
    </div>
  );
};

export default DashboardChart;
