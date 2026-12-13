import { useState, useEffect } from 'react';
import { getSocket, joinOrderRoom, leaveOrderRoom } from '../services/socket';

const DeliveryTracker = ({ orderId, timeline = [], orderStatus, escrowStatus }) => {
  const [liveTimeline, setLiveTimeline] = useState(timeline);
  const [liveStatus, setLiveStatus] = useState(orderStatus);
  const [liveEscrowStatus, setLiveEscrowStatus] = useState(escrowStatus);

  useEffect(() => {
    setLiveTimeline(timeline);
  }, [timeline]);

  useEffect(() => {
    setLiveStatus(orderStatus);
  }, [orderStatus]);

  useEffect(() => {
    setLiveEscrowStatus(escrowStatus);
  }, [escrowStatus]);

  useEffect(() => {
    if (!orderId) return undefined;

    const socket = getSocket();
    joinOrderRoom(orderId);

    const handleDeliveryUpdated = (payload) => {
      if (Number(payload?.orderId) !== Number(orderId)) return;
      if (payload.orderStatus) {
        setLiveStatus(payload.orderStatus);
      }
      if (payload.log) {
        const entry = {
          status: payload.log.status,
          timestamp: payload.log.timestamp,
          location: payload.log.location,
          notes: payload.log.notes,
          vehicle_number: payload.log.vehicle_number || '',
        };
        setLiveTimeline((prev) => {
          const exists = prev.some(
            (item) =>
              item.status === entry.status &&
              String(item.timestamp) === String(entry.timestamp)
          );
          return exists ? prev : [...prev, entry];
        });
      }
    };

    const handleEscrowUpdated = (payload) => {
      if (Number(payload?.orderId) !== Number(orderId)) return;
      if (payload.order_status) setLiveStatus(payload.order_status);
      if (payload.escrow_status) setLiveEscrowStatus(payload.escrow_status);
    };

    socket.on('delivery:updated', handleDeliveryUpdated);
    socket.on('escrow:updated', handleEscrowUpdated);

    return () => {
      socket.off('delivery:updated', handleDeliveryUpdated);
      socket.off('escrow:updated', handleEscrowUpdated);
      leaveOrderRoom(orderId);
    };
  }, [orderId]);

  const statusSteps = [
    { key: 'ORDER_CREATED', label: 'Order Created', icon: '📦' },
    { key: 'ESCROW_FUNDED', label: 'Escrow Funded', icon: '🛡️' },
    { key: 'IN_TRANSIT', label: 'In Transit', icon: '🚚' },
    { key: 'DELIVERED', label: 'Delivered', icon: '📬' },
    { key: 'COMPLETED', label: 'Payment Released', icon: '✅' },
  ];

  const getCurrentStepIndex = () => {
    if (liveStatus === 'COMPLETED' || liveEscrowStatus === 'RELEASED') return 4;
    if (liveStatus === 'DELIVERED') return 3;
    if (['DISPATCHED', 'IN_TRANSIT', 'OUT_FOR_DELIVERY'].includes(liveStatus)) return 2;
    if (['HELD', 'DISPUTED'].includes(liveEscrowStatus)) return 1;
    return 0;
  };

  const currentStepIndex = getCurrentStepIndex();

  return (
    <div className="bg-white rounded-lg shadow-md p-6">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold text-gray-800">Order & Delivery Progress</h2>
        {liveStatus === 'CANCELLED' && (
          <span className="px-3 py-1 bg-red-100 text-red-700 rounded-full text-xs font-bold">
            CANCELLED
          </span>
        )}
      </div>

      {/* 5-Stage Progress Stepper */}
      <div className="mb-8">
        <div className="flex justify-between items-start">
          {statusSteps.map((step, index) => (
            <div key={step.key} className="relative flex flex-col items-center flex-1">
              <div
                className={`z-10 w-12 h-12 rounded-full flex items-center justify-center text-xl mb-2 ${
                  index <= currentStepIndex
                    ? 'bg-primary-500 text-white'
                    : 'bg-gray-200 text-gray-400'
                }`}
              >
                {step.icon}
              </div>
              <span
                className={`text-xs sm:text-sm text-center px-1 ${
                  index <= currentStepIndex ? 'text-primary-700 font-semibold' : 'text-gray-500'
                }`}
              >
                {step.label}
              </span>
              {index < statusSteps.length - 1 && (
                <div
                  className={`h-1 ${
                    index < currentStepIndex ? 'bg-primary-500' : 'bg-gray-200'
                  }`}
                  style={{ position: 'absolute', top: '24px', left: '50%', width: '100%' }}
                />
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Timeline */}
      <div className="space-y-4">
        <h3 className="text-lg font-semibold text-gray-800 mb-4">Delivery Timeline</h3>
        {liveTimeline && liveTimeline.length > 0 ? (
          <div className="space-y-3">
            {liveTimeline.map((log, index) => (
              <div key={index} className="flex items-start border-l-4 border-primary-500 pl-4 py-2">
                <div className="flex-1">
                  <p className="font-semibold text-gray-800">{log.status}</p>
                  <p className="text-sm text-gray-600">
                    {log.location}
                    {log.vehicle_number ? ` • Vehicle: ${log.vehicle_number}` : ''}
                  </p>
                  {log.notes && <p className="text-sm text-gray-500 italic">{log.notes}</p>}
                  <p className="text-xs text-gray-400 mt-1">
                    {new Date(log.timestamp).toLocaleString()}
                  </p>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-gray-500 text-center py-4">No delivery updates yet</p>
        )}
      </div>
    </div>
  );
};

export default DeliveryTracker;
