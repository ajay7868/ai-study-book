import { useState, useEffect, useCallback } from 'react';
import { getBookmarks, toggleBookmark, deleteBookmark } from '../../api/bookmarkApi';
import { getNotes, createNote, updateNote, deleteNote } from '../../api/noteApi';
import { getHighlights, deleteHighlight } from '../../api/highlightApi';
import useFocusTrap from '../../hooks/useFocusTrap';
import toast from 'react-hot-toast';
import {
  FiBookmark,
  FiFileText,
  FiEdit3,
  FiTrash2,
  FiX,
  FiPlus,
} from 'react-icons/fi';

const TABS = [
  { id: 'bookmarks', label: 'Bookmarks', icon: FiBookmark },
  { id: 'notes', label: 'Notes', icon: FiFileText },
  { id: 'highlights', label: 'Highlights', icon: FiEdit3 },
];

const HIGHLIGHT_COLORS = {
  yellow: 'bg-yellow-200',
  green: 'bg-green-200',
  blue: 'bg-blue-200',
  pink: 'bg-pink-200',
  orange: 'bg-orange-200',
};

const StudySidebar = ({ bookId, currentPage, onPageJump, isOpen, onClose }) => {
  const focusTrapRef = useFocusTrap(isOpen);
  const [tab, setTab] = useState('bookmarks');
  const [bookmarks, setBookmarks] = useState([]);
  const [notes, setNotes] = useState([]);
  const [highlights, setHighlights] = useState([]);
  const [newNote, setNewNote] = useState('');
  const [editingNote, setEditingNote] = useState(null);
  const [editContent, setEditContent] = useState('');

  const fetchBookmarks = useCallback(async () => {
    try {
      const res = await getBookmarks(bookId);
      setBookmarks(res.data.data.bookmarks);
    } catch { /* silent */ }
  }, [bookId]);

  const fetchNotes = useCallback(async () => {
    try {
      const res = await getNotes(bookId);
      setNotes(res.data.data.notes);
    } catch { /* silent */ }
  }, [bookId]);

  const fetchHighlights = useCallback(async () => {
    try {
      const res = await getHighlights(bookId);
      setHighlights(res.data.data.highlights);
    } catch { /* silent */ }
  }, [bookId]);

  useEffect(() => {
    if (!isOpen) return;
    if (tab === 'bookmarks') fetchBookmarks();
    if (tab === 'notes') fetchNotes();
    if (tab === 'highlights') fetchHighlights();
  }, [isOpen, tab, fetchBookmarks, fetchNotes, fetchHighlights]);

  const handleToggleBookmark = async () => {
    try {
      await toggleBookmark(bookId, currentPage);
      fetchBookmarks();
      toast.success('Bookmark toggled');
    } catch {
      toast.error('Failed to toggle bookmark');
    }
  };

  const handleDeleteBookmark = async (id) => {
    try {
      await deleteBookmark(id);
      fetchBookmarks();
    } catch {
      toast.error('Failed to delete bookmark');
    }
  };

  const handleAddNote = async () => {
    if (!newNote.trim()) return;
    try {
      await createNote(bookId, { pageNumber: currentPage, content: newNote });
      setNewNote('');
      fetchNotes();
      toast.success('Note added');
    } catch {
      toast.error('Failed to add note');
    }
  };

  const handleUpdateNote = async (id) => {
    try {
      await updateNote(id, { content: editContent });
      setEditingNote(null);
      fetchNotes();
    } catch {
      toast.error('Failed to update note');
    }
  };

  const handleDeleteNote = async (id) => {
    try {
      await deleteNote(id);
      fetchNotes();
    } catch {
      toast.error('Failed to delete note');
    }
  };

  const handleDeleteHighlight = async (id) => {
    try {
      await deleteHighlight(id);
      fetchHighlights();
    } catch {
      toast.error('Failed to delete highlight');
    }
  };

  if (!isOpen) return null;

  const isCurrentPageBookmarked = bookmarks.some((b) => b.pageNumber === currentPage);

  return (
    <div
      ref={focusTrapRef}
      role="complementary"
      aria-label="Study tools"
      className="fixed right-0 top-0 bottom-0 w-full sm:w-80 bg-gray-900 border-l border-gray-700 z-50 flex flex-col shadow-2xl pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-700">
        <h3 className="text-white font-semibold text-sm" id="study-sidebar-title">Study Tools</h3>
        <button onClick={onClose} className="text-gray-400 hover:text-white p-1" aria-label="Close study tools">
          <FiX className="text-lg" />
        </button>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-gray-700" role="tablist" aria-label="Study tool tabs">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            role="tab"
            aria-selected={tab === id}
            aria-controls={`tabpanel-${id}`}
            id={`tab-${id}`}
            onClick={() => setTab(id)}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 text-xs font-medium transition-colors ${
              tab === id
                ? 'text-indigo-400 border-b-2 border-indigo-400'
                : 'text-gray-400 hover:text-gray-200'
            }`}
          >
            <Icon className="text-sm" /> {label}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-3" role="tabpanel" id={`tabpanel-${tab}`} aria-labelledby={`tab-${tab}`}>
        {/* Bookmarks tab */}
        {tab === 'bookmarks' && (
          <div className="space-y-2">
            <button
              onClick={handleToggleBookmark}
              className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium ${
                isCurrentPageBookmarked
                  ? 'bg-indigo-600 text-white'
                  : 'bg-gray-800 text-gray-300 hover:bg-gray-700'
              }`}
            >
              <FiBookmark />
              {isCurrentPageBookmarked ? 'Remove Bookmark (Page ' + currentPage + ')' : 'Bookmark Page ' + currentPage}
            </button>

            <div className="mt-3 space-y-1">
              {bookmarks.map((bm) => (
                <div
                  key={bm._id}
                  className="flex items-center justify-between px-3 py-2 bg-gray-800 rounded-lg group"
                >
                  <button
                    onClick={() => onPageJump(bm.pageNumber)}
                    className="text-gray-300 text-sm hover:text-white flex-1 text-left"
                  >
                    {bm.label || `Page ${bm.pageNumber}`}
                    <span className="text-gray-500 text-xs ml-2">p.{bm.pageNumber}</span>
                  </button>
                  <button
                    onClick={() => handleDeleteBookmark(bm._id)}
                    className="text-gray-500 hover:text-red-400 opacity-0 group-hover:opacity-100 p-1"
                  >
                    <FiTrash2 className="text-xs" />
                  </button>
                </div>
              ))}
              {bookmarks.length === 0 && (
                <p className="text-gray-500 text-xs text-center py-4">No bookmarks yet</p>
              )}
            </div>
          </div>
        )}

        {/* Notes tab */}
        {tab === 'notes' && (
          <div className="space-y-3">
            <div className="flex gap-2">
              <input
                type="text"
                value={newNote}
                onChange={(e) => setNewNote(e.target.value)}
                placeholder={`Add note for page ${currentPage}...`}
                className="flex-1 px-3 py-2 bg-gray-800 border border-gray-600 rounded-lg text-white text-sm placeholder-gray-500"
                onKeyDown={(e) => e.key === 'Enter' && handleAddNote()}
              />
              <button
                onClick={handleAddNote}
                disabled={!newNote.trim()}
                className="px-3 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50"
              >
                <FiPlus />
              </button>
            </div>

            <div className="space-y-2">
              {notes.map((note) => (
                <div key={note._id} className="bg-gray-800 rounded-lg p-3 group">
                  <div className="flex items-center justify-between mb-1">
                    <button
                      onClick={() => onPageJump(note.pageNumber)}
                      className="text-indigo-400 text-xs hover:text-indigo-300"
                    >
                      Page {note.pageNumber}
                    </button>
                    <div className="flex gap-1 opacity-0 group-hover:opacity-100">
                      <button
                        onClick={() => { setEditingNote(note._id); setEditContent(note.content); }}
                        className="text-gray-400 hover:text-white p-1"
                      >
                        <FiEdit3 className="text-xs" />
                      </button>
                      <button
                        onClick={() => handleDeleteNote(note._id)}
                        className="text-gray-400 hover:text-red-400 p-1"
                      >
                        <FiTrash2 className="text-xs" />
                      </button>
                    </div>
                  </div>
                  {editingNote === note._id ? (
                    <div className="flex gap-2">
                      <input
                        value={editContent}
                        onChange={(e) => setEditContent(e.target.value)}
                        className="flex-1 px-2 py-1 bg-gray-700 border border-gray-600 rounded text-white text-sm"
                        onKeyDown={(e) => e.key === 'Enter' && handleUpdateNote(note._id)}
                      />
                      <button
                        onClick={() => handleUpdateNote(note._id)}
                        className="text-green-400 text-xs px-2"
                      >
                        Save
                      </button>
                    </div>
                  ) : (
                    <p className="text-gray-300 text-sm">{note.content}</p>
                  )}
                </div>
              ))}
              {notes.length === 0 && (
                <p className="text-gray-500 text-xs text-center py-4">No notes yet</p>
              )}
            </div>
          </div>
        )}

        {/* Highlights tab */}
        {tab === 'highlights' && (
          <div className="space-y-2">
            <p className="text-gray-500 text-xs mb-2">
              Drag on the page to create highlights
            </p>
            {highlights.map((hl) => (
              <div key={hl._id} className="bg-gray-800 rounded-lg p-3 group">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className={`w-4 h-4 rounded ${HIGHLIGHT_COLORS[hl.color]}`} />
                    <button
                      onClick={() => onPageJump(hl.pageNumber)}
                      className="text-indigo-400 text-xs hover:text-indigo-300"
                    >
                      Page {hl.pageNumber}
                    </button>
                  </div>
                  <button
                    onClick={() => handleDeleteHighlight(hl._id)}
                    className="text-gray-400 hover:text-red-400 opacity-0 group-hover:opacity-100 p-1"
                  >
                    <FiTrash2 className="text-xs" />
                  </button>
                </div>
                {hl.note && <p className="text-gray-400 text-xs mt-1 ml-6">{hl.note}</p>}
              </div>
            ))}
            {highlights.length === 0 && (
              <p className="text-gray-500 text-xs text-center py-4">No highlights yet</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default StudySidebar;
