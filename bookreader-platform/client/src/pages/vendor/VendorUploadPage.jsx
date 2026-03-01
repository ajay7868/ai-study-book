import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { uploadVendorBook } from '../../api/vendorApi';
import BookForm from '../../components/admin/BookForm';
import toast from 'react-hot-toast';

const VendorUploadPage = () => {
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (formData) => {
    setLoading(true);
    try {
      await uploadVendorBook(formData);
      toast.success('Book uploaded! Pending admin approval.');
      navigate('/vendor/books');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Upload failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-900 mb-2">Upload Book</h1>
      <p className="text-sm text-gray-500 mb-6">Your book will be reviewed before going live. You earn 70% on every sale.</p>
      <BookForm onSubmit={handleSubmit} loading={loading} />
    </div>
  );
};

export default VendorUploadPage;
