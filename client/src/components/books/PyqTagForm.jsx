import { useState } from 'react';
import toast from 'react-hot-toast';

const fieldClass = 'w-20 rounded-lg border border-gray-300 px-2 py-1.5 text-sm text-gray-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600';

export default function PyqTagForm({ bookId, onTag }) {
  const [pageNumber, setPageNumber] = useState('');
  const [year, setYear] = useState('');
  const [label, setLabel] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    try {
      await onTag(bookId, {
        pageNumber: Number(pageNumber),
        year: Number(year),
        label: label.trim(),
      });
      setLabel('');
      toast.success('Tag saved');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not save tag');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="mt-2 flex flex-wrap items-end gap-2">
      <label className="text-xs text-gray-600">
        Page
        <input
          type="number"
          min={1}
          required
          value={pageNumber}
          onChange={(event) => setPageNumber(event.target.value)}
          className={`mt-1 block ${fieldClass}`}
        />
      </label>
      <label className="text-xs text-gray-600">
        Year
        <input
          type="number"
          min={1990}
          max={2100}
          required
          value={year}
          onChange={(event) => setYear(event.target.value)}
          className={`mt-1 block ${fieldClass}`}
        />
      </label>
      <label className="text-xs text-gray-600">
        Label
        <input
          type="text"
          required
          maxLength={40}
          value={label}
          onChange={(event) => setLabel(event.target.value)}
          placeholder="Q12"
          className={`mt-1 block w-24 ${fieldClass}`}
        />
      </label>
      <button
        type="submit"
        disabled={busy}
        className="min-h-[36px] px-3 rounded-lg bg-indigo-600 text-white text-xs font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-700 disabled:opacity-60"
      >
        {busy ? 'Saving…' : 'Tag PYQ'}
      </button>
    </form>
  );
}
