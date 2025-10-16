import React, { useState, useEffect } from 'react';
import '@/App.css';
import { BrowserRouter, Routes, Route, Link, useNavigate, useParams } from 'react-router-dom';
import axios from 'axios';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Toaster, toast } from 'sonner';
import { Search, Download, Trash2, Edit, LogOut, Plus } from 'lucide-react';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

// Navbar Component
const Navbar = ({ isAdmin, onLogout }) => {
  return (
    <nav className="navbar" data-testid="main-navbar">
      <div className="nav-container">
        <Link to="/" className="nav-brand" data-testid="nav-brand-link">
          SilkHub
        </Link>
        <div className="nav-links">
          <Link to="/" data-testid="nav-home-link">Home</Link>
          <Link to="/games" data-testid="nav-games-link">Daftar Game</Link>
          <Link to="/about" data-testid="nav-about-link">Tentang</Link>
          {isAdmin ? (
            <>
              <Link to="/admin" data-testid="nav-admin-link">Admin Panel</Link>
              <button onClick={onLogout} className="nav-logout" data-testid="nav-logout-btn">
                <LogOut size={18} /> Logout
              </button>
            </>
          ) : (
            <Link to="/login" data-testid="nav-login-link">Login Admin</Link>
          )}
        </div>
      </div>
    </nav>
  );
};

// Home Page
const HomePage = () => {
  return (
    <div className="page-container" data-testid="home-page">
      <div className="hero-section" data-testid="hero-section">
        <h1 className="hero-title" data-testid="hero-title">SilkHub</h1>
        <p className="hero-subtitle" data-testid="hero-subtitle">
          Temukan dunia game bergaya gelap yang memikat
        </p>
        <Link to="/games">
          <Button className="hero-button" data-testid="hero-cta-button">
            Jelajahi Game
          </Button>
        </Link>
      </div>
    </div>
  );
};

