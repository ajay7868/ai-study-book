import { useState } from 'react';
import { FiHeart } from 'react-icons/fi';
import { FaHeart } from 'react-icons/fa';
import { toggleFavorite } from '../../api/favoriteApi';
import { useAuth } from '../../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';

const FavoriteButton = ({ bookId, isFavorited: initialState, onToggle }) => {
  const [favorited, setFavorited] = useState(initialState);
  const [loading, setLoading] = useState(false);
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const handleToggle = async (e) => {
    e.preventDefault();
    e.stopPropagation();

    if (!isAuthenticated) {
      navigate('/login');
      return;
    }

    setLoading(true);
    try {
      const res = await toggleFavorite(bookId);
      const newState = res.data.data.isFavorited;
      setFavorited(newState);
      toast.success(newState ? 'Added to favorites' : 'Removed from favorites');
      onToggle?.(newState);
    } catch {
      toast.error('Failed to update favorite');
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      onClick={handleToggle}
      disabled={loading}
      className={`p-2 rounded-full transition-colors ${
        favorited
          ? 'text-red-500 hover:text-red-600'
          : 'text-gray-400 hover:text-red-500'
      }`}
      title={favorited ? 'Remove from favorites' : 'Add to favorites'}
    >
      {favorited ? <FaHeart className="text-xl" /> : <FiHeart className="text-xl" />}
    </button>
  );
};

export default FavoriteButton;
