import { useState, useEffect, useMemo, Suspense } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, Environment, ContactShadows, Grid, Box } from '@react-three/drei';
import Design3DLogin from './Design3DLogin';
import { materialsDB } from '../data/materialsDB';
import './Design3DApp.css';

// --- 3D КОМПОНЕНТЫ ---

// Компонент стен и пола, реагирующий на параметры комнаты
function RoomGeometry({ length, width, height }) {
  const wallThickness = 0.1;
  const wallColor = "#2a2520"; // Темный песочный/коричневый под ваш стиль
  const floorColor = "#1a1a1a";

  return (
    <group>
      {/* Пол */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]} receiveShadow>
        <planeGeometry args={[length, width]} />
        <meshStandardMaterial color={floorColor} roughness={0.8} />
      </mesh>

      {/* Стена Задняя */}
      <mesh position={[0, height / 2, -width / 2]} receiveShadow castShadow>
        <boxGeometry args={[length, height, wallThickness]} />
        <meshStandardMaterial color={wallColor} roughness={0.9} />
      </mesh>

      {/* Стена Левая */}
      <mesh position={[-length / 2, height / 2, 0]} rotation={[0, Math.PI / 2, 0]} receiveShadow castShadow>
        <boxGeometry args={[width, height, wallThickness]} />
        <meshStandardMaterial color={wallColor} roughness={0.9} />
      </mesh>
      
      {/* Стена Правая (полупрозрачная для обзора) */}
      <mesh position={[length / 2, height / 2, 0]} rotation={[0, Math.PI / 2, 0]}>
        <boxGeometry args={[width, height, wallThickness]} />
        <meshStandardMaterial color={wallColor} transparent opacity={0.3} roughness={0.9} />
      </mesh>

      {/* Стена Передняя (полупрозрачная) */}
      <mesh position={[0, height / 2, width / 2]}>
        <boxGeometry args={[length, height, wallThickness]} />
        <meshStandardMaterial color={wallColor} transparent opacity={0.3} roughness={0.9} />
      </mesh>
    </group>
  );
}

// Тестовая мебель (Золотой куб-заглушка)
function TestFurniture() {
  return (
    <Box position={[1, 0.5, 1]} args={[1, 1, 1]} castShadow>
      <meshStandardMaterial color="#d7a84b" roughness={0.4} metalness={0.2} />
    </Box>
  );
}

// Основная 3D Сцена
function Scene3D({ roomParams }) {
  return (
    <Canvas shadows camera={{ position: [8, 6, 8], fov: 45 }} style={{ background: '#080808' }}>
      <Suspense fallback={null}>
        <ambientLight intensity={0.4} />
        <directionalLight 
          position={[5, 8, 5]} 
          intensity={1.5} 
          castShadow 
          shadow-mapSize={[1024, 1024]} 
        />
        
        <Environment preset="city" />

        {/* Передаем параметры комнаты в 3D */}
        <RoomGeometry 
          length={roomParams.length} 
          width={roomParams.width} 
          height={roomParams.height} 
        />

        <TestFurniture />

        <ContactShadows position={[0, 0, 0]} opacity={0.6} scale={20} blur={2} far={4} />

        {/* Золотистая сетка в вашем стиле */}
        <Grid 
          position={[0, 0.01, 0]} 
          args={[20, 20]} 
          cellColor="#d7a84b" 
          sectionColor="#d8c7a3" 
          fadeDistance={25} 
          fadeStrength={1} 
          cellThickness={0.5}
          infiniteGrid
        />

        <OrbitControls 
          makeDefault 
          maxPolarAngle={Math.PI / 2.1} 
          minDistance={2}
          maxDistance={20}
        />
      </Suspense>
    </Canvas>
  );
}

// --- ОСНОВНОЕ ПРИЛОЖЕНИЕ ---

