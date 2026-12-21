import React, { useEffect, useMemo, useState } from 'react';
import { supabase, isSupabaseConfigured } from './supabase';
import { BookOpen, Search, LayoutDashboard, Library, Bookmark, MessageSquare, Bell, LogIn, LogOut, Plus, Menu, X, Clock3, UserRound, ChevronRight, ArrowLeft, Check, CircleAlert, Filter, BookMarked, Users, Send, Pencil, Trash2 } from 'lucide-react';

const demoBooks = [
  { id:'demo-1', title:'The Little Prince', author:'Antoine de Saint-Exupéry', category:'Fiction', language:'English', publication_year:1943, publisher:'Reynal & Hitchcock', isbn:'9780156012195', short_description:'A poetic tale about friendship, imagination, and seeing what matters.', synopsis:'A young prince travels from planet to planet and meets unusual grown-ups. Through his encounters, the story explores friendship, responsibility, love, and the importance of looking beyond appearances.', total_copies:4, available_copies:3, cover_url:'', recommended_age:'10+', created_at:new Date().toISOString() },
  { id:'demo-2', title:'The Hobbit', author:'J. R. R. Tolkien', category:'Fantasy', language:'English', publication_year:1937, publisher:'George Allen & Unwin', isbn:'9780547928227', short_description:'An unexpected journey into a world of dragons and adventure.', synopsis:'Bilbo Baggins, a quiet hobbit, is drawn into an adventure with a company of dwarves. Their journey takes them across a dangerous landscape toward a treasure guarded by a dragon.', total_copies:5, available_copies:0, cover_url:'', recommended_age:'11+', created_at:new Date().toISOString() },
  { id:'demo-3', title:'A Brief History of Time', author:'Stephen Hawking', category:'Science', language:'English', publication_year:1988, publisher:'Bantam Books', isbn:'9780553380163', short_description:'An accessible introduction to some of the biggest questions in cosmology.', synopsis:'Stephen Hawking explores the nature of space and time, the origins of the universe, black holes, and the laws that shape the cosmos. The book introduces complex scientific ideas for general readers.', total_copies:3, available_copies:2, cover_url:'', recommended_age:'14+', created_at:new Date().toISOString() },
  { id:'demo-4', title:'Anne of Green Gables', author:'L. M. Montgomery', category:'Classic', language:'English', publication_year:1908, publisher:'L. C. Page & Co.', isbn:'9780553213133', short_description:'A spirited orphan finds a home and changes a small community.', synopsis:'Anne Shirley, an imaginative orphan, is mistakenly sent to live with Marilla and Matthew Cuthbert. Her energy, mistakes, and kindness gradually transform life in the village of Avonlea.', total_copies:6, available_copies:4, cover_url:'', recommended_age:'10+', created_at:new Date().toISOString() },
];

const navItems = [
  { id:'overview', label:'Overview', icon:LayoutDashboard },
  { id:'catalog', label:'Book catalog', icon:Library },
  { id:'reservations', label:'Reservations', icon:Bookmark },
  { id:'loans', label:'Borrowed books', icon:BookMarked },
  { id:'messages', label:'Messages', icon:MessageSquare },
];

