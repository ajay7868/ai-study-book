import { useState, useEffect } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { getBookReaderInfo } from '../api/readerApi';
import { getProgress } from '../api/progressApi';
import { useAuth } from '../context/AuthContext';
import { ReaderPreferencesProvider } from '../context/ReaderPreferencesContext';
import PdfReader from '../components/reader/PdfReader';
import Loader from '../components/common/Loader';

const ReaderPage = () => {
  const { bookSlug } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const [readerInfo, setReaderInfo] = useState(null);
  const [realBookId, setRealBookId] = useState(null);
  const requestedOnLoad = parseInt(searchParams.get('page'), 10);
  const [initialPage, setInitialPage] = useState(
    Number.isInteger(requestedOnLoad) && requestedOnLoad > 0 ? requestedOnLoad : 1
  );
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchInfo = async () => {
      try {
        const infoRes = await getBookReaderInfo(bookSlug);
        const data = infoRes.data.data;
        setReaderInfo(data);
        setRealBookId(data.bookId || bookSlug);

        const requestedPage = parseInt(searchParams.get('page'), 10);
        if (Number.isInteger(requestedPage) && requestedPage > 0) {
          setInitialPage(requestedPage);
        } else if (isAuthenticated && data.bookId) {
          try {
            const progressRes = await getProgress(data.bookId);
            const { lastPageRead } = progressRes.data.data.progress;
            if (lastPageRead > 0) setInitialPage(lastPageRead);
          } catch {
            // No progress saved yet
          }
        }
      } catch {
        navigate('/books');
      } finally {
        setLoading(false);
      }
    };
    fetchInfo();
  }, [bookSlug, navigate, isAuthenticated, searchParams]);

  if (loading) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-gray-50 dark:bg-gray-950">
        <Loader className="min-h-0" />
      </div>
    );
  }
  if (!readerInfo) return null;

  return (
    <ReaderPreferencesProvider>
      <PdfReader
        bookId={realBookId}
        bookSlug={bookSlug}
        readerInfo={readerInfo}
        initialPage={initialPage}
        onPurchaseRequired={() => navigate(`/books/${bookSlug}`)}
      />
    </ReaderPreferencesProvider>
  );
};

export default ReaderPage;
