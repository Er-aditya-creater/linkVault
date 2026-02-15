import { useEffect, useState } from 'react';
import axios from 'axios';
import { Trash2, Eye, Clock, FileText, Download } from 'lucide-react';

const Dashboard = () => {
  const [uploads, setUploads] = useState([]);

  useEffect(() => {
    const fetchUploads = async () => {
      const token = localStorage.getItem('token');
      if (!token) return;
      try {
        const res = await axios.get('http://localhost:3000/api/user/uploads', {
          headers: { Authorization: `Bearer ${token}` }
        });
        setUploads(res.data);
      } catch (err) { console.error(err); }
    };
    fetchUploads();
  }, []);

  // NEW: Function to handle deletion directly
  const handleDelete = async (id, token) => {
    if (!confirm("Are you sure you want to delete this file permanently?")) return;

    try {
        // We construct the URL manually here because the DB only stores the token
        const deleteUrl = `http://localhost:3000/api/delete/${id}/${token}`;
        
        await axios.get(deleteUrl); // Trigger the server deletion
        
        // Remove the item from the list instantly
        setUploads(uploads.filter(file => file.id !== id));
    } catch (err) {
        alert("Delete failed or file already deleted.");
    }
  };

  return (
    <div className="min-h-screen bg-gray-900 p-4 pt-24 text-white">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-3xl font-bold mb-6">My Vault</h1>
        
        <div className="grid gap-4">
          {uploads.length === 0 ? (
            <p className="text-gray-500 text-center py-10">No active uploads found.</p>
          ) : (
            uploads.map(file => (
              <div key={file.id} className="bg-gray-800 p-4 rounded-lg border border-gray-700 flex items-center justify-between hover:border-blue-500/50 transition">
                
                {/* File Info */}
                <div className="flex items-center gap-4">
                  <div className="p-3 bg-gray-700 rounded text-blue-400">
                      {file.type === 'text' ? <FileText size={24}/> : <Download size={24}/>}
                  </div>
                  <div>
                      <p className="font-semibold text-lg">{file.originalName || 'Secure Text Note'}</p>
                      <div className="text-xs text-gray-400 flex flex-col sm:flex-row sm:gap-4 mt-1">
                          <span className="flex items-center gap-1">
                            <Clock size={12}/> Expires: {new Date(file.expiresAt).toLocaleString()}
                          </span>
                          <span className="flex items-center gap-1">
                            <Eye size={12}/> Views: {file.views} {file.maxViews ? `/ ${file.maxViews}` : ''}
                          </span>
                      </div>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex gap-2">
                  <a 
                    href={`/view/${file.id}`} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="p-2 bg-gray-700 hover:bg-blue-600 rounded text-white transition"
                    title="View File"
                  >
                    <Eye size={18}/>
                  </a>
                  
                  {/* FIXED: Now a real button that calls handleDelete */}
                  <button 
                    onClick={() => handleDelete(file.id, file.deleteToken)}
                    className="p-2 bg-gray-700 hover:bg-red-600 rounded text-red-400 hover:text-white transition"
                    title="Delete Permanently"
                  >
                    <Trash2 size={18}/>
                  </button>
                </div>

              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export default Dashboard;