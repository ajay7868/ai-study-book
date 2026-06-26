import { useState, useEffect } from 'react';
import { getCategories } from '../../api/categoryApi';
import toast from 'react-hot-toast';
import {
  FiBook, FiUser, FiInfo, FiTag, FiDollarSign, FiClock,
  FiFileText, FiUploadCloud, FiImage, FiX,
} from 'react-icons/fi';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5001/api';
const BASE_URL = API_URL.replace('/api', '');

const BookForm = ({ initialData, onSubmit, loading }) => {
  const [categories, setCategories] = useState([]);
  const [form, setForm] = useState({
    title: '',
    author: '',
    description: '',
    category: '',
    isFree: 'false',
    price: '',
    previewPages: '5',
  });

  const [pdfFile, setPdfFile] = useState(null);
  const [coverImage, setCoverImage] = useState(null);
  const [coverPreview, setCoverPreview] = useState(null);

  useEffect(() => {
    getCategories()
      .then((res) => setCategories(res.data.data.categories))
      .catch(() => toast.error('Failed to load categories'));
  }, []);

  useEffect(() => {
    if (initialData) {
      setForm({
        title: initialData.title || '',
        author: initialData.author || '',
        description: initialData.description || '',
        category: initialData.category?._id || initialData.category || '',
        isFree: String(initialData.isFree ?? 'false'),
        price: initialData.price ? (initialData.price / 100).toString() : '',
        previewPages: String(initialData.previewPages || '5'),
      });
      if (initialData.coverImage) {
        setCoverPreview(`${BASE_URL}/uploads/${initialData.coverImage}`);
      }
    }
  }, [initialData]);

  // Handle Cover preview creation
  useEffect(() => {
    if (!coverImage) return undefined;
    const objectUrl = URL.createObjectURL(coverImage);
    setCoverPreview(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [coverImage]);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    const formData = new FormData();
    formData.append('title', form.title);
    formData.append('author', form.author);
    formData.append('description', form.description);
    formData.append('category', form.category);
    formData.append('isFree', form.isFree);

    // Convert price to Paise (e.g. Rs 299 -> 29900 paise)
    const rawPrice = form.isFree === 'true' ? 0 : parseFloat(form.price) || 0;
    const priceInPaise = Math.round(rawPrice * 100);
    formData.append('price', String(priceInPaise));

    formData.append('previewPages', form.previewPages);

    if (pdfFile) formData.append('pdfFile', pdfFile);
    if (coverImage) formData.append('coverImage', coverImage);

    onSubmit(formData);
  };

  return (
    <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-6 max-w-5xl">
      {/* LEFT PANEL: Metadata */}
      <div className="lg:col-span-7 bg-white border border-gray-150 rounded-2xl p-6 shadow-sm space-y-5">
        <h2 className="text-xs font-bold text-gray-400 uppercase tracking-widest flex items-center gap-1.5 pb-2 border-b border-gray-100">
          <FiInfo /> Book Information
        </h2>

        <div>
          <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">Document Title *</label>
          <div className="relative">
            <FiBook className="absolute left-3.5 top-3.5 text-gray-400 text-sm" />
            <input
              type="text"
              name="title"
              value={form.title}
              onChange={handleChange}
              required
              placeholder="e.g. Introduction to Electrodynamics"
              className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all text-xs font-semibold"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">Author / Creator Name *</label>
          <div className="relative">
            <FiUser className="absolute left-3.5 top-3.5 text-gray-400 text-sm" />
            <input
              type="text"
              name="author"
              value={form.author}
              onChange={handleChange}
              required
              placeholder="e.g. David J. Griffiths"
              className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all text-xs font-semibold"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">Category *</label>
          <div className="relative">
            <FiTag className="absolute left-3.5 top-3.5 text-gray-400 text-sm z-10" />
            <select
              name="category"
              value={form.category}
              onChange={handleChange}
              required
              className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-gray-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all text-xs font-semibold"
            >
              <option value="">Select Category</option>
              {categories.map((cat) => (
                <option key={cat._id} value={cat._id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">Catalog Description</label>
          <textarea
            name="description"
            value={form.description}
            onChange={handleChange}
            rows={5}
            placeholder="Provide a brief summary of the book content, key topics, or recommended chapters..."
            className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all text-xs font-medium"
          />
        </div>
      </div>

      {/* RIGHT PANEL: Pricing & File Attachments */}
      <div className="lg:col-span-5 space-y-6">
        {/* Pricing Block */}
        <div className="bg-white border border-gray-150 rounded-2xl p-6 shadow-sm space-y-4">
          <h2 className="text-xs font-bold text-gray-400 uppercase tracking-widest flex items-center gap-1.5 pb-2 border-b border-gray-100">
            <FiDollarSign /> Pricing & Previews
          </h2>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">Pricing Model</label>
              <select
                name="isFree"
                value={form.isFree}
                onChange={handleChange}
                className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-gray-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all text-xs font-semibold"
              >
                <option value="false">Paid</option>
                <option value="true">Free</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">Preview Pages</label>
              <div className="relative">
                <FiClock className="absolute left-3.5 top-3.5 text-gray-400 text-sm" />
                <input
                  type="number"
                  name="previewPages"
                  value={form.previewPages}
                  onChange={handleChange}
                  min="1"
                  max="50"
                  className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all text-xs font-semibold"
                />
              </div>
            </div>
          </div>

          {form.isFree === 'false' && (
            <div className="animate-fade-in">
              <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">Price (INR / Rupees) *</label>
              <div className="relative">
                <span className="absolute left-3.5 top-3.5 text-gray-500 text-sm font-bold">₹</span>
                <input
                  type="number"
                  name="price"
                  value={form.price}
                  onChange={handleChange}
                  required
                  min="1"
                  step="0.01"
                  placeholder="e.g. 299 or 49.50"
                  className="w-full pl-8 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all text-xs font-semibold"
                />
              </div>
              <p className="text-[10px] text-gray-400 mt-1">Entering price in normal Rupees. Will be stored accurately as Paise.</p>
            </div>
          )}
        </div>

        {/* Files Block */}
        <div className="bg-white border border-gray-150 rounded-2xl p-6 shadow-sm space-y-4">
          <h2 className="text-xs font-bold text-gray-400 uppercase tracking-widest flex items-center gap-1.5 pb-2 border-b border-gray-100">
            <FiFileText /> Upload Assets
          </h2>

          {/* PDF Uploader */}
          <div>
            <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
              PDF Document {!initialData && '*'}
            </label>
            <div className="relative border-2 border-dashed border-gray-200 hover:border-indigo-500/60 rounded-2xl p-4 transition-all duration-300 flex flex-col items-center justify-center bg-gray-50 group">
              <input
                type="file"
                accept="application/pdf"
                onChange={(e) => setPdfFile(e.target.files[0])}
                required={!initialData}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
              />
              <FiUploadCloud className="text-2xl text-gray-400 group-hover:text-indigo-500 transition-colors mb-2" />
              {pdfFile ? (
                <div className="text-center">
                  <p className="text-xs font-bold text-gray-800 max-w-[220px] truncate">{pdfFile.name}</p>
                  <p className="text-[10px] text-gray-400 mt-0.5">{(pdfFile.size / 1024 / 1024).toFixed(2)} MB</p>
                </div>
              ) : (
                <div className="text-center">
                  <p className="text-xs font-bold text-gray-600">Select or drop PDF file</p>
                  <p className="text-[10px] text-gray-400 mt-0.5">Must be a valid PDF document</p>
                </div>
              )}
            </div>
          </div>

          {/* Cover Art Uploader */}
          <div>
            <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">Cover Image Art</label>
            <div className="relative border-2 border-dashed border-gray-200 hover:border-indigo-500/60 rounded-2xl p-4 transition-all duration-300 flex flex-col items-center justify-center bg-gray-50 group">
              <input
                type="file"
                accept="image/*"
                onChange={(e) => setCoverImage(e.target.files[0])}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
              />

              {coverPreview ? (
                <div className="flex items-center gap-3 w-full relative z-20">
                  <img src={coverPreview} alt="Cover preview" className="w-12 h-16 object-cover rounded border border-gray-200 shadow-sm shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-gray-800 truncate max-w-[150px]">
                      {coverImage ? coverImage.name : 'Current Cover Image'}
                    </p>
                    <p className="text-[10px] text-indigo-500 mt-0.5">Click or drag to replace cover</p>
                  </div>
                </div>
              ) : (
                <>
                  <FiImage className="text-2xl text-gray-400 group-hover:text-indigo-500 transition-colors mb-2" />
                  <div className="text-center">
                    <p className="text-xs font-bold text-gray-600">Select or drop Cover Image</p>
                    <p className="text-[10px] text-gray-400 mt-0.5">Supported formats: JPG, PNG, WEBP</p>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Submit */}
        <button
          type="submit"
          disabled={loading}
          className="w-full py-3 bg-gradient-to-r from-indigo-500 to-indigo-600 hover:from-indigo-600 hover:to-indigo-700 text-white font-bold rounded-xl transition-all shadow-lg shadow-indigo-950/50 flex items-center justify-center gap-2 text-sm disabled:opacity-50"
        >
          {loading ? 'Processing...' : initialData ? 'Update Book' : 'Publish Book'}
        </button>
      </div>
    </form>
  );
};

export default BookForm;
