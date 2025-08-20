

import React, { useState, useEffect } from 'react';
import { HashRouter, Routes, Route, Link, NavLink, useNavigate, useLocation, Navigate } from 'react-router-dom';
import { UserRole } from './types.ts';
import { LogoIcon, MenuIcon, XIcon, SpinnerIcon } from './components/icons.tsx';
import ReportForm from './components/ReportForm.tsx';
import Dashboard from './components/Dashboard.tsx';
import PastorManagement from './components/PastorManagement.tsx';
import { AuthProvider, useAuth } from './contexts/AuthContext.tsx';
import { ToastProvider, useToast } from './contexts/ToastContext.tsx';

// --- Layout Components ---
const Navbar: React.FC = () => {
    const { user, logout } = useAuth();
    const navigate = useNavigate();
    const [isMenuOpen, setIsMenuOpen] = useState(false);

    const handleLogout = () => {
        logout();
        setIsMenuOpen(false);
        navigate('/');
    };
    
    const baseLinkClass = "px-3 py-2 rounded-md text-sm font-medium transition-colors duration-200";
    const activeLinkClass = "bg-blue-800 text-white";
    const inactiveLinkClass = "text-blue-100 hover:bg-blue-600 hover:text-white";

    const NavLinks: React.FC<{isMobile?: boolean}> = ({ isMobile }) => {
      const linkClasses = `${baseLinkClass} ${isMobile ? 'block w-full text-left mt-1' : 'inline-block'}`;
      return (
        <>
          <NavLink to="/" onClick={() => setIsMenuOpen(false)} className={({isActive}) => `${linkClasses} ${isActive && !isMobile ? activeLinkClass : inactiveLinkClass}`}>Accueil</NavLink>
          <NavLink to="/rapport" onClick={() => setIsMenuOpen(false)} className={({isActive}) => `${linkClasses} ${isActive ? activeLinkClass : inactiveLinkClass}`}>Rapport</NavLink>
          {(user) && (
             <NavLink to="/admin" onClick={() => setIsMenuOpen(false)} className={({isActive}) => `${linkClasses} ${isActive ? activeLinkClass : inactiveLinkClass}`}>Administration</NavLink>
          )}
          {user ? (
            <button onClick={handleLogout} className={`${linkClasses} ${inactiveLinkClass}`}>Déconnexion</button>
          ) : (
             <NavLink to="/login" onClick={() => setIsMenuOpen(false)} className={({isActive}) => `${linkClasses} ${isActive ? activeLinkClass : inactiveLinkClass}`}>Connexion</NavLink>
          )}
        </>
      )
    };

    return (
        <header className="bg-blue-700 text-white shadow-md sticky top-0 z-40">
            <div className="container mx-auto px-4">
                <div className="flex justify-between items-center py-3">
                    <Link to="/" onClick={() => setIsMenuOpen(false)} className="flex items-center space-x-2">
                        <LogoIcon className="h-8 w-8" />
                        <span className="font-bold text-xl">MVCP-BENIN</span>
                    </Link>
                    <div className="hidden md:flex items-center space-x-1">
                       <NavLinks />
                    </div>
                    <div className="md:hidden">
                        <button onClick={() => setIsMenuOpen(!isMenuOpen)} aria-label="Ouvrir le menu">
                            {isMenuOpen ? <XIcon className="h-6 w-6" /> : <MenuIcon className="h-6 w-6" />}
                        </button>
                    </div>
                </div>
                 {isMenuOpen && (
                    <div className="md:hidden pb-4">
                        <NavLinks isMobile />
                    </div>
                )}
            </div>
        </header>
    );
};

const Footer: React.FC = () => (
    <footer className="bg-gray-800 text-white mt-auto">
        <div className="container mx-auto px-6 py-4 text-center text-sm">
            &copy; {new Date().getFullYear()} Ministère de Vie Chrétienne Profonde au BENIN. Tous droits réservés.
        </div>
    </footer>
);

