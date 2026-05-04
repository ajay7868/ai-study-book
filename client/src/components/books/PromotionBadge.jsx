import { useState, useEffect } from 'react';
import api from '../../api/axiosInstance';
import { FiTag } from 'react-icons/fi';

const PromotionBadge = ({ bookId, originalPrice: _originalPrice }) => {
  const [promotion, setPromotion] = useState(null);

  useEffect(() => {
    if (!bookId) return;
    api.get(`/promotions/book/${bookId}`)
      .then((res) => {
        if (res.data.data.promotion) {
          setPromotion(res.data.data.promotion);
        }
      })
      .catch(() => {});
  }, [bookId]);

  if (!promotion) return null;

  const daysLeft = Math.max(0, Math.ceil((new Date(promotion.endDate) - Date.now()) / (1000 * 60 * 60 * 24)));

  return (
    <div className="inline-flex items-center gap-1.5">
      <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-red-100 text-red-700 text-[10px] font-bold rounded-full">
        <FiTag className="text-[9px]" />
        {promotion.type === 'percentage' ? `${promotion.value}% OFF` : `Rs ${promotion.value} OFF`}
      </span>
      {promotion.title && (
        <span className="text-[10px] text-red-600 font-medium">{promotion.title}</span>
      )}
      {daysLeft > 0 && daysLeft <= 7 && (
        <span className="text-[9px] text-gray-500">ends in {daysLeft}d</span>
      )}
    </div>
  );
};

export default PromotionBadge;
