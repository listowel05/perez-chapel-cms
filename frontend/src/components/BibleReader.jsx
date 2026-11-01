import { useEffect, useMemo, useState, useRef } from "react";
import Sidebar from "../components/Sidebar";
import FloatingAI from "../components/FloatingAI";

const API_BASE = "https://bible.helloao.org/api";

export default function BibleReader() {
  const [translations, setTranslations] = useState([]);
  const [translation, setTranslation] = useState("BSB");
  const [books, setBooks] = useState([]);
  const [selectedBook, setSelectedBook] = useState(null);
  const [selectedChapter, setSelectedChapter] = useState(null);
  const [chapterData, setChapterData] = useState(null);
  const [loadingBooks, setLoadingBooks] = useState(true);
  const [loadingChapter, setLoadingChapter] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  
  const [fontSize, setFontSize] = useState(15);
  const [expandedTestament, setExpandedTestament] = useState("Old Testament");

  // 🛡️ THE FIX: Synchronous state initialization totally bypasses the split-second render trap!
  const [isPublicView, setIsPublicView] = useState(() => !localStorage.getItem('kht_token'));

  const readerRef = useRef(null);
  
  useEffect(() => {
    let ignore = false;

    async function loadTranslations() {
      try {
        const response = await fetch(`${API_BASE}/available_translations.json`);
        if (!response.ok) throw new Error("Could not load Bible translations.");
        const data = await response.json();
        if (ignore) return;

        const english = (data.translations || []).filter(
          (item) => item.language === "eng" && item.numberOfBooks >= 66
        );
        setTranslations(english);

        const preferred = english.find((item) => item.id === "BSB") || english[0];
        if (preferred) setTranslation(preferred.id);
      } catch {
        if (!ignore) setError("Unable to load translations. Please refresh and try again.");
      }
    }

    loadTranslations();
    return () => { ignore = true; };
  }, []);

  useEffect(() => {
    let ignore = false;

    async function loadBooks() {
      setLoadingBooks(true);
      setError("");
      setBooks([]);
      setSelectedBook(null);
      setSelectedChapter(null);
      setChapterData(null);

      try {
        const response = await fetch(`${API_BASE}/${encodeURIComponent(translation)}/books.json`);
        if (!response.ok) throw new Error("Could not load the Bible book list.");
        const data = await response.json();
        if (ignore) return;

        const standardBooks = (data.books || [])
          .filter((book) => !book.isApocryphal && book.order <= 66)
          .sort((a, b) => a.order - b.order);

        setBooks(standardBooks);
      } catch {
        if (!ignore) setError("Unable to load Bible books. Check your connection and try again.");
      } finally {
        if (!ignore) setLoadingBooks(false);
      }
    }

    if (translation) loadBooks();
    return () => { ignore = true; };
  }, [translation]);

  const oldTestament = useMemo(() => books.filter((book) => book.order <= 39), [books]);
  const newTestament = useMemo(() => books.filter((book) => book.order >= 40 && book.order <= 66), [books]);

  const filteredBooks = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return null;
    return books.filter((book) => book.commonName.toLowerCase().includes(query));
  }, [books, search]);

  async function openChapter(book, chapterNumber) {
    setSelectedBook(book);
    setSelectedChapter(chapterNumber);
    setChapterData(null);
    setLoadingChapter(true);
    setError("");

    try {
      const url = `${API_BASE}/${encodeURIComponent(translation)}/${encodeURIComponent(book.id)}/${chapterNumber}.simple.json`;
      const response = await fetch(url);
      if (!response.ok) throw new Error("Could not load this chapter.");
      const data = await response.json();
      setChapterData(data);
      
      if (window.innerWidth < 1024 && readerRef.current) {
         setTimeout(() => {
            readerRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
         }, 150);
      }

    } catch {
      setError("Unable to load this chapter. Please try again.");
    } finally {
      setLoadingChapter(false);
    }
  }

  function moveChapter(direction) {
    if (!selectedBook || !selectedChapter) return;

    const nextChapter = selectedChapter + direction;
    if (nextChapter >= 1 && nextChapter <= selectedBook.numberOfChapters) {
      openChapter(selectedBook, nextChapter);
      return;
    }

    const currentIndex = books.findIndex((book) => book.id === selectedBook.id);
    const nextBook = books[currentIndex + direction];
    if (!nextBook) return;

    const chapterToOpen = direction > 0 ? 1 : nextBook.numberOfChapters;
    openChapter(nextBook, chapterToOpen);
  }

  const verses = chapterData?.chapter?.content?.filter((item) => item.type === "verse") || [];
  const translationName = translations.find((item) => item.id === translation)?.englishName || translation;

  const aiContext = {
    pageTitle: "Digital Bible Reader",
    currentTranslation: translationName,
    currentBook: selectedBook?.commonName || "None selected",
    currentChapter: selectedChapter || "None selected",
    chapterText: verses.length > 0 ? verses.map(v => `[${v.number}] ${v.text}`).join(' ') : "No text loaded.",
    aiDirectives: [
       "You possess full theological knowledge of the entire Bible.",
       "You can quote, explain, and cross-reference any book, chapter, or verse across the scriptures, regardless of what the user currently has open on their screen.",
       "Provide deep spiritual insights, historical context, and possible solutions based on biblical wisdom."
    ]
  };

  function renderBookList(bookList) {
    return bookList.map((book) => {
      const isSelected = selectedBook?.id === book.id;
      return (
        <div key={book.id} className="border-b border-slate-100 last:border-0">
          <button
            type="button"
            onClick={() => {
              setSelectedBook(book);
              setSelectedChapter(null);
              setChapterData(null);
              setExpandedTestament(book.order <= 39 ? "Old Testament" : "New Testament");
            }}
            className={`flex w-full items-center justify-between rounded-lg px-2 py-2 text-left transition ${
              isSelected ? "bg-indigo-50 text-indigo-900" : "text-slate-700 hover:bg-slate-100"
            }`}
          >
            <span className="font-medium text-xs">{book.commonName}</span>
            <span className="flex items-center gap-1.5 text-[10px] text-slate-400">
              {book.numberOfChapters} chaps
              <span className="text-sm">{isSelected ? "▼" : "▶"}</span>
            </span>
          </button>

          {isSelected && (
            <div className="grid grid-cols-5 md:grid-cols-7 gap-1.5 px-2 pb-2 pt-1">
              {Array.from({ length: book.numberOfChapters }, (_, index) => index + 1).map((chapter) => (
                <button
                  key={chapter}
                  type="button"
                  onClick={() => openChapter(book, chapter)}
                  className={`rounded border px-1 py-1.5 text-[10px] font-bold transition ${
                    selectedBook?.id === book.id && selectedChapter === chapter
                      ? "border-indigo-600 bg-indigo-600 text-white shadow-sm"
                      : "border-slate-200 bg-white text-slate-700 hover:border-indigo-400 hover:bg-indigo-50"
                  }`}
                >
                  {chapter}
                </button>
              ))}
            </div>
          )}
        </div>
      );
    });
  }

  return (
    <div className="flex min-h-screen bg-slate-50 relative font-sans text-slate-800">
      
      {/* 🛡️ Completely hides the Admin Sidebar from the public view */}
      {!isPublicView && <Sidebar />}

      <div className={`flex-1 min-w-0 md:min-w-[auto] p-3 pb-24 md:p-4 h-screen overflow-y-auto flex flex-col ${isPublicView ? 'max-w-6xl mx-auto' : ''}`}>
        
        {/* COMPACT CMS HEADER */}
        <div className="shrink-0 sticky top-0 z-40 bg-slate-50/90 backdrop-blur-md pb-3 border-b border-slate-200 flex flex-col md:flex-row justify-between items-start md:items-end shadow-sm mb-4 gap-3">
          
          {/* 🛡️ Re-brands the entire header strictly for the Public View */}
          <div className="flex items-center space-x-3">
            {isPublicView && (
               <img src="/pcikhtobuasi.png" alt="Church Logo" className="h-10 w-10 object-contain hidden md:block" />
            )}
            <div>
              {isPublicView ? (
                <>
                  <h1 className="text-xl font-bold text-slate-800 leading-tight">PCI Kingdom Hill Temple Obuasi</h1>
                  <p className="text-[10px] text-indigo-600 uppercase tracking-widest mt-0.5 font-bold">
                    GLOBAL BIBLE READER
                  </p>
                </>
              ) : (
                <>
                  <div className="flex items-center mb-0.5">
                    <span className="w-1.5 h-1.5 bg-indigo-600 mr-2 rounded-full"></span>
                    <p className="text-[8px] font-bold text-slate-500 uppercase tracking-[0.2em]">Scripture Reference Desk - PCI-Kingdom Hill Temple - Engineered by Listowel</p>
                  </div>
                  <h1 className="text-xl font-black text-slate-900 tracking-tight">The Holy Bible</h1>
                </>
              )}
            </div>
          </div>
          
          <div className="w-full md:w-auto flex items-center space-x-2">
            
            {/* 🛡️ NEW BUTTON: Jump straight back to the Prayer Furnace */}
            <button onClick={() => window.open('/prayer-furnace', '_blank')} className="justify-center px-3 py-1.5 bg-purple-100 text-purple-700 border border-purple-200 rounded hover:bg-purple-200 transition-colors text-[9px] md:text-[10px] font-bold uppercase tracking-wider shadow-sm flex items-center shrink-0">
              <span className="mr-1">🔥</span> Prayer Furnace
            </button>

            <select
              value={translation}
              onChange={(event) => setTranslation(event.target.value)}
              className="w-full md:min-w-52 rounded border border-slate-300 bg-white px-2 py-1.5 text-xs font-bold text-slate-800 outline-none focus:border-indigo-500 shadow-sm"
            >
              {translations.map((item) => (
                <option key={item.id} value={item.id}>{item.englishName} ({item.shortName})</option>
              ))}
              {translations.length === 0 && <option value="BSB">Berean Standard Bible</option>}
            </select>
          </div>
        </div>

        {error && (
          <div className="shrink-0 mb-4 rounded border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-700 shadow-sm">
            {error}
          </div>
        )}

        {/* FULL WIDTH STRETCH GRID */}
        <div className="flex-1 grid gap-4 lg:grid-cols-[260px_minmax(0,1fr)] w-full">
          
          {/* LEFT SIDEBAR: BIBLE BOOKS */}
          <aside className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm flex flex-col h-[50vh] lg:h-[80vh]">
            <div className="border-b border-slate-100 p-3 shrink-0 bg-slate-900 text-white">
              <h2 className="font-bold text-xs uppercase tracking-wider">Books of the Bible</h2>
              <p className="mt-0.5 text-[8px] text-slate-400 uppercase tracking-widest">66 books · 1,189 chapters</p>
              <div className="relative mt-2">
                 <span className="absolute left-2 top-1.5 text-slate-400 text-[10px]">🔍</span>
                 <input
                   type="search"
                   value={search}
                   onChange={(event) => setSearch(event.target.value)}
                   placeholder="Find a book..."
                   className="w-full rounded bg-slate-800 border-none px-2 py-1 pl-6 text-[10px] text-white placeholder-slate-400 outline-none focus:ring-1 focus:ring-indigo-500 transition"
                 />
              </div>
            </div>

            {loadingBooks ? (
              <div className="p-4 text-[10px] font-bold text-slate-500 text-center flex-1 flex items-center justify-center">Loading Library...</div>
            ) : filteredBooks ? (
              <div className="overflow-y-auto flex-1 p-1 custom-scrollbar">
                {filteredBooks.length ? renderBookList(filteredBooks) : (
                  <p className="p-3 text-[10px] font-bold text-slate-500 text-center">No matching book found.</p>
                )}
              </div>
            ) : (
              <div className="overflow-y-auto flex-1 p-1 custom-scrollbar">
                <section>
                  <button
                    type="button"
                    onClick={() => setExpandedTestament((current) => current === "Old Testament" ? "" : "Old Testament")}
                    className="flex w-full items-center justify-between rounded px-2 py-2 text-left text-[9px] font-black uppercase tracking-widest text-indigo-900 bg-indigo-50/50 hover:bg-indigo-100 transition"
                  >
                    <span>Old Testament <span className="ml-1 opacity-50">({oldTestament.length})</span></span>
                    <span>{expandedTestament === "Old Testament" ? "−" : "+"}</span>
                  </button>
                  {expandedTestament === "Old Testament" && renderBookList(oldTestament)}
                </section>

                <section className="mt-1 border-t border-slate-100 pt-1">
                  <button
                    type="button"
                    onClick={() => setExpandedTestament((current) => current === "New Testament" ? "" : "New Testament")}
                    className="flex w-full items-center justify-between rounded px-2 py-2 text-left text-[9px] font-black uppercase tracking-widest text-emerald-900 bg-emerald-50/50 hover:bg-emerald-100 transition"
                  >
                    <span>New Testament <span className="ml-1 opacity-50">({newTestament.length})</span></span>
                    <span>{expandedTestament === "New Testament" ? "−" : "+"}</span>
                  </button>
                  {expandedTestament === "New Testament" && renderBookList(newTestament)}
                </section>
              </div>
            )}
          </aside>

          {/* RIGHT SIDE: BIBLE READER TEXT (SCROLL ANCHOR ATTACHED) */}
          <section ref={readerRef} className="min-w-0 rounded-xl border border-slate-200 bg-white shadow-sm flex flex-col h-[70vh] lg:h-[80vh] scroll-mt-20">
            {!selectedBook || !selectedChapter ? (
              <div className="flex flex-1 flex-col items-center justify-center px-4 py-8 text-center bg-slate-50 rounded-xl">
                <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-white shadow-sm border border-slate-200 text-2xl text-indigo-500">
                  📖
                </div>
                <h2 className="text-lg font-bold text-slate-800 tracking-tight">Open a book to begin</h2>
                <p className="mt-1 max-w-[250px] text-[10px] text-slate-500 leading-relaxed">
                  Choose a Testament from the sidebar, select a book, then tap a chapter number to read the verses.
                </p>
              </div>
            ) : (
              <>
                <div className="shrink-0 border-b border-slate-100 bg-white p-3 sm:p-4 flex flex-wrap items-center justify-between gap-3 shadow-sm z-10">
                  <div>
                    <p className="text-[8px] font-bold uppercase tracking-[0.2em] text-indigo-600 mb-0.5">
                      {translationName}
                    </p>
                    <h2 className="text-xl font-black text-slate-900 tracking-tight">
                      {selectedBook.commonName} {selectedChapter}
                    </h2>
                  </div>
                  <div className="flex items-center gap-1 bg-slate-100 p-1 rounded border border-slate-200">
                    <button onClick={() => setFontSize((size) => Math.max(12, size - 1))} className="rounded px-2 py-1 text-[10px] font-bold text-slate-600 hover:bg-white hover:shadow-sm transition">A−</button>
                    <button onClick={() => setFontSize((size) => Math.min(24, size + 1))} className="rounded px-2 py-1 text-[10px] font-bold text-slate-600 hover:bg-white hover:shadow-sm transition">A+</button>
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto p-4 sm:p-6 custom-scrollbar">
                  {loadingChapter ? (
                    <div className="flex flex-col items-center justify-center h-full text-slate-400">
                       <span className="animate-spin h-5 w-5 border-2 border-slate-300 border-t-indigo-600 rounded-full mb-2"></span>
                       <span className="text-[10px] font-bold uppercase tracking-widest">Loading Chapter...</span>
                    </div>
                  ) : verses.length ? (
                    <div className="space-y-3 font-serif leading-loose text-slate-800" style={{ fontSize: `${fontSize}px` }}>
                      {verses.map((verse) => (
                        <p key={verse.number}>
                          <sup className="mr-1.5 font-sans text-[9px] font-bold text-indigo-500">
                            {verse.number}
                          </sup>
                          {verse.text}
                        </p>
                      ))}
                    </div>
                  ) : (
                    <p className="py-8 text-center text-xs font-bold text-slate-400">
                      No verse text was returned for this chapter.
                    </p>
                  )}
                </div>

                <footer className="shrink-0 flex items-center justify-between gap-2 border-t border-slate-100 p-3 bg-slate-50/50">
                  <button onClick={() => moveChapter(-1)} className="rounded border border-slate-300 bg-white px-3 py-1.5 text-[10px] font-bold text-slate-700 hover:bg-slate-50 transition shadow-sm">
                    ← Prev
                  </button>
                  <span className="text-[9px] font-bold uppercase tracking-widest text-slate-400 hidden sm:inline">
                    Ch {selectedChapter} / {selectedBook.numberOfChapters}
                  </span>
                  <button onClick={() => moveChapter(1)} className="rounded bg-indigo-600 px-3 py-1.5 text-[10px] font-bold text-white hover:bg-indigo-700 transition shadow-sm">
                    Next →
                  </button>
                </footer>
              </>
            )}
          </section>
        </div>
      </div>

      {/* 🛡️ Hides the Admin Assistant AI from the public view */}
      {!isPublicView && <FloatingAI pageKey="bible-reader" aiContext={aiContext} />}
    </div>
  );
}