// --- Page Components ---
const HomePage: React.FC = () => (
    <div className="text-center">
        <div className="bg-white p-8 sm:p-12 rounded-xl shadow-2xl max-w-4xl mx-auto flex flex-col items-center">
            <LogoIcon className="h-32 w-32 mb-6" />
            <h1 className="text-3xl md:text-4xl font-extrabold text-gray-800 mb-2">
                Ministère de la Vie chrétienne Profonde au BENIN
            </h1>
            <p className="text-lg md:text-xl text-gray-600 mb-8">
                Les cellules de maison, la croissance de l'Église.
            </p>
            <div className="flex flex-col sm:flex-row space-y-4 sm:space-y-0 sm:space-x-4">
                <Link to="/rapport" className="bg-blue-700 text-white font-bold py-3 px-8 rounded-lg hover:bg-blue-800 transition-transform transform hover:scale-105 shadow-lg">
                    Soumettre un Rapport
                </Link>
                <Link to="/login" className="bg-gray-700 text-white font-bold py-3 px-8 rounded-lg hover:bg-gray-800 transition-transform transform hover:scale-105 shadow-lg">
                    Accès Administrateur
                </Link>
            </div>
        </div>
    </div>
);

const ReportPage: React.FC = () => <ReportForm />;

const LoginPage: React.FC = () => {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const { login, user } = useAuth();
    const { showToast } = useToast();
    const navigate = useNavigate();
    const location = useLocation();
    
    const from = location.state?.from?.pathname || "/admin";

    useEffect(() => {
        if (user) {
            navigate(from, { replace: true });
        }
    }, [user, navigate, from]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        try {
            await login(email, password);
            navigate(from, { replace: true });
        } catch (err: any) {
            showToast(err.message || "Erreur de connexion.", 'error');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="max-w-md mx-auto bg-white p-8 rounded-xl shadow-lg mt-10">
            <h2 className="text-3xl font-bold text-center text-gray-800 mb-6">Connexion Administrateur</h2>
            <form onSubmit={handleSubmit} className="space-y-6">
                <div>
                    <label htmlFor="email" className="block text-sm font-medium text-gray-700">Email</label>
                    <input type="email" id="email" value={email} onChange={e => setEmail(e.target.value)} required className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"/>
                </div>
                 <div>
                    <label htmlFor="password"className="block text-sm font-medium text-gray-700">Mot de passe</label>
                    <input type="password" id="password" value={password} onChange={e => setPassword(e.target.value)} required className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"/>
                </div>
                <button type="submit" disabled={loading} className="w-full bg-blue-700 hover:bg-blue-800 text-white font-bold py-2 px-4 rounded-lg focus:outline-none focus:shadow-outline disabled:bg-blue-400 flex justify-center items-center space-x-2">
                    {loading && <SpinnerIcon className="h-5 w-5"/>}
                    <span>{loading ? 'Connexion...' : 'Se connecter'}</span>
                </button>
            </form>
            <div className="mt-6 p-4 bg-gray-100 rounded-lg text-sm text-gray-600">
                <p className="font-bold">Information:</p>
                <p>Utilisez les identifiants fournis par votre coordinateur national.</p>
            </div>
        </div>
    );
};

const AdminPage: React.FC = () => {
    const { user } = useAuth();
    
    return (
        <div className="space-y-8">
            <Dashboard user={user!} />
            {user?.role === UserRole.NATIONAL_COORDINATOR && (
                 <div className="mt-12">
                    <h2 className="text-2xl font-bold text-gray-800 mb-4">Gestion des Pasteurs de Région</h2>
                    <PastorManagement />
                 </div>
            )}
        </div>
    );
};


const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const { user, loading } = useAuth();
    const location = useLocation();

    if (loading) {
        return <div className="flex justify-center items-center p-20"><SpinnerIcon className="h-16 w-16 text-blue-700"/></div>;
    }

    if (!user) {
        return <Navigate to="/login" state={{ from: location }} replace />;
    }

    return <>{children}</>;
};


// --- Main App Component ---
function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <HashRouter>
          <div className="flex flex-col min-h-screen bg-gray-100">
            <Navbar />
            <main className="container mx-auto px-4 sm:px-6 lg:px-8 py-8 flex-grow">
              <Routes>
                <Route path="/" element={<HomePage />} />
                <Route path="/rapport" element={<ReportPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/admin" element={
                  <ProtectedRoute>
                    <AdminPage />
                  </ProtectedRoute>
                } />
              </Routes>
            </main>
            <Footer />
          </div>
        </HashRouter>
      </ToastProvider>
    </AuthProvider>
  );
}

export default App;