function App() {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [books, setBooks] = useState(demoBooks);
  const [reservations, setReservations] = useState([]);
  const [loans, setLoans] = useState([]);
  const [messages, setMessages] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [active, setActive] = useState('overview');
  const [selectedBook, setSelectedBook] = useState(null);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All categories');
  const [availability, setAvailability] = useState('All books');
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState('login');
  const [mobileNav, setMobileNav] = useState(false);
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);
  const [showBookForm, setShowBookForm] = useState(false);
  const [editingBook, setEditingBook] = useState(null);

  const role = profile?.role || 'student';
  const isStaff = role === 'teacher' || role === 'admin';
  const displayName = profile?.full_name || session?.user?.email?.split('@')[0] || 'Reader';

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => setSession(nextSession));
    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session?.user) { setProfile(null); return; }
    loadProfile();
  }, [session]);

  useEffect(() => { loadBooks(); }, [session]);
  useEffect(() => { if (session) { loadReservations(); loadLoans(); loadMessages(); loadNotifications(); } }, [session, profile]);

  async function loadProfile() {
    const { data, error } = await supabase.from('profiles').select('*').eq('id', session.user.id).single();
    if (!error) setProfile(data);
  }
  async function loadBooks() {
    if (!isSupabaseConfigured) { setBooks(demoBooks); return; }
    const { data, error } = await supabase.from('books').select('*').order('created_at', { ascending:false });
    if (error) setNotice(`Could not load books: ${error.message}`); else setBooks(data || []);
  }
  async function loadReservations() {
    const { data, error } = await supabase.from('reservations').select('*, books(title, author, cover_url), profiles(full_name)').order('created_at', { ascending:false });
    if (!error) setReservations(data || []);
  }
  async function loadLoans() {
    const { data, error } = await supabase.from('loans').select('*, books(title, author), profiles(full_name)').order('created_at', { ascending:false });
    if (!error) setLoans(data || []);
  }
  async function loadMessages() {
    const { data, error } = await supabase.from('messages').select('*').or(`sender_id.eq.${session.user.id},recipient_id.eq.${session.user.id}`).order('created_at', { ascending:true });
    if (!error) setMessages(data || []);
  }
  async function loadNotifications() {
    const { data, error } = await supabase.from('notifications').select('*').eq('user_id', session.user.id).order('created_at', { ascending:false });
    if (!error) setNotifications(data || []);
  }
  function flash(message) { setNotice(message); window.clearTimeout(flash.timer); flash.timer = window.setTimeout(() => setNotice(''), 4500); }

  const categories = useMemo(() => ['All categories', ...new Set(books.map(b => b.category).filter(Boolean))], [books]);
  const filteredBooks = useMemo(() => books.filter(book => {
    const text = `${book.title} ${book.author} ${book.isbn || ''} ${book.category || ''} ${book.synopsis || ''}`.toLowerCase();
    const matchesText = text.includes(query.toLowerCase());
    const matchesCategory = category === 'All categories' || book.category === category;
    const matchesAvailability = availability === 'All books' || (availability === 'Available' ? Number(book.available_copies) > 0 : Number(book.available_copies) <= 0);
    return matchesText && matchesCategory && matchesAvailability;
  }), [books, query, category, availability]);

  async function signIn(email, password) {
    if (!isSupabaseConfigured) return flash('Connect Supabase first. Follow the setup instructions in README.md.');
    setLoading(true); const { error } = await supabase.auth.signInWithPassword({ email, password }); setLoading(false);
    if (error) flash(error.message); else { setAuthOpen(false); flash('Welcome back!'); }
  }
  async function signUp(name, email, password) {
    if (!isSupabaseConfigured) return flash('Connect Supabase first. Follow the setup instructions in README.md.');
    setLoading(true);
    const { data, error } = await supabase.auth.signUp({ email, password, options:{ data:{ full_name:name } } });
    setLoading(false);
    if (error) flash(error.message); else { setAuthOpen(false); flash(data.session ? 'Account created!' : 'Check your email to confirm your account.'); }
  }
  async function signOut() { await supabase.auth.signOut(); setSession(null); setProfile(null); setActive('overview'); flash('You have signed out.'); }

  async function reserveBook(book) {
    if (!session) { setAuthOpen(true); setAuthMode('login'); return flash('Please log in to reserve a book.'); }
    if (Number(book.available_copies) < 1) return flash('This book is currently unavailable.');
    const { error } = await supabase.rpc('create_reservation', { p_book_id:book.id });
    if (error) flash(error.message); else { flash('Reservation request submitted.'); loadBooks(); loadReservations(); loadNotifications(); }
  }
  async function updateReservation(id, status) {
    const { error } = await supabase.rpc('review_reservation', { p_reservation_id:id, p_status:status });
    if (error) flash(error.message); else { flash(`Reservation ${status.toLowerCase()}.`); loadReservations(); loadLoans(); loadBooks(); }
  }
  async function returnLoan(id) {
    const { error } = await supabase.rpc('return_loan', { p_loan_id:id });
    if (error) flash(error.message); else { flash('Book marked as returned.'); loadLoans(); loadBooks(); }
  }
  async function sendMessage(recipientId, body) {
    if (!body.trim()) return;
    const { error } = await supabase.from('messages').insert({ sender_id:session.user.id, recipient_id:recipientId, body:body.trim() });
    if (error) flash(error.message); else { flash('Message sent.'); loadMessages(); }
  }
  async function saveBook(form) {
    const payload = { ...form, total_copies:Number(form.total_copies), available_copies:Number(form.available_copies) };
    let result;
    if (editingBook) result = await supabase.from('books').update(payload).eq('id', editingBook.id);
    else result = await supabase.from('books').insert({ ...payload, created_by:session.user.id });
    if (result.error) flash(result.error.message); else { flash(editingBook ? 'Book updated.' : 'Book added.'); setShowBookForm(false); setEditingBook(null); loadBooks(); }
  }
  async function deleteBook(book) {
    if (!window.confirm(`Delete “${book.title}”?`)) return;
    const { error } = await supabase.from('books').delete().eq('id', book.id);
    if (error) flash(error.message); else { flash('Book deleted.'); setSelectedBook(null); loadBooks(); }
  }

  const activeReservations = reservations.filter(r => ['pending','approved'].includes(r.status)).length;
  const myLoans = loans.filter(l => l.student_id === session?.user?.id && !l.returned_at);
  const pendingCount = reservations.filter(r => r.status === 'pending').length;

  return <div className="app-shell">
    <aside className={`sidebar ${mobileNav ? 'sidebar-open' : ''}`}>
      <div className="brand"><div className="brand-mark"><BookOpen size={22}/></div><div><strong>Evergreen</strong><span>School Library</span></div><button className="mobile-close icon-button" onClick={()=>setMobileNav(false)}><X size={18}/></button></div>
      <div className="side-label">WORKSPACE</div>
      <nav>{navItems.filter(item => item.id !== 'loans' || session).map(item => <button key={item.id} className={`nav-link ${active===item.id?'active':''}`} onClick={()=>{setActive(item.id);setSelectedBook(null);setMobileNav(false);}}><item.icon size={18}/><span>{item.label}</span>{item.id==='reservations' && isStaff && pendingCount>0 && <em>{pendingCount}</em>}</button>)}</nav>
      {isStaff && <><div className="side-label management-label">MANAGEMENT</div><nav><button className={`nav-link ${active==='manage-books'?'active':''}`} onClick={()=>{setActive('manage-books');setMobileNav(false);}}><Library size={18}/><span>Manage books</span></button><button className={`nav-link ${active==='students'?'active':''}`} onClick={()=>{setActive('students');setMobileNav(false);}}><Users size={18}/><span>Students</span></button></nav></>}
      <div className="sidebar-bottom"><div className="help-card"><div className="help-icon"><BookOpen size={17}/></div><strong>Need a book?</strong><p>Explore the catalog and discover your next read.</p><button onClick={()=>setActive('catalog')}>Browse books <ChevronRight size={14}/></button></div><div className="user-mini"><div className="avatar">{displayName.slice(0,1).toUpperCase()}</div><div className="user-mini-info"><strong>{displayName}</strong><span>{role}</span></div>{session && <button className="icon-button" title="Sign out" onClick={signOut}><LogOut size={17}/></button>}</div></div>
    </aside>
    {mobileNav && <div className="scrim" onClick={()=>setMobileNav(false)}/>}
    <main className="main-area">
      <header className="topbar"><button className="mobile-menu icon-button" onClick={()=>setMobileNav(true)}><Menu size={21}/></button><div className="breadcrumb">Library <span>/</span> <strong>{selectedBook ? 'Book details' : (navItems.find(n=>n.id===active)?.label || (active==='manage-books'?'Manage books':active==='students'?'Students':'Overview'))}</strong></div><div className="top-actions"><button className="icon-button notification-button" title="Notifications" onClick={()=>setActive('notifications')}><Bell size={19}/>{notifications.some(n=>!n.read_at)&&<i/>}</button>{session ? <button className="profile-chip" onClick={()=>setActive('profile')}><div className="avatar small">{displayName.slice(0,1).toUpperCase()}</div><span>{displayName}</span></button> : <button className="button button-dark button-small" onClick={()=>{setAuthOpen(true);setAuthMode('login')}}><LogIn size={15}/> Log in</button>}</div></header>
      <div className="content">
        {notice && <div className="toast"><CircleAlert size={17}/><span>{notice}</span><button onClick={()=>setNotice('')}><X size={15}/></button></div>}
        {selectedBook ? <BookDetails book={selectedBook} onBack={()=>setSelectedBook(null)} onReserve={reserveBook} canManage={isStaff} onEdit={()=>{setEditingBook(selectedBook);setShowBookForm(true)}} onDelete={()=>deleteBook(selectedBook)} /> : <>
          {active==='overview' && <Overview displayName={displayName} books={books} reservations={reservations} loans={session ? (isStaff?loans:myLoans):[]} isStaff={isStaff} onBrowse={()=>setActive('catalog')} onSelect={setSelectedBook} onOpenReservations={()=>setActive('reservations')}/>}
          {active==='catalog' && <Catalog books={filteredBooks} query={query} setQuery={setQuery} categories={categories} category={category} setCategory={setCategory} availability={availability} setAvailability={setAvailability} onSelect={setSelectedBook} onReserve={reserveBook} isStaff={isStaff} onAdd={()=>{setEditingBook(null);setShowBookForm(true)}}/>}
          {active==='reservations' && <Reservations reservations={reservations} isStaff={isStaff} userId={session?.user?.id} onReview={updateReservation} onCancel={async id=>{const {error}=await supabase.from('reservations').update({status:'cancelled'}).eq('id',id).eq('student_id',session.user.id);if(error)flash(error.message);else{flash('Reservation cancelled.');loadReservations();loadBooks();}}}/>}
          {active==='loans' && <Loans loans={isStaff?loans:myLoans} isStaff={isStaff} onReturn={returnLoan}/>}
          {active==='messages' && <Messages messages={messages} session={session} isStaff={isStaff} onSend={sendMessage} flash={flash}/>}
          {active==='manage-books' && <Catalog books={books} query={query} setQuery={setQuery} categories={categories} category={category} setCategory={setCategory} availability={availability} setAvailability={setAvailability} onSelect={setSelectedBook} onReserve={reserveBook} isStaff={isStaff} onAdd={()=>{setEditingBook(null);setShowBookForm(true)}}/>}
          {active==='students' && <Students flash={flash}/>}
          {active==='notifications' && <Notifications notifications={notifications} onRead={async id=>{await supabase.from('notifications').update({read_at:new Date().toISOString()}).eq('id',id);loadNotifications();}}/>}
          {active==='profile' && <Profile profile={profile} session={session} onSave={async name=>{const {error}=await supabase.from('profiles').update({full_name:name}).eq('id',session.user.id);if(error)flash(error.message);else{flash('Profile updated.');loadProfile();}}}/>}
        </>}
      </div>
    </main>
    {authOpen && <AuthModal mode={authMode} setMode={setAuthMode} onClose={()=>setAuthOpen(false)} onSignIn={signIn} onSignUp={signUp} loading={loading}/>}
    {showBookForm && <BookForm book={editingBook} onClose={()=>{setShowBookForm(false);setEditingBook(null)}} onSave={saveBook}/>}
  </div>;
}

