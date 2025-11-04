const DeliveryTracker = ({ timeline, orderStatus }) => {
  const statusSteps = [
    { key: 'pending', label: 'Order Placed', icon: '📦' },
    { key: 'in_transit', label: 'In Transit', icon: '🚚' },
    { key: 'delivered', label: 'Delivered', icon: '✅' },
  ];

  const getCurrentStepIndex = () => {
    const index = statusSteps.findIndex((step) => step.key === orderStatus);
    return index >= 0 ? index : 0;
  };

  const currentStepIndex = getCurrentStepIndex();

  return (
    <div className="bg-white rounded-lg shadow-md p-6">
      <h2 className="text-2xl font-bold text-gray-800 mb-6">Delivery Tracking</h2>

      {/* Progress Bar */}
      <div className="mb-8">
        <div className="flex justify-between items-center">
          {statusSteps.map((step, index) => (
            <div key={step.key} className="flex flex-col items-center flex-1">
              <div
                className={`w-12 h-12 rounded-full flex items-center justify-center text-2xl mb-2 ${
                  index <= currentStepIndex
                    ? 'bg-primary-500 text-white'
                    : 'bg-gray-200 text-gray-400'
                }`}
              >
                {step.icon}
              </div>
              <span
                className={`text-sm text-center ${
                  index <= currentStepIndex ? 'text-primary-700 font-semibold' : 'text-gray-500'
                }`}
              >
                {step.label}
              </span>
              {index < statusSteps.length - 1 && (
                <div
                  className={`h-1 w-full mt-2 ${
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
        {timeline && timeline.length > 0 ? (
          <div className="space-y-3">
            {timeline.map((log, index) => (
              <div key={index} className="flex items-start border-l-4 border-primary-500 pl-4 py-2">
                <div className="flex-1">
                  <p className="font-semibold text-gray-800">{log.status}</p>
                  <p className="text-sm text-gray-600">{log.location}</p>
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
