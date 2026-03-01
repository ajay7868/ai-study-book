import BookCard from './BookCard';

const BookGrid = ({ books }) => {
  if (!books || books.length === 0) {
    return (
      <div className="text-center py-16 text-gray-500">
        <p className="text-lg">No books found</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
      {books.map((book) => (
        <BookCard key={book._id} book={book} />
      ))}
    </div>
  );
};

export default BookGrid;