function PageHeading({eyebrow,title,subtitle,action}) { return <div className="page-heading"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{subtitle}</p></div>{action}</div>; }
function Overview({displayName,books,reservations,loans,isStaff,onBrowse,onSelect,onOpenReservations}) {
  const totalCopies=books.reduce((n,b)=>n+Number(b.total_copies||0),0), available=books.reduce((n,b)=>n+Number(b.available_copies||0),0);
  return <><PageHeading eyebrow="YOUR READING SPACE" title={`Good day, ${displayName}.`} subtitle="A little reading can take you a long way. Find your next great read." action={<button className="button button-dark" onClick={onBrowse}><Search size={16}/> Explore catalog</button>}/><section className="welcome-banner"><div><span className="banner-kicker">THE WORLD IS IN YOUR HANDS</span><h2>Every book opens<br/>a new door.</h2><p>Discover stories, ideas, and knowledge waiting for you in our library.</p><button className="button button-light" onClick={onBrowse}>Find a book <ChevronRight size={16}/></button></div><div className="banner-art"><div className="art-circle circle-one"/><div className="art-circle circle-two"/><div className="book-stack"><div/><div/><div/></div><BookOpen className="banner-book" size={92}/></div></section><div className="section-title-row"><div><div className="eyebrow">AT A GLANCE</div><h2>Library overview</h2></div></div><div className="stats-grid"><Stat icon={Library} label="Book titles" value={books.length}/><Stat icon={BookOpen} label="Total copies" value={totalCopies}/><Stat icon={Check} label="Available copies" value={available}/><Stat icon={Bookmark} label={isStaff?'Reservations':'My reservations'} value={reservations.length}/></div><div className="section-title-row"><div><div className="eyebrow">HANDPICKED FOR YOU</div><h2>Recently added</h2></div><button className="text-button" onClick={onBrowse}>View all books <ChevronRight size={15}/></button></div><div className="book-grid">{books.slice(0,4).map(b=><BookCard key={b.id} book={b} onSelect={onSelect}/>)}</div>{isStaff&&<div className="section-title-row"><div><div className="eyebrow">LIBRARY ACTIVITY</div><h2>Recent reservations</h2></div><button className="text-button" onClick={onOpenReservations}>View all <ChevronRight size={15}/></button></div>}</>;
}
function Stat({icon:Icon,label,value}) {return <div className="stat-card"><div className="stat-icon"><Icon size={19}/></div><div><span>{label}</span><strong>{value}</strong></div></div>}
function Catalog({books,query,setQuery,categories,category,setCategory,availability,setAvailability,onSelect,onReserve,isStaff,onAdd}) {return <><PageHeading eyebrow="THE COLLECTION" title={isStaff?'Manage the library':'Explore the library'} subtitle="Find a story, learn something new, or follow your curiosity." action={isStaff&&<button className="button button-dark" onClick={onAdd}><Plus size={16}/> Add a book</button>}/><div className="catalog-tools"><div className="search-box"><Search size={18}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search by title, author, ISBN, or keyword..."/></div><div className="filter-control"><Filter size={16}/><select value={category} onChange={e=>setCategory(e.target.value)}>{categories.map(c=><option key={c}>{c}</option>)}</select></div><div className="filter-control"><select value={availability} onChange={e=>setAvailability(e.target.value)}><option>All books</option><option>Available</option><option>Unavailable</option></select></div></div><div className="results-line">Showing <strong>{books.length}</strong> {books.length===1?'book':'books'} <span>•</span> Browse the collection</div>{books.length?<div className="book-grid">{books.map(b=><BookCard key={b.id} book={b} onSelect={onSelect} onReserve={onReserve} isStaff={isStaff}/>)}</div>:<Empty icon={BookOpen} title="No books found" text="Try another search term or change your filters."/>}</>}
function BookCard({book,onSelect,onReserve,isStaff}) {return <article className="book-card"><button className="cover-button" onClick={()=>onSelect(book)}><BookCover book={book}/><span className={`availability-tag ${book.available_copies>0?'in-stock':'out-stock'}`}>{book.available_copies>0?'Available':'Checked out'}</span></button><div className="book-card-body"><span className="book-category">{book.category||'General'}</span><button className="book-title" onClick={()=>onSelect(book)}>{book.title}</button><div className="book-author">by {book.author}</div><div className="book-card-bottom"><span>{book.available_copies} of {book.total_copies} available</span><button className="round-arrow" onClick={()=>onSelect(book)} aria-label="View book details"><ChevronRight size={17}/></button></div>{isStaff&&<button className="text-button card-manage" onClick={()=>onSelect(book)}>Manage book <ChevronRight size={14}/></button>}</div></article>}
function BookCover({book}) {return <div className={`book-cover cover-${(String(book.id).charCodeAt(0)||1)%5}`} style={book.cover_url?{backgroundImage:`url(${book.cover_url})`}:undefined}>{!book.cover_url&&<><div className="cover-decoration"/><BookOpen size={27}/><strong>{book.title}</strong><small>{book.author}</small></>}</div>}
function BookDetails({book,onBack,onReserve,canManage,onEdit,onDelete}) {return <><button className="back-link" onClick={onBack}><ArrowLeft size={16}/> Back to catalog</button><div className="details-layout"><div className="details-cover"><BookCover book={book}/></div><div className="details-info"><span className="eyebrow">{book.category||'BOOK DETAILS'}</span><h1>{book.title}</h1><p className="details-author">by {book.author}</p><p className="details-short">{book.short_description||'Discover this title from our school library collection.'}</p><div className="details-availability"><span className={`availability-dot ${book.available_copies>0?'':'unavailable'}`}/><strong>{book.available_copies>0?'Available to reserve':'Currently unavailable'}</strong><span>{book.available_copies} of {book.total_copies} copies available</span></div><div className="details-actions">{!canManage&&<button className="button button-dark" disabled={Number(book.available_copies)<1} onClick={()=>onReserve(book)}><Bookmark size={16}/> Reserve book</button>}{canManage&&<><button className="button button-dark" onClick={onEdit}><Pencil size={15}/> Edit book</button><button className="button button-outline danger-button" onClick={onDelete}><Trash2 size={15}/> Delete</button></>}</div><div className="detail-meta"><div><span>Language</span><strong>{book.language||'—'}</strong></div><div><span>Published</span><strong>{book.publication_year||'—'}</strong></div><div><span>Publisher</span><strong>{book.publisher||'—'}</strong></div><div><span>ISBN</span><strong>{book.isbn||'—'}</strong></div><div><span>Recommended age</span><strong>{book.recommended_age||'—'}</strong></div></div></div></div><section className="synopsis-section"><div className="eyebrow">GET TO KNOW THE BOOK</div><h2>About this book</h2><p>{book.synopsis||book.short_description||'No synopsis has been added yet.'}</p><div className="synopsis-note"><BookOpen size={18}/><span>Take a moment to explore the story before making your reservation.</span></div></section></>}
function Reservations({reservations,isStaff,userId,onReview,onCancel}) {const rows=isStaff?reservations:reservations.filter(r=>r.student_id===userId);return <><PageHeading eyebrow="BOOK REQUESTS" title={isStaff?'Reservation management':'My reservations'} subtitle={isStaff?'Review requests and manage the library queue.':'Keep track of the books you have requested.'}/><div className="table-card"><div className="table-heading"><h3>{isStaff?'All reservation requests':'Reservation history'}</h3><span>{rows.length} records</span></div>{rows.length?<div className="table-scroll"><table><thead><tr>{isStaff&&<th>Student</th>}<th>Book</th><th>Requested</th><th>Status</th><th>Action</th></tr></thead><tbody>{rows.map(r=><tr key={r.id}>{isStaff&&<td>{r.profiles?.full_name||'Student'}</td>}<td><strong>{r.books?.title||'Book'}</strong><small>{r.books?.author||''}</small></td><td>{new Date(r.created_at).toLocaleDateString()}</td><td><Status status={r.status}/></td><td>{isStaff&&r.status==='pending'?<div className="row-actions"><button className="mini-action approve" onClick={()=>onReview(r.id,'approved')}><Check size={14}/> Approve</button><button className="mini-action reject" onClick={()=>onReview(r.id,'rejected')}>Reject</button></div>:!isStaff&&['pending','approved'].includes(r.status)?<button className="text-button" onClick={()=>onCancel(r.id)}>Cancel</button>:<span className="muted">—</span>}</td></tr>)}</tbody></table></div>:<Empty icon={Bookmark} title="No reservations yet" text="Your reservation activity will appear here."/>}</div></>}
function Loans({loans,isStaff,onReturn}) {return <><PageHeading eyebrow="LOAN TRACKER" title={isStaff?'Borrowed books':'My borrowed books'} subtitle="Track active loans, due dates, and returned books."/><div className="table-card"><div className="table-heading"><h3>{isStaff?'All borrowing records':'Your borrowing history'}</h3><span>{loans.length} records</span></div>{loans.length?<div className="table-scroll"><table><thead><tr>{isStaff&&<th>Student</th>}<th>Book</th><th>Borrowed</th><th>Due date</th><th>Status</th>{isStaff&&<th>Action</th>}</tr></thead><tbody>{loans.map(l=><tr key={l.id}>{isStaff&&<td>{l.profiles?.full_name||'Student'}</td>}<td><strong>{l.books?.title||'Book'}</strong><small>{l.books?.author||''}</small></td><td>{new Date(l.borrowed_at).toLocaleDateString()}</td><td>{new Date(l.due_at).toLocaleDateString()}</td><td><Status status={l.returned_at?'returned':new Date(l.due_at)<new Date()?'overdue':'borrowed'}/></td>{isStaff&&<td>{!l.returned_at?<button className="mini-action approve" onClick={()=>onReturn(l.id)}>Mark returned</button>:<span className="muted">Complete</span>}</td>}</tr>)}</tbody></table></div>:<Empty icon={BookMarked} title="No borrowed books" text="Books you borrow will appear here."/>}</div></>}
function Status({status}) {return <span className={`status status-${String(status).toLowerCase()}`}>{status}</span>}
function Messages({messages,session,isStaff,onSend,flash}) {const [recipient,setRecipient]=useState('');const [body,setBody]=useState('');const [people,setPeople]=useState([]);useEffect(()=>{if(isStaff&&supabase){supabase.from('profiles').select('id,full_name,email').eq('role','student').then(({data,error})=>{if(!error)setPeople(data||[]);});}else if(supabase){supabase.from('profiles').select('id,full_name,email').in('role',['teacher','admin']).then(({data,error})=>{if(!error)setPeople(data||[]);});}},[isStaff]);const filtered=messages.filter(m=>!recipient||m.sender_id===recipient||m.recipient_id===recipient);return <><PageHeading eyebrow="STAY CONNECTED" title="Messages" subtitle="Communicate with your school library team."/><div className="message-layout"><div className="message-compose"><label>{isStaff?'Send to student':'Message a librarian'}</label><select value={recipient} onChange={e=>setRecipient(e.target.value)}><option value="">Choose a recipient</option>{people.map(p=><option value={p.id} key={p.id}>{p.full_name||p.email}</option>)}</select><textarea value={body} onChange={e=>setBody(e.target.value)} placeholder="Write your message..." rows="5"/><button className="button button-dark" disabled={!recipient||!body.trim()} onClick={()=>{onSend(recipient,body);setBody('')}}><Send size={15}/> Send message</button></div><div className="message-history"><div className="table-heading"><h3>Conversation history</h3><span>{filtered.length} messages</span></div>{filtered.length?filtered.map(m=><div className={`message-bubble ${m.sender_id===session?.user?.id?'mine':''}`} key={m.id}><p>{m.body}</p><small>{new Date(m.created_at).toLocaleString()}</small></div>):<Empty icon={MessageSquare} title="No messages yet" text="Your conversations will appear here."/>}</div></div></>}
function Students({flash}) {const [students,setStudents]=useState([]);useEffect(()=>{supabase.from('profiles').select('id,full_name,email,created_at').eq('role','student').order('created_at',{ascending:false}).then(({data,error})=>{if(error)flash(error.message);else setStudents(data||[])});},[]);return <><PageHeading eyebrow="COMMUNITY" title="Students" subtitle="View the students registered with the school library."/><div className="table-card"><div className="table-heading"><h3>Registered students</h3><span>{students.length} students</span></div>{students.length?<div className="table-scroll"><table><thead><tr><th>Name</th><th>Email</th><th>Joined</th></tr></thead><tbody>{students.map(s=><tr key={s.id}><td><strong>{s.full_name||'Student'}</strong></td><td>{s.email||'—'}</td><td>{new Date(s.created_at).toLocaleDateString()}</td></tr>)}</tbody></table></div>:<Empty icon={Users} title="No students found" text="Registered students will appear here."/>}</div></>}
function Notifications({notifications,onRead}) {return <><PageHeading eyebrow="UPDATES" title="Notifications" subtitle="Important updates about your library activity."/><div className="notification-list">{notifications.length?notifications.map(n=><button className={`notification-item ${n.read_at?'read':''}`} key={n.id} onClick={()=>onRead(n.id)}><div className="notification-symbol"><Bell size={17}/></div><div><strong>{n.title}</strong><p>{n.body}</p><small>{new Date(n.created_at).toLocaleString()}</small></div>{!n.read_at&&<i/>}</button>):<Empty icon={Bell} title="All caught up" text="New notifications will appear here."/>}</div></>}
function Profile({profile,session,onSave}) {const [name,setName]=useState(profile?.full_name||'');return <><PageHeading eyebrow="YOUR ACCOUNT" title="Profile & settings" subtitle="Manage your personal library account details."/><div className="profile-card"><div className="avatar profile-avatar">{(name||session?.user?.email||'R').slice(0,1).toUpperCase()}</div><label>Full name<input value={name} onChange={e=>setName(e.target.value)} placeholder="Your name"/></label><label>Email address<input value={session?.user?.email||''} disabled/></label><label>Account role<input value={profile?.role||'student'} disabled/></label><button className="button button-dark" onClick={()=>onSave(name)}>Save changes</button></div></>}
function Empty({icon:Icon,title,text}) {return <div className="empty-state"><div><Icon size={24}/></div><strong>{title}</strong><p>{text}</p></div>}
function AuthModal({mode,setMode,onClose,onSignIn,onSignUp,loading}) {const [name,setName]=useState('');const [email,setEmail]=useState('');const [password,setPassword]=useState('');return <div className="modal-backdrop" onMouseDown={e=>e.target===e.currentTarget&&onClose()}><div className="modal auth-modal"><button className="modal-close icon-button" onClick={onClose}><X size={19}/></button><div className="modal-brand"><div className="brand-mark"><BookOpen size={21}/></div><span>Evergreen Library</span></div><div className="eyebrow">WELCOME TO YOUR LIBRARY</div><h2>{mode==='login'?'Welcome back':'Create your account'}</h2><p className="modal-subtitle">{mode==='login'?'Sign in to reserve books and manage your reading.':'Join the school library community.'}</p><form onSubmit={e=>{e.preventDefault();mode==='login'?onSignIn(email,password):onSignUp(name,email,password)}}>{mode==='signup'&&<label>Full name<input required value={name} onChange={e=>setName(e.target.value)} placeholder="Your full name"/></label>}<label>Email address<input required type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@school.edu"/></label><label>Password<input required minLength="6" type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 6 characters"/></label><button className="button button-dark full-button" disabled={loading}>{loading?'Please wait...':mode==='login'?'Sign in':'Create account'}</button></form><div className="auth-switch">{mode==='login'?"Don't have an account?":"Already have an account?"} <button onClick={()=>setMode(mode==='login'?'signup':'login')}>{mode==='login'?'Create one':'Sign in'}</button></div><p className="auth-role-note">New registrations receive the student role. Staff roles must be assigned securely by an administrator.</p></div></div>}
function BookForm({book,onClose,onSave}) {const [form,setForm]=useState({title:book?.title||'',author:book?.author||'',isbn:book?.isbn||'',category:book?.category||'',short_description:book?.short_description||'',synopsis:book?.synopsis||'',cover_url:book?.cover_url||'',publication_year:book?.publication_year||'',publisher:book?.publisher||'',language:book?.language||'English',total_copies:book?.total_copies??1,available_copies:book?.available_copies??1,recommended_age:book?.recommended_age||''});const [coverFile,setCoverFile]=useState(null);const [fileLoading,setFileLoading]=useState(false);const set=(k,v)=>setForm(f=>({...f,[k]:v}));async function submit(e){e.preventDefault();let next={...form};if(coverFile){setFileLoading(true);const ext=coverFile.name.split('.').pop();const path=`${crypto.randomUUID()}.${ext}`;const {error}=await supabase.storage.from('book-covers').upload(path,coverFile,{upsert:false});if(error){setFileLoading(false);return alert(error.message)}const {data}=supabase.storage.from('book-covers').getPublicUrl(path);next.cover_url=data.publicUrl;}await onSave(next);setFileLoading(false);}return <div className="modal-backdrop"><div className="modal book-modal"><button className="modal-close icon-button" onClick={onClose}><X size={19}/></button><div className="eyebrow">LIBRARY COLLECTION</div><h2>{book?'Edit book':'Add a new book'}</h2><p className="modal-subtitle">Enter the book details and a synopsis students can read before reserving.</p><form onSubmit={submit} className="book-form"><div className="form-grid"><label>Book title *<input required value={form.title} onChange={e=>set('title',e.target.value)}/></label><label>Author *<input required value={form.author} onChange={e=>set('author',e.target.value)}/></label><label>ISBN<input value={form.isbn} onChange={e=>set('isbn',e.target.value)}/></label><label>Category<input value={form.category} onChange={e=>set('category',e.target.value)} placeholder="Fiction, Science..."/></label><label>Publication year<input type="number" value={form.publication_year} onChange={e=>set('publication_year',e.target.value)}/></label><label>Publisher<input value={form.publisher} onChange={e=>set('publisher',e.target.value)}/></label><label>Language<input value={form.language} onChange={e=>set('language',e.target.value)}/></label><label>Recommended age<input value={form.recommended_age} onChange={e=>set('recommended_age',e.target.value)} placeholder="e.g. 12+"/></label><label>Total copies *<input required type="number" min="0" value={form.total_copies} onChange={e=>set('total_copies',e.target.value)}/></label><label>Available copies *<input required type="number" min="0" max={form.total_copies} value={form.available_copies} onChange={e=>set('available_copies',e.target.value)}/></label></div><label>Short description<textarea rows="2" value={form.short_description} onChange={e=>set('short_description',e.target.value)}/></label><label>Detailed synopsis *<textarea required rows="5" value={form.synopsis} onChange={e=>set('synopsis',e.target.value)} placeholder="Describe what the book is about. Students can read this before reserving it."/></label><label>Book cover image<input type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>setCoverFile(e.target.files?.[0]||null)}/><small className="field-help">Upload an image, or paste a cover image URL below.</small></label><label>Cover image URL<input value={form.cover_url} onChange={e=>set('cover_url',e.target.value)} placeholder="https://..."/></label><div className="modal-actions"><button type="button" className="button button-outline" onClick={onClose}>Cancel</button><button className="button button-dark" disabled={fileLoading}>{fileLoading?'Uploading...':book?'Save changes':'Add book'}</button></div></form></div></div>}

export default App;
