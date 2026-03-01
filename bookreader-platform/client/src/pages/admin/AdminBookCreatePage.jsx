import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { createBook } from '../../api/bookApi';
import BookForm from '../../components/admin/BookForm';
import toast from 'react-hot-toast';

const AdminBookCreatePage = () => {
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (formData) => {
    setLoading(true);
    try {
      await createBook(formData);
      toast.success('Book created successfully');
      navigate('/admin/books');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create book');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-900 mb-6">Add New Book</h1>
      <BookForm onSubmit={handleSubmit} loading={loading} />
    </div>
  );
};

export default AdminBookCreatePage;
