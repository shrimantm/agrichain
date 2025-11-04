import { useState, useEffect } from 'react';
import { productsAPI } from '../services/api';

const APIDebugger = () => {
  const [debugInfo, setDebugInfo] = useState('');
  const [loading, setLoading] = useState(false);

  const testAPI = async () => {
    setLoading(true);
    setDebugInfo('🔄 Starting API test...\n');
    
    try {
      // Test 1: Direct fetch
      const directResponse = await fetch('http://localhost:5000/api/products');
      const directData = await directResponse.json();
      
      setDebugInfo(prev => prev + `✅ Direct fetch successful\n`);
      setDebugInfo(prev => prev + `📦 Response: ${JSON.stringify(directData, null, 2)}\n\n`);
      
      // Test 2: Using productsAPI
      const apiResponse = await productsAPI.getAll();
      setDebugInfo(prev => prev + `✅ ProductsAPI call successful\n`);
      setDebugInfo(prev => prev + `📦 API Response: ${JSON.stringify(apiResponse, null, 2)}\n\n`);
      
      // Test 3: Check data structure
      setDebugInfo(prev => prev + `🔍 API Response type: ${typeof apiResponse}\n`);
      setDebugInfo(prev => prev + `🔍 Has .data property: ${!!apiResponse.data}\n`);
      setDebugInfo(prev => prev + `🔍 Data array length: ${apiResponse.data?.length || 0}\n`);
      
      if (apiResponse.data && Array.isArray(apiResponse.data)) {
        setDebugInfo(prev => prev + `🔍 First product: ${JSON.stringify(apiResponse.data[0] || {}, null, 2)}\n`);
      }
      
    } catch (error) {
      setDebugInfo(prev => prev + `❌ Error: ${error.message}\n`);
      setDebugInfo(prev => prev + `❌ Stack: ${error.stack}\n`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed top-4 right-4 w-96 bg-white border-2 border-blue-500 rounded p-4 shadow-lg z-50 max-h-96 overflow-auto">
      <h3 className="font-bold mb-2">🐛 API Debugger</h3>
      
      <button 
        onClick={testAPI} 
        disabled={loading}
        className="bg-blue-500 text-white px-3 py-1 rounded mb-2 disabled:opacity-50"
      >
        {loading ? '⏳ Testing...' : '🧪 Test API'}
      </button>
      
      <pre className="text-xs bg-gray-100 p-2 rounded overflow-auto max-h-64">
        {debugInfo || 'Click "Test API" to start debugging...'}
      </pre>
      
      <button 
        onClick={() => setDebugInfo('')}
        className="bg-gray-500 text-white px-2 py-1 rounded text-xs mt-2"
      >
        Clear
      </button>
    </div>
  );
};

export default APIDebugger;