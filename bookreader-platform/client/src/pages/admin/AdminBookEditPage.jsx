import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { getBookById, updateBook } from '../../api/bookApi';
import BookForm from '../../components/admin/BookForm';
import Loader from '../../components/common/Loader';
import toast from 'react-hot-toast';

const AdminBookEditPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [book, setBook] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const fetchBook = async () => {
      try {
        const res = await getBookById(id);
        const b = res.data.data.book;
        setBook({
          title: b.title,
          author: b.author,
          description: b.description,
          category: b.category?._id || '',
          isFree: b.isFree ? 'true' : 'false',
          price: String(b.price),
          previewPages: String(b.previewPages),
        });
      } catch {
        navigate('/admin/books');
      } finally {
        setLoading(false);
      }
    };
    fetchBook();
  }, [id, navigate]);

  const handleSubmit = async (formData) => {
    setSaving(true);
    try {
      await updateBook(id, formData);
      toast.success('Book updated');
      navigate('/admin/books');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <Loader />;

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-900 mb-6">Edit Book</h1>
      <BookForm initialData={book} onSubmit={handleSubmit} loading={saving} />
    </div>
  );
};

export default AdminBookEditPage;