export default function Design3DApp() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [user, setUser] = useState(null);
  const [activeTab, setActiveTab] = useState('materials');
  
  const [roomParams, setRoomParams] = useState({
    length: 5,
    width: 4,
    height: 2.7,
    openings: [{ type: 'door', width: 0.9, height: 2.1 }]
  });

  const [cart, setCart] = useState([]);
  const [stageFilter, setStageFilter] = useState('all');

  useEffect(() => {
    const savedUser = localStorage.getItem('design3d_user');
    if (savedUser) {
      setUser(JSON.parse(savedUser));
      setIsLoggedIn(true);
    }
  }, []);

  const handleLogin = (userData) => {
    setUser(userData);
    setIsLoggedIn(true);
    localStorage.setItem('design3d_user', JSON.stringify(userData));
  };

  const handleLogout = () => {
    setIsLoggedIn(false);
    setUser(null);
    localStorage.removeItem('design3d_user');
    setCart([]);
  };

  const areas = useMemo(() => {
    const wallArea = (2 * (roomParams.length + roomParams.width) * roomParams.height) - 2.5;
    const floorArea = roomParams.length * roomParams.width;
    return { wallArea: Math.max(0, wallArea), floorArea };
  }, [roomParams]);

  const filteredMaterials = useMemo(() => {
    let allMaterials = [];
    Object.values(materialsDB).forEach(cat => allMaterials = [...allMaterials, ...cat]);
    return allMaterials.filter(mat => stageFilter === 'all' || mat.stage === stageFilter);
  }, [stageFilter]);

  const addToCart = (material) => {
    setCart(prev => {
      const existing = prev.find(item => item.id === material.id);
      if (existing) {
        return prev.map(item => item.id === material.id ? { ...item, qty: item.qty + 1 } : item);
      }
      return [...prev, { ...material, qty: 1 }];
    });
  };

  const updateQty = (id, delta) => {
    setCart(prev => prev.map(item => {
      if (item.id === id) return { ...item, qty: Math.max(1, item.qty + delta) };
      return item;
    }).filter(item => item.qty > 0));
  };

  const removeFromCart = (id) => setCart(prev => prev.filter(item => item.id !== id));
  const totalCost = cart.reduce((sum, item) => sum + (item.price * item.qty), 0);

  if (!isLoggedIn) return <Design3DLogin onLogin={handleLogin} />;

  return (
    <div className="design3d-container">
      <header className="app-header">
        <div className="logo-area">
          <h2>4Solutions <span className="gold-text">PRO</span></h2>
          <span className="badge">Инженерный модуль</span>
        </div>
        <div className="user-controls">
          <span className="user-name">{user?.method === 'telegram' ? 'Telegram' : 'Гость'} Пользователь</span>
          <button onClick={handleLogout} className="btn-outline">Выйти</button>
        </div>
      </header>

      <nav className="tabs-nav">
        <button className={`tab-btn ${activeTab === 'materials' ? 'active' : ''}`} onClick={() => setActiveTab('materials')}>Материалы</button>
        <button className={`tab-btn ${activeTab === 'estimate' ? 'active' : ''}`} onClick={() => setActiveTab('estimate')}>Смета ({cart.length})</button>
        <button className={`tab-btn ${activeTab === 'comparison' ? 'active' : ''}`} onClick={() => setActiveTab('comparison')}>Сравнение цен</button>
        <button className={`tab-btn ${activeTab === '3d' ? 'active' : ''}`} onClick={() => setActiveTab('3d')}>3D Проект</button>
      </nav>

      <main className="app-content">
        
        {activeTab === 'materials' && (
          <div className="materials-section">
            <div className="controls-panel">
              <div className="room-inputs">
                <label>Длина (м): <input type="number" value={roomParams.length} onChange={e => setRoomParams({...roomParams, length: +e.target.value})} /></label>
                <label>Ширина (м): <input type="number" value={roomParams.width} onChange={e => setRoomParams({...roomParams, width: +e.target.value})} /></label>
                <label>Высота (м): <input type="number" value={roomParams.height} onChange={e => setRoomParams({...roomParams, height: +e.target.value})} /></label>
                <div className="calc-result">Стены: {areas.wallArea.toFixed(1)} м² | Пол: {areas.floorArea.toFixed(1)} м²</div>
              </div>
              <div className="stage-filter">
                <button className={stageFilter === 'all' ? 'active' : ''} onClick={() => setStageFilter('all')}>Все</button>
                <button className={stageFilter === 'rough' ? 'active' : ''} onClick={() => setStageFilter('rough')}>Черновая</button>
                <button className={stageFilter === 'finish' ? 'active' : ''} onClick={() => setStageFilter('finish')}>Чистовая</button>
              </div>
            </div>
            <div className="materials-grid">
              {filteredMaterials.map(mat => (
                <div key={mat.id} className="material-card">
                  <div className="card-header">
                    <span className={`stage-badge ${mat.stage}`}>{mat.stage === 'rough' ? 'Черновая' : 'Чистовая'}</span>
                    <span className="price">{mat.price} ₽/{mat.unit}</span>
                  </div>
                  <h4>{mat.name}</h4>
                  <p className="desc">{mat.description}</p>
                  <div className="card-footer">
                    <span className="supplier">{mat.supplier}</span>
                    <button className="btn-add" onClick={() => addToCart(mat)}>В смету</button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'estimate' && (
          <div className="estimate-section">
            <h3>Ведомость материалов</h3>
            {cart.length === 0 ? (
              <div className="empty-state">Смета пуста. Добавьте материалы из каталога.</div>
            ) : (
              <table className="estimate-table">
                <thead><tr><th>Наименование</th><th>Ед. изм.</th><th>Цена</th><th>Кол-во</th><th>Сумма</th><th>Действия</th></tr></thead>
                <tbody>
                  {cart.map(item => (
                    <tr key={item.id}>
                      <td>{item.name}</td><td>{item.unit}</td><td>{item.price} ₽</td>
                      <td><div className="qty-control"><button onClick={() => updateQty(item.id, -1)}>-</button><span>{item.qty}</span><button onClick={() => updateQty(item.id, 1)}>+</button></div></td>
                      <td className="total-cell">{(item.price * item.qty).toLocaleString()} ₽</td>
                      <td><button className="btn-remove" onClick={() => removeFromCart(item.id)}>✕</button></td>
                    </tr>
                  ))}
                </tbody>
                <tfoot><tr><td colSpan="4" className="text-right">Итого:</td><td colSpan="2" className="grand-total">{totalCost.toLocaleString()} ₽</td></tr></tfoot>
              </table>
            )}
          </div>
        )}

        {activeTab === 'comparison' && (
          <div className="placeholder-section">
            <h3>Сравнение поставщиков</h3>
            <p>Анализ цен Леруа Мерлен vs Петрович будет доступен после наполнения сметы.</p>
          </div>
        )}

        {/* --- ОБНОВЛЕННАЯ ВКЛАДКА 3D --- */}
        {activeTab === '3d' && (
          <div className="scene-3d-wrapper" style={{ width: '100%', height: 'calc(100vh - 140px)', position: 'relative', borderRadius: '12px', overflow: 'hidden', border: '1px solid rgba(215, 168, 75, 0.12)' }}>
            
            {/* Информационная панель поверх 3D */}
            <div style={{
              position: 'absolute', top: '20px', left: '20px', zIndex: 10,
              background: 'rgba(8, 8, 8, 0.7)', backdropFilter: 'blur(8px)',
              border: '1px solid rgba(215, 168, 75, 0.2)', padding: '15px',
              borderRadius: '8px', color: '#d8c7a3', fontFamily: 'Manrope, sans-serif',
              pointerEvents: 'none'
            }}>
              <h4 style={{ margin: '0 0 5px', color: '#d7a84b' }}>Параметры помещения</h4>
              <p style={{ margin: 0, fontSize: '14px' }}>{roomParams.length}м × {roomParams.width}м × {roomParams.height}м</p>
              <p style={{ margin: '5px 0 0', fontSize: '12px', opacity: 0.6 }}>Вращайте камеру мышью • Колесико для зума</p>
            </div>

            {/* Сам 3D Canvas */}
            <Scene3D roomParams={roomParams} />
          </div>
        )}

      </main>
    </div>
  );
}