// Games List Page
const GamesPage = () => {
  const [games, setGames] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    fetchGames();
  }, [search]);

  const fetchGames = async () => {
    try {
      const response = await axios.get(`${API}/games/published`, {
        params: { search }
      });
      setGames(response.data);
    } catch (error) {
      console.error('Error fetching games:', error);
      toast.error('Gagal memuat game');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="page-container" data-testid="games-page">
      <div className="games-header" data-testid="games-header">
        <h1 className="page-title" data-testid="games-page-title">Daftar Game</h1>
        <div className="search-container" data-testid="search-container">
          <Search className="search-icon" size={20} />
          <Input
            data-testid="search-input"
            placeholder="Cari game..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="search-input"
          />
        </div>
      </div>

      {loading ? (
        <div className="loading" data-testid="loading-state">Memuat...</div>
      ) : (
        <div className="games-grid" data-testid="games-grid">
          {games.map((game) => (
            <Card
              key={game.id}
              className="game-card"
              data-testid={`game-card-${game.id}`}
              onClick={() => navigate(`/games/${game.id}`)}
            >
              <img src={game.logoUrl} alt={game.name} className="game-logo" data-testid={`game-logo-${game.id}`} />
              <CardHeader>
                <CardTitle data-testid={`game-title-${game.id}`}>{game.name}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="game-description" data-testid={`game-description-${game.id}`}>
                  {game.description.substring(0, 100)}...
                </p>
                <Button className="detail-button" data-testid={`view-detail-btn-${game.id}`}>
                  Lihat Detail
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {!loading && games.length === 0 && (
        <div className="empty-state" data-testid="empty-state">Tidak ada game ditemukan</div>
      )}
    </div>
  );
};

// Game Detail Page
const GameDetailPage = () => {
  const { id } = useParams();
  const [game, setGame] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchGame();
  }, [id]);

  const fetchGame = async () => {
    try {
      const response = await axios.get(`${API}/games/${id}`);
      setGame(response.data);
    } catch (error) {
      console.error('Error fetching game:', error);
      toast.error('Gagal memuat detail game');
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = async () => {
    try {
      await axios.post(`${API}/games/${id}/download`);
      window.open(game.downloadLink, '_blank');
      toast.success('Download dimulai!');
    } catch (error) {
      console.error('Error tracking download:', error);
      window.open(game.downloadLink, '_blank');
    }
  };

  if (loading) {
    return <div className="loading" data-testid="loading-state">Memuat...</div>;
  }

  if (!game) {
    return <div className="error" data-testid="error-state">Game tidak ditemukan</div>;
  }

  return (
    <div className="page-container" data-testid="game-detail-page">
      <div className="game-detail" data-testid="game-detail-container">
        <img src={game.bannerUrl} alt={game.name} className="game-banner" data-testid="game-banner" />
        <div className="game-detail-content">
          <h1 className="game-detail-title" data-testid="game-detail-title">{game.name}</h1>
          <p className="game-detail-description" data-testid="game-detail-description">{game.description}</p>
          <div className="game-stats" data-testid="game-stats">
            <span data-testid="download-count">Downloads: {game.downloadCount}</span>
          </div>
          <Button
            className="download-button"
            onClick={handleDownload}
            data-testid="download-button"
          >
            <Download size={20} /> Download Game
          </Button>
        </div>
      </div>
    </div>
  );
};

// About Page
const AboutPage = () => {
  return (
    <div className="page-container" data-testid="about-page">
      <div className="about-content" data-testid="about-content">
        <h1 className="page-title" data-testid="about-title">Tentang SilkHub</h1>
        <p className="about-text" data-testid="about-description">
          SilkHub adalah platform download game Android dan PC terbaik dengan koleksi game berkualitas.
          Kami menyediakan link download yang aman dan terpercaya dari berbagai sumber seperti MediaFire,
          PixelDrain, dan Mega.
        </p>
        <p className="about-text">
          Bergabunglah dengan komunitas gamer yang menyukai game dengan nuansa gelap dan misterius.
        </p>
      </div>
    </div>
  );
};

// Login Page
const LoginPage = () => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const navigate = useNavigate();

  const handleLogin = async (e) => {
    e.preventDefault();
    try {
      const response = await axios.post(`${API}/auth/login`, { username, password });
      localStorage.setItem('token', response.data.access_token);
      toast.success('Login berhasil!');
      navigate('/admin');
      window.location.reload();
    } catch (error) {
      console.error('Login error:', error);
      toast.error('Username atau password salah');
    }
  };

  return (
    <div className="page-container" data-testid="login-page">
      <Card className="login-card" data-testid="login-card">
        <CardHeader>
          <CardTitle data-testid="login-title">Admin Login</CardTitle>
          <CardDescription data-testid="login-description">Masuk ke panel admin SilkHub</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleLogin} data-testid="login-form">
            <div className="form-group">
              <Label htmlFor="username">Username</Label>
              <Input
                id="username"
                data-testid="login-username-input"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
              />
            </div>
            <div className="form-group">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                data-testid="login-password-input"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
            <Button type="submit" className="login-button" data-testid="login-submit-button">
              Login
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
};

// Admin Panel
const AdminPanel = () => {
  const [games, setGames] = useState([]);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingGame, setEditingGame] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    logoUrl: '',
    bannerUrl: '',
    description: '',
    downloadLink: '',
    status: 'draft'
  });
  const navigate = useNavigate();

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      navigate('/login');
      return;
    }
    fetchGames();
  }, []);

  const fetchGames = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get(`${API}/games`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setGames(response.data);
    } catch (error) {
      console.error('Error fetching games:', error);
      if (error.response?.status === 401) {
        navigate('/login');
      }
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const token = localStorage.getItem('token');
      if (editingGame) {
        await axios.put(`${API}/games/${editingGame.id}`, formData, {
          headers: { Authorization: `Bearer ${token}` }
        });
        toast.success('Game berhasil diupdate!');
      } else {
        await axios.post(`${API}/games`, formData, {
          headers: { Authorization: `Bearer ${token}` }
        });
        toast.success('Game berhasil ditambahkan!');
      }
      setIsDialogOpen(false);
      resetForm();
      fetchGames();
    } catch (error) {
      console.error('Error saving game:', error);
      toast.error('Gagal menyimpan game');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Yakin ingin menghapus game ini?')) return;
    try {
      const token = localStorage.getItem('token');
      await axios.delete(`${API}/games/${id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success('Game berhasil dihapus!');
      fetchGames();
    } catch (error) {
      console.error('Error deleting game:', error);
      toast.error('Gagal menghapus game');
    }
  };

  const handleEdit = (game) => {
    setEditingGame(game);
    setFormData({
      name: game.name,
      logoUrl: game.logoUrl,
      bannerUrl: game.bannerUrl,
      description: game.description,
      downloadLink: game.downloadLink,
      status: game.status
    });
    setIsDialogOpen(true);
  };

  const resetForm = () => {
    setEditingGame(null);
    setFormData({
      name: '',
      logoUrl: '',
      bannerUrl: '',
      description: '',
      downloadLink: '',
      status: 'draft'
    });
  };

  return (
    <div className="page-container" data-testid="admin-panel">
      <div className="admin-header" data-testid="admin-header">
        <h1 className="page-title" data-testid="admin-title">Admin Panel</h1>
        <Dialog open={isDialogOpen} onOpenChange={(open) => {
          setIsDialogOpen(open);
          if (!open) resetForm();
        }}>
          <DialogTrigger asChild>
            <Button className="add-game-button" data-testid="add-game-button">
              <Plus size={20} /> Tambah Game
            </Button>
          </DialogTrigger>
          <DialogContent className="game-dialog" data-testid="game-dialog">
            <DialogHeader>
              <DialogTitle data-testid="dialog-title">{editingGame ? 'Edit Game' : 'Tambah Game Baru'}</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="game-form" data-testid="game-form">
              <div className="form-group">
                <Label htmlFor="name">Nama Game</Label>
                <Input
                  id="name"
                  data-testid="game-name-input"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  required
                />
              </div>
              <div className="form-group">
                <Label htmlFor="logoUrl">Link Logo Game</Label>
                <Input
                  id="logoUrl"
                  data-testid="game-logo-input"
                  value={formData.logoUrl}
                  onChange={(e) => setFormData({ ...formData, logoUrl: e.target.value })}
                  required
                />
              </div>
              <div className="form-group">
                <Label htmlFor="bannerUrl">Link Banner Game</Label>
                <Input
                  id="bannerUrl"
                  data-testid="game-banner-input"
                  value={formData.bannerUrl}
                  onChange={(e) => setFormData({ ...formData, bannerUrl: e.target.value })}
                  required
                />
              </div>
              <div className="form-group">
                <Label htmlFor="description">Deskripsi Game</Label>
                <Textarea
                  id="description"
                  data-testid="game-description-input"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  rows={4}
                  required
                />
              </div>
              <div className="form-group">
                <Label htmlFor="downloadLink">Link Download</Label>
                <Input
                  id="downloadLink"
                  data-testid="game-download-input"
                  value={formData.downloadLink}
                  onChange={(e) => setFormData({ ...formData, downloadLink: e.target.value })}
                  required
                />
              </div>
              <div className="form-group flex-row">
                <Label htmlFor="status">Publish Game</Label>
                <Switch
                  id="status"
                  data-testid="game-status-switch"
                  checked={formData.status === 'published'}
                  onCheckedChange={(checked) =>
                    setFormData({ ...formData, status: checked ? 'published' : 'draft' })
                  }
                />
              </div>
              <Button type="submit" className="submit-button" data-testid="game-submit-button">
                {editingGame ? 'Update Game' : 'Tambah Game'}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="admin-games-list" data-testid="admin-games-list">
        {games.map((game) => (
          <Card key={game.id} className="admin-game-card" data-testid={`admin-game-card-${game.id}`}>
            <div className="admin-game-content">
              <img src={game.logoUrl} alt={game.name} className="admin-game-logo" data-testid={`admin-game-logo-${game.id}`} />
              <div className="admin-game-info">
                <h3 data-testid={`admin-game-name-${game.id}`}>{game.name}</h3>
                <p data-testid={`admin-game-status-${game.id}`}>
                  Status: <span className={`status-badge ${game.status}`}>{game.status}</span>
                </p>
                <p data-testid={`admin-game-downloads-${game.id}`}>Downloads: {game.downloadCount}</p>
              </div>
              <div className="admin-game-actions">
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => handleEdit(game)}
                  data-testid={`edit-game-btn-${game.id}`}
                >
                  <Edit size={18} />
                </Button>
                <Button
                  variant="destructive"
                  size="icon"
                  onClick={() => handleDelete(game.id)}
                  data-testid={`delete-game-btn-${game.id}`}
                >
                  <Trash2 size={18} />
                </Button>
              </div>
            </div>
          </Card>
        ))}
      </div>

      {games.length === 0 && (
        <div className="empty-state" data-testid="admin-empty-state">Belum ada game. Tambahkan game pertama Anda!</div>
      )}
    </div>
  );
};

// Main App
function App() {
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem('token');
    setIsAdmin(!!token);
  }, []);

  const handleLogout = () => {
    localStorage.removeItem('token');
    setIsAdmin(false);
    toast.success('Logout berhasil!');
    window.location.href = '/';
  };

  return (
    <div className="App" data-testid="app-container">
      <BrowserRouter>
        <Navbar isAdmin={isAdmin} onLogout={handleLogout} />
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/games" element={<GamesPage />} />
          <Route path="/games/:id" element={<GameDetailPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/admin" element={<AdminPanel />} />
        </Routes>
        <footer className="footer" data-testid="footer">
          <p data-testid="footer-text">© 2025 SilkHub. Semua hak cipta dilindungi.</p>
        </footer>
      </BrowserRouter>
      <Toaster position="top-right" richColors />
    </div>
  );
}

export